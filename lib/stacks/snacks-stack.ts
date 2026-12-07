import * as cdk from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as wafv2 from 'aws-cdk-lib/aws-wafv2';
import { Construct } from 'constructs';
import { AppConfig, hostName, resourceName } from '../config';
import { HttpRouteGroup } from '../constructs/route-group';
import { stageZone } from '../constructs/stage-zone';
import { StaticSite } from '../constructs/static-site';

export interface VettidOrgSnacksStackProps extends cdk.StackProps {
  readonly config: AppConfig;
}

/**
 * Per-IP request budgets (WAF rate-based rules): `limit` requests per
 * `windowSec`. WAF accepts no limit under 10 and windows of 60, 120, 300 or
 * 600 s, so "5 session starts per 5 minutes" is written as 10 per 10 minutes.
 */
export const SNACKS_RATE_LIMITS = {
  /** POST /api/sessions: a presenter starts a handful. */
  sessions: { limit: 10, windowSec: 600 },
  /** Everything under /api/*: the session view polls every 2 s (150 per 5 min), plus the agent and a class's phones. */
  api: { limit: 1500, windowSec: 300 },
};

/**
 * The LEASH snack demo at snacks.vettid.org (docs/SNACKS.md): a static page
 * (sites/snacks) and a small service at /api/* behind the same CloudFront
 * distribution (same origin: no CORS). Independent of every other stack;
 * vettid.org itself stays static.
 *
 *   CloudFront (+ WAF rate limits) ─┬─ S3: the page
 *                                    └─ /api/* → HTTP API → Lambda → DynamoDB
 *
 * The table holds demo values only (two random keys per session, which
 * the HMAC check needs raw; encrypted at rest by DynamoDB's default) and
 * the log's daily salt. Sessions expire after 24 hours, a salt an hour
 * after its UTC day ends; DynamoDB deletes expired items usually within a
 * few days. The table is retained on a stack delete, as every table
 * here, and then empties itself. The HTTP API's own URL is public, so
 * the Lambda refuses requests without CloudFront's origin-verify header.
 *
 *   npx cdk deploy VettidOrgSnacksStack
 */
export class VettidOrgSnacksStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: VettidOrgSnacksStackProps) {
    super(scope, id, props);
    const { config } = props;
    const host = hostName(config, 'snacks');
    const name = resourceName(config, 'snacks');

    const table = new dynamodb.Table(this, 'Table', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'ttl',
      encryption: dynamodb.TableEncryption.DEFAULT,
      // Retained like every table here (test/app-guardrails.test.ts); its
      // items expire within a day anyway, so a leftover table is empty.
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const originSecret = new secretsmanager.Secret(this, 'OriginVerify', {
      secretName: `${name}/origin-verify`,
      description: 'Header value CloudFront adds to snacks /api/* requests; the snack service refuses requests without it.',
      generateSecretString: { passwordLength: 48, excludePunctuation: true },
    });

    const api = new apigwv2.HttpApi(this, 'Api', {
      apiName: name,
      description: 'LEASH snack demo service (behind snacks.vettid.org CloudFront)',
    });
    const stage = api.defaultStage!.node.defaultChild as apigwv2.CfnStage;
    stage.defaultRouteSettings = { throttlingRateLimit: 100, throttlingBurstLimit: 200 };

    const fn = new HttpRouteGroup(this, 'Service', {
      api,
      pathPrefix: '/api',
      entry: 'lambda/snacks/handler.ts',
      description: 'LEASH snack demo: sessions, challenges, snacks, claim, history',
      environment: {
        SNACKS_TABLE: table.tableName,
        SNACKS_HOST: host,
        ORIGIN_VERIFY_SECRET_ARN: originSecret.secretArn,
      },
      logRetention: logs.RetentionDays.TWO_WEEKS,
    }).fn;
    // Sessions, challenges, attempts and the log's daily salt (SALT#<day>).
    table.grantReadWriteData(fn);
    originSecret.grantRead(fn);

    const prefix = (searchString: string): wafv2.CfnWebACL.StatementProperty => ({
      byteMatchStatement: {
        fieldToMatch: { uriPath: {} },
        positionalConstraint: 'STARTS_WITH',
        searchString,
        textTransformations: [{ priority: 0, type: 'NONE' }],
      },
    });
    const visibility = (metricName: string): wafv2.CfnWebACL.VisibilityConfigProperty => ({
      cloudWatchMetricsEnabled: true,
      metricName,
      // No sampled requests and no WAF log: they would keep viewers' addresses.
      sampledRequestsEnabled: false,
    });
    const rateLimit = (ruleName: string, priority: number, { limit, windowSec }: { limit: number; windowSec: number }, scopeDownStatement: wafv2.CfnWebACL.StatementProperty): wafv2.CfnWebACL.RuleProperty => {
      if (limit < 10 || ![60, 120, 300, 600].includes(windowSec)) throw new Error(`${ruleName}: WAF needs a limit of 10 or more and a window of 60, 120, 300 or 600 s`);
      return {
      name: ruleName,
      priority,
      action: { block: { customResponse: { responseCode: 429 } } },
      statement: { rateBasedStatement: { limit, aggregateKeyType: 'IP', evaluationWindowSec: windowSec, scopeDownStatement } },
      visibilityConfig: visibility(`${name}-${ruleName}`),
      };
    };
    const webAcl = new wafv2.CfnWebACL(this, 'WebAcl', {
      name,
      scope: 'CLOUDFRONT',
      defaultAction: { allow: {} },
      visibilityConfig: visibility(`${name}-web-acl`),
      rules: [
        rateLimit('rate-limit-sessions', 0, SNACKS_RATE_LIMITS.sessions, prefix('/api/sessions')),
        rateLimit('rate-limit-api', 1, SNACKS_RATE_LIMITS.api, prefix('/api/')),
      ],
    });

    const site = new StaticSite(this, 'Site', {
      hostName: host,
      hostedZone: stageZone(this, config),
      sourceDir: 'sites/snacks',
      notFoundPage: '404.html',
      // /s/<session id> is the session view.
      pageRoutes: { '/s/': '/s/index.html' },
      // ...and an agent asking it for JSON gets a 307 to its description.
      jsonRoutes: { '/s/': '/api/s/' },
      webAclArn: webAcl.attrArn,
      apiOriginDomain: cdk.Fn.select(2, cdk.Fn.split('/', api.apiEndpoint)),
      apiOriginHeaders: { 'X-Origin-Verify': originSecret.secretValue.unsafeUnwrap() },
      // All the service reads: the body's type, Accept (the snack URLs
      // answer browsers with a page, agents with JSON) and User-Agent (only
      // for the log's coarse client class; the string is never kept).
      // Without User-Agent here CloudFront would send "Amazon CloudFront".
      // CloudFront-Viewer-Address stays off. CloudFront always adds
      // X-Forwarded-For; the service reads only its viewer entry, for the
      // log's one-day pseudonym, and never logs or stores the address
      // (lambda/snacks/request-log.ts).
      apiForwardHeaders: ['Content-Type', 'Accept', 'User-Agent'],
      // No CloudFront access logs: no viewer address is logged or stored.
      accessLogs: false,
      // The scripts and styles keep their names between deploys, so they
      // revalidate on every visit: a cached session.js once drew a QR for a
      // slot the service had renamed (cookie -> gpu, 2026-12-04).
      revalidate: ['*.js', '*.css'],
    });

    new cdk.CfnOutput(this, 'Url', { value: `https://${host}/` });
    new cdk.CfnOutput(this, 'DistributionId', { value: site.distribution.distributionId });
  }
}
