import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as glue from 'aws-cdk-lib/aws-glue';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53targets from 'aws-cdk-lib/aws-route53-targets';
import * as athena from 'aws-cdk-lib/aws-athena';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as wafv2 from 'aws-cdk-lib/aws-wafv2';
import { SIGNUP_ORIGIN_VERIFY_SECRET_NAME, UNSUBSCRIBE_API_PATH } from './signup-stack';
import { WEBSITE_LOG_RETENTION_DAYS, websiteLogGroupRetention } from '../constructs/website-logs';
import { EDGE_BLOCKLIST_V4 } from '../waf-blocklist';

export interface VettidOrgStackProps extends cdk.StackProps {
  domainName: string;
  enableCustomDomain?: boolean;
  /** Route53 zone (from VettidOrgDnsStack); adds apex/www ALIAS records */
  hostedZone?: route53.IHostedZone;
  /** Signup HTTP API domain (from VettidOrgSignupStack); adds the /api/* behavior */
  apiDomain?: string;
  /** Playbooks origin bucket (from VettidOrgPlaybooksStack); adds the /playbooks/* behavior */
  playbooksBucket?: s3.IBucket;
}

export class VettidOrgStack extends cdk.Stack {
  public readonly distributionDomainName: cdk.CfnOutput;
  public readonly certificateArn?: cdk.CfnOutput;

  constructor(scope: Construct, id: string, props: VettidOrgStackProps) {
    super(scope, id, props);

    // S3 bucket for static website hosting
    const websiteBucket = new s3.Bucket(this, 'WebsiteBucket', {
      bucketName: `${props.domainName}-website`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
    });

    // One retention period for every log store of the public website
    // (lib/constructs/website-logs.ts).
    const logRetention = cdk.Duration.days(WEBSITE_LOG_RETENTION_DAYS);

    // The bucket of the legacy (v1, TSV) CloudFront standard logs. That log
    // is OFF: it wrote the same requests as the v2 access log below (every
    // field it had is in the v2 log), and nothing read it. Nothing writes here any more; the bucket stays only
    // until what it holds has expired under the rule it was written under
    // (30 days, or the website's period if that is ever shorter), after
    // which the empty bucket can be removed (RUNBOOK "Logging & analysis").
    const logsBucket = new s3.Bucket(this, 'LogsBucket', {
      bucketName: `${props.domainName}-logs`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [
        {
          expiration: cdk.Duration.days(Math.min(30, WEBSITE_LOG_RETENTION_DAYS)),
        },
      ],
      objectOwnership: s3.ObjectOwnership.OBJECT_WRITER,
    });

    // S3 bucket for Athena query results
    const athenaResultsBucket = new s3.Bucket(this, 'AthenaResultsBucket', {
      bucketName: `${props.domainName}-athena-results`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [
        {
          // Query results are copies of log lines: same period as the logs.
          expiration: logRetention,
        },
      ],
    });

    // S3 bucket for standard logging v2 (JSON) access logs.
    // Separate from the legacy logs bucket because CloudWatch vended-log
    // delivery requires a bucket name matching [\w-] (no dots).
    const accessLogsBucket = new s3.Bucket(this, 'AccessLogsBucket', {
      bucketName: 'vettid-org-access-logs',
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [
        {
          // Raw request logs (logging spec §5: 30-90 days raw)
          expiration: logRetention,
        },
      ],
    });

    // SSL Certificate (must be in us-east-1 for CloudFront)
    let certificate: acm.Certificate | undefined;
    if (props.enableCustomDomain) {
      certificate = new acm.Certificate(this, 'Certificate', {
        domainName: props.domainName,
        subjectAlternativeNames: [`www.${props.domainName}`],
        validation: props.hostedZone
          ? acm.CertificateValidation.fromDns(props.hostedZone)
          : acm.CertificateValidation.fromDns(),
      });

      this.certificateArn = new cdk.CfnOutput(this, 'CertificateArn', {
        value: certificate.certificateArn,
        description: 'SSL Certificate ARN - check ACM console for DNS validation records',
      });
    }

    // Security headers policy for CloudFront
    const securityHeadersPolicy = new cloudfront.ResponseHeadersPolicy(this, 'SecurityHeadersPolicy', {
      responseHeadersPolicyName: `${props.domainName.replace(/[.]/g, '-')}-security-headers`,
      customHeadersBehavior: {
        customHeaders: [
          {
            header: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), payment=()',
            override: true,
          },
        ],
      },
      securityHeadersBehavior: {
        // Site is fully self-hosted: no external scripts, styles, fonts, or
        // connections. 'unsafe-inline' styles are required by the per-page
        // inline <style> blocks; data: images cover the inline SVG noise
        // texture. There are no inline scripts or event handlers.
        contentSecurityPolicy: {
          contentSecurityPolicy: [
            "default-src 'none'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "connect-src 'self'",
            "img-src 'self' data:",
            "font-src 'self'",
            "manifest-src 'self'",
            "base-uri 'none'",
            "form-action 'self'",
            "frame-ancestors 'none'",
          ].join('; '),
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: {
          frameOption: cloudfront.HeadersFrameOption.DENY,
          override: true,
        },
        referrerPolicy: {
          referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
        strictTransportSecurity: {
          accessControlMaxAge: cdk.Duration.days(365),
          includeSubdomains: true,
          override: true,
        },
        // No X-XSS-Protection: the legacy auditor it controlled is gone from
        // every current browser and could itself be abused; CSP covers it.
      },
    });

    // Clean-URL rewrite: the S3 REST origin (OAC) does not resolve /security or
    // /security/ to /security/index.html on its own, so multi-page routes need a
    // viewer-request rewrite. Also blocks common sensitive-path probes.
    const htmlRewriteFn = new cloudfront.Function(this, 'HtmlRewriteFn', {
      code: cloudfront.FunctionCode.fromInline(`
function handler(event) {
  var request = event.request;
  var uri = request.uri;

  // Canonical host. The distribution also answers on its raw
  // *.cloudfront.net hostname, which CloudFront can't switch off; send any
  // host other than the apex there (www included), preserving path and
  // query. API calls on another host are refused (421), not redirected: a
  // redirected POST loses its body. Off without a custom domain, where the
  // raw hostname is the only one served.
  var CANONICAL_HOST_LOCK = ${props.enableCustomDomain ? 'true' : 'false'};
  var canonical = '${props.domainName}';
  var host = (request.headers.host && request.headers.host.value || '').toLowerCase();
  var isApi = uri === '/api' || uri.indexOf('/api/') === 0;
  if (CANONICAL_HOST_LOCK && host !== canonical) {
    if (isApi) {
      return {
        statusCode: 421,
        statusDescription: 'Misdirected Request',
        headers: { 'content-type': { value: 'text/plain' } },
        body: { encoding: 'text', data: 'Misdirected Request' }
      };
    }
    var qsParts = [];
    for (var k in request.querystring) {
      var entry = request.querystring[k];
      if (entry.multiValue) {
        for (var i = 0; i < entry.multiValue.length; i++) {
          qsParts.push(k + '=' + entry.multiValue[i].value);
        }
      } else if (entry.value) {
        qsParts.push(k + '=' + entry.value);
      } else {
        qsParts.push(k);
      }
    }
    var qs = qsParts.length ? '?' + qsParts.join('&') : '';
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { 'location': { value: 'https://' + canonical + uri + qs } }
    };
  }

  // API routes pass through untouched (handled by the /api/* behavior)
  if (isApi) {
    return request;
  }

  // Normalize before matching so percent-encoded evasions (/%2Egit,
  // /%252eenv) collapse onto the same rules. Two decode passes handle
  // double-encoding; invalid sequences fall through undecoded.
  var norm = uri.toLowerCase();
  for (var d = 0; d < 2; d++) {
    if (norm.indexOf('%') === -1) break;
    try { norm = decodeURIComponent(norm).toLowerCase(); } catch (e) { break; }
  }
  // Collapse duplicate slashes so //.git matches too
  while (norm.indexOf('//') !== -1) { norm = norm.replace('//', '/'); }

  // /.well-known/* is always allowed (RFC 8615: security.txt etc.) and is
  // deliberately checked before the dotfile blocklist below.
  var wellKnown = norm.indexOf('/.well-known/') === 0;

  // Bare /playbooks misses the /playbooks/* behavior (pattern needs the
  // slash) and would 404 against the main origin — canonicalize it.
  if (norm === '/playbooks') {
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { 'location': { value: '/playbooks/' } }
    };
  }

  // RFC 9116 legacy location: serve the canonical file for /security.txt
  if (norm === '/security.txt') {
    request.uri = '/.well-known/security.txt';
    return request;
  }

  // SECURITY: Block hostile-scanner paths. The site is static with no
  // server-side code, so anything probing for dotfiles, VCS metadata, PHP,
  // or CMS internals is noise at best.
  var blockedPrefixes = [
    '/wp-admin', '/wp-login', '/wp-content', '/wp-includes',
    '/phpmyadmin', '/cgi-bin', '/xmlrpc.php'
  ];
  var blocked = false;
  if (!wellKnown) {
    // Any hidden path segment, anywhere (/.git, /.env, /.cursor/mcp.json,
    // /backup/.ssh) — the site publishes nothing dotted outside /.well-known,
    // so a universal rule beats enumerating scanner wordlists.
    if (norm.indexOf('/.') !== -1) { blocked = true; }
    for (var b = 0; b < blockedPrefixes.length; b++) {
      if (norm.indexOf(blockedPrefixes[b]) === 0) { blocked = true; break; }
    }
    // No PHP exists anywhere on this site
    if (norm.endsWith('.php')) { blocked = true; }
  }
  if (blocked) {
    return {
      statusCode: 403,
      statusDescription: 'Forbidden',
      headers: { 'content-type': { value: 'text/plain' } },
      body: { encoding: 'text', data: 'Forbidden' }
    };
  }

  // If URI ends with a slash, append index.html
  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else if (!uri.includes('.')) {
    // If URI has no file extension, treat as directory and append /index.html
    request.uri = uri + '/index.html';
  }

  return request;
}
`),
      comment: 'Rewrite extensionless URIs to index.html and block sensitive paths',
    });

    // Every real route on the site, as URI prefixes. The probe-paths rate
    // rule counts requests that match NONE of these — i.e. paths that cannot
    // exist. Update when a new top-level route ships (directories under
    // website/ are the source of truth; /playbooks and /api are the
    // non-static additions).
    // scripts/check-site.mjs fails the build if a website/ directory is
    // missing here, so a new section can't silently count as probe traffic.
    const CONTENT_PREFIXES = [
      '/why', '/security', '/open-source', '/playbooks',
      '/about', '/ai', '/contact', '/tools-we-trust', '/use-cases',
      '/privacy', '/terms', '/download', '/build',
      '/assets/', '/js/', '/shared/', '/api/', '/.well-known/',
      '/robots.txt', '/sitemap.xml', '/llms.txt', '/humans.txt',
      '/manifest.json', '/favicon.ico', '/apple-touch-icon',
      '/404', '/index.html',
      '/unsubscribe',
    ];
    const matchUri = (positionalConstraint: string, searchString: string): wafv2.CfnWebACL.StatementProperty => ({
      byteMatchStatement: {
        fieldToMatch: { uriPath: {} },
        positionalConstraint,
        searchString,
        textTransformations: [{ priority: 0, type: 'NONE' }],
      },
    });
    const matchUriExactly = (s: string) => matchUri('EXACTLY', s);
    const matchUriPrefix = (s: string) => matchUri('STARTS_WITH', s);

    // The unsubscribe POST (the page's button, and mail providers' RFC 8058
    // one-click requests). After a mailing the providers send these from a
    // few addresses and one TLS fingerprint, in a burst: under the general
    // limits below most would get 429, and a 429 here is a person who
    // believes they left the list and did not. So it is taken out of every
    // other rate rule and given its own, higher one (rate-limit-unsubscribe).
    // A request with a wrong token costs one index query.
    const unsubscribePost: wafv2.CfnWebACL.StatementProperty = {
      andStatement: {
        statements: [
          matchUriExactly(UNSUBSCRIBE_API_PATH),
          {
            byteMatchStatement: {
              fieldToMatch: { method: {} },
              positionalConstraint: 'EXACTLY',
              searchString: 'POST',
              textTransformations: [{ priority: 0, type: 'NONE' }],
            },
          },
        ],
      },
    };
    const notUnsubscribePost: wafv2.CfnWebACL.StatementProperty = { notStatement: { statement: unsubscribePost } };
    const apiExceptUnsubscribePost: wafv2.CfnWebACL.StatementProperty = {
      andStatement: { statements: [matchUriPrefix('/api/'), notUnsubscribePost] },
    };

    // WAF WebACL: default allow. Primary job is telemetry — its logs are the
    // only CloudFront-compatible source of JA3/JA4 TLS fingerprints and
    // ordered request header names (logging spec §2). One blocking rule:
    // a per-IP volumetric cap (a real visitor loads the whole site in ~30
    // requests; 300/5min only ever trips on tooling loops). The AWS
    // reputation lists run in count mode — observe first, decide from our
    // own logs whether they should block.
    const blocklist = new wafv2.CfnIPSet(this, 'EdgeBlocklist', {
      name: 'vettid-org-blocklist',
      scope: 'CLOUDFRONT',
      ipAddressVersion: 'IPV4',
      addresses: [...EDGE_BLOCKLIST_V4],
      description: 'Hostile source ranges blocked at the edge, see lib/waf-blocklist.ts',
    });

    const webAcl = new wafv2.CfnWebACL(this, 'WebAcl', {
      name: 'vettid-org-telemetry',
      scope: 'CLOUDFRONT',
      defaultAction: { allow: {} },
      rules: [
        {
          // Known hostile ranges (lib/waf-blocklist.ts), refused with 403
          // before any other rule: a named IP set, so new ranges are only an
          // append to that list.
          name: 'blocklist',
          priority: 0,
          action: { block: {} },
          statement: { ipSetReferenceStatement: { arn: blocklist.attrArn } },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-blocklist',
            sampledRequestsEnabled: true,
          },
        },
        {
          name: 'rate-limit-per-ip',
          priority: 1,
          action: { block: { customResponse: { responseCode: 429 } } },
          statement: {
            rateBasedStatement: {
              limit: 300,
              aggregateKeyType: 'IP',
              evaluationWindowSec: 300,
              scopeDownStatement: notUnsubscribePost,
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-rate-limit',
            sampledRequestsEnabled: true,
          },
        },
        {
          // The 404-rate trigger WAF can't literally have (it never sees
          // response codes), implemented as its earlier equivalent: a tight
          // per-IP cap on requests for paths outside the known content
          // tree. Real visitors make ~zero such requests; wordlist
          // brute-forcers make hundreds.
          name: 'rate-limit-probe-paths',
          priority: 2,
          action: { block: { customResponse: { responseCode: 429 } } },
          statement: {
            rateBasedStatement: {
              limit: 25,
              aggregateKeyType: 'IP',
              evaluationWindowSec: 300,
              scopeDownStatement: {
                notStatement: {
                  statement: {
                    orStatement: {
                      statements: [
                        matchUriExactly('/'),
                        ...CONTENT_PREFIXES.map(matchUriPrefix),
                      ],
                    },
                  },
                },
              },
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-rate-limit-probes',
            sampledRequestsEnabled: true,
          },
        },
        {
          // Multiplexed operators share one TLS fingerprint across rented
          // IPs (observed: one curl JA4, 43 IPs, 7k+ requests in 3 days) —
          // per-IP limits structurally can't see them; this can. Limit is
          // set for today's traffic; popular *browser* JA4s aggregate
          // thousands of legit users, so revisit the threshold if launch
          // traffic 429s a mainstream fingerprint.
          name: 'rate-limit-per-ja4',
          priority: 3,
          action: { block: { customResponse: { responseCode: 429 } } },
          statement: {
            rateBasedStatement: {
              limit: 600,
              aggregateKeyType: 'CUSTOM_KEYS',
              evaluationWindowSec: 300,
              customKeys: [
                { ja4Fingerprint: { fallbackBehavior: 'NO_MATCH' } },
              ],
              scopeDownStatement: notUnsubscribePost,
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-rate-limit-ja4',
            sampledRequestsEnabled: true,
          },
        },
        {
          // Signup endpoint abuse guard: the /api/* endpoint can trigger an
          // SES email per request, so it gets a much tighter per-IP cap than
          // the site-wide 300. A human submits the form once; 20/5min is
          // generous. Scoped to /api/ so it never touches page traffic.
          name: 'rate-limit-api',
          priority: 4,
          action: { block: { customResponse: { responseCode: 429 } } },
          statement: {
            rateBasedStatement: {
              limit: 20,
              aggregateKeyType: 'IP',
              evaluationWindowSec: 300,
              scopeDownStatement: apiExceptUnsubscribePost,
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-rate-limit-api',
            sampledRequestsEnabled: true,
          },
        },
        {
          // Same /api/ endpoint, keyed by JA4 TLS fingerprint: the observed
          // abusers multiplex one tool across many IPs, which a per-IP limit
          // can't see but a shared fingerprint can. Threshold is set well
          // above what a crowd of real browsers (which share a JA4) would
          // produce at current volume — revisit alongside the site-wide JA4
          // rule if launch traffic ever 429s a mainstream fingerprint.
          name: 'rate-limit-api-ja4',
          priority: 5,
          action: { block: { customResponse: { responseCode: 429 } } },
          statement: {
            rateBasedStatement: {
              limit: 50,
              aggregateKeyType: 'CUSTOM_KEYS',
              evaluationWindowSec: 300,
              customKeys: [
                { ja4Fingerprint: { fallbackBehavior: 'NO_MATCH' } },
              ],
              scopeDownStatement: apiExceptUnsubscribePost,
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-rate-limit-api-ja4',
            sampledRequestsEnabled: true,
          },
        },
        {
          // The unsubscribe POST's own limit (see unsubscribePost above):
          // per IP, since one provider address carries many people's
          // requests. Far above any real burst for a list this size, and
          // still a ceiling on someone guessing tokens (which are 256 bits).
          name: 'rate-limit-unsubscribe',
          priority: 8,
          action: { block: { customResponse: { responseCode: 429 } } },
          statement: {
            rateBasedStatement: {
              limit: 2000,
              aggregateKeyType: 'IP',
              evaluationWindowSec: 300,
              scopeDownStatement: unsubscribePost,
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-rate-limit-unsubscribe',
            sampledRequestsEnabled: true,
          },
        },
        {
          name: 'aws-ip-reputation',
          priority: 6,
          overrideAction: { count: {} },
          statement: {
            managedRuleGroupStatement: {
              vendorName: 'AWS',
              name: 'AWSManagedRulesAmazonIpReputationList',
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-ip-reputation',
            sampledRequestsEnabled: true,
          },
        },
        {
          name: 'aws-anonymous-ip',
          priority: 7,
          overrideAction: { count: {} },
          statement: {
            managedRuleGroupStatement: {
              vendorName: 'AWS',
              name: 'AWSManagedRulesAnonymousIpList',
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: 'vettid-org-anonymous-ip',
            sampledRequestsEnabled: true,
          },
        },
      ],
      visibilityConfig: {
        cloudWatchMetricsEnabled: true,
        metricName: 'vettid-org-web-acl',
        sampledRequestsEnabled: true,
      },
    });

    // WAF log group name must start with aws-waf-logs-
    const wafLogGroup = new logs.LogGroup(this, 'WafLogGroup', {
      logGroupName: 'aws-waf-logs-vettid-org',
      retention: websiteLogGroupRetention(),
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    new wafv2.CfnLoggingConfiguration(this, 'WafLogging', {
      resourceArn: webAcl.attrArn,
      // Log group ARN must be passed without the trailing :* that
      // logGroup.logGroupArn carries
      logDestinationConfigs: [
        this.formatArn({
          service: 'logs',
          resource: 'log-group',
          resourceName: wafLogGroup.logGroupName,
          arnFormat: cdk.ArnFormat.COLON_RESOURCE_NAME,
        }),
      ],
      // Logging spec §5: never log credential-bearing header values
      redactedFields: [
        { singleHeader: { Name: 'cookie' } },
        { singleHeader: { Name: 'authorization' } },
      ],
    });

    // CloudFront distribution configuration with Origin Access Control (OAC)
    // Note: OAC is the modern replacement for OAI and provides better security
    const distributionProps: cloudfront.DistributionProps = {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(websiteBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
        responseHeadersPolicy: securityHeadersPolicy,
        functionAssociations: [
          { eventType: cloudfront.FunctionEventType.VIEWER_REQUEST, function: htmlRewriteFn },
        ],
      },
      defaultRootObject: 'index.html',
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      // Access logging is standard logging v2 only (the delivery below).
      // The legacy standard log to logsBucket wrote the same requests a
      // second time, under a different retention; it is off.
      webAclId: webAcl.attrArn,
      // Custom error responses for better user experience
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 404,
          responsePagePath: '/404.html',
          ttl: cdk.Duration.minutes(5),
        },
        {
          httpStatus: 404,
          responseHttpStatus: 404,
          responsePagePath: '/404.html',
          ttl: cdk.Duration.minutes(5),
        },
      ],
    };

    // Add custom domain configuration if enabled
    if (props.enableCustomDomain && certificate) {
      Object.assign(distributionProps, {
        domainNames: [props.domainName, `www.${props.domainName}`],
        certificate: certificate,
      });
    }

    const additionalBehaviors: Record<string, cloudfront.BehaviorOptions> = {};
    if (props.playbooksBucket) {
      // Consume the bucket as an import (attributes only): if the origin
      // helper used the live construct it would write the OAC policy into
      // the bucket's own stack with this distribution's ARN — a dependency
      // cycle. The read grant lives in the playbooks stack instead,
      // account-scoped.
      const playbooksOrigin = s3.Bucket.fromBucketAttributes(this, 'PlaybooksOrigin', {
        bucketArn: props.playbooksBucket.bucketArn,
        bucketName: props.playbooksBucket.bucketName,
        region: this.region,
      });
      additionalBehaviors['/playbooks/*'] = {
        origin: origins.S3BucketOrigin.withOriginAccessControl(playbooksOrigin),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
        responseHeadersPolicy: securityHeadersPolicy,
        functionAssociations: [
          { eventType: cloudfront.FunctionEventType.VIEWER_REQUEST, function: htmlRewriteFn },
        ],
      };
    }
    if (Object.keys(additionalBehaviors).length > 0) {
      Object.assign(distributionProps, { additionalBehaviors });
    }
    if (props.apiDomain) {
      Object.assign(distributionProps, {
        additionalBehaviors: {
          ...additionalBehaviors,
          '/api/*': {
            // The signup API rejects requests without this secret, so the
            // public execute-api URL can't be used to bypass the WAF.
            // Resolved from Secrets Manager at deploy time (signup stack
            // creates it — deploy that stack first).
            origin: new origins.HttpOrigin(props.apiDomain, {
              customHeaders: {
                'X-Origin-Verify': cdk.SecretValue.secretsManager(SIGNUP_ORIGIN_VERIFY_SECRET_NAME).unsafeUnwrap(),
              },
            }),
            viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
            cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
            originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
            allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
            responseHeadersPolicy: securityHeadersPolicy,
            // Only for the canonical-host check: API paths on the apex
            // pass through the function untouched.
            functionAssociations: [
              { eventType: cloudfront.FunctionEventType.VIEWER_REQUEST, function: htmlRewriteFn },
            ],
          },
        },
      });
    }

    const distribution = new cloudfront.Distribution(this, 'Distribution', distributionProps);

    // ALIAS records once DNS lives in Route53 (harmless before NS cutover).
    // Also fixes the apex, which previously sat on a registrar redirect IP
    // instead of CloudFront.
    if (props.hostedZone) {
      new route53.ARecord(this, 'ApexAlias', {
        zone: props.hostedZone,
        target: route53.RecordTarget.fromAlias(new route53targets.CloudFrontTarget(distribution)),
      });
      new route53.AaaaRecord(this, 'ApexAliasV6', {
        zone: props.hostedZone,
        target: route53.RecordTarget.fromAlias(new route53targets.CloudFrontTarget(distribution)),
      });
      new route53.ARecord(this, 'WwwAlias', {
        zone: props.hostedZone,
        recordName: 'www',
        target: route53.RecordTarget.fromAlias(new route53targets.CloudFrontTarget(distribution)),
      });
      new route53.AaaaRecord(this, 'WwwAliasV6', {
        zone: props.hostedZone,
        recordName: 'www',
        target: route53.RecordTarget.fromAlias(new route53targets.CloudFrontTarget(distribution)),
      });
    }

    // --- CloudFront standard logging v2 (JSON Lines to S3) ---
    // The site's one access log; delivered via CloudWatch vended-log
    // delivery (DeliverySource -> DeliveryDestination -> Delivery).

    // Vended-log delivery writes with bucket-owner-full-control from the
    // delivery.logs.amazonaws.com service principal
    accessLogsBucket.addToResourcePolicy(new iam.PolicyStatement({
      sid: 'AWSLogDeliveryWrite',
      principals: [new iam.ServicePrincipal('delivery.logs.amazonaws.com')],
      actions: ['s3:PutObject'],
      resources: [accessLogsBucket.arnForObjects('*')],
      conditions: {
        StringEquals: {
          's3:x-amz-acl': 'bucket-owner-full-control',
          'aws:SourceAccount': this.account,
        },
        ArnLike: {
          'aws:SourceArn': this.formatArn({
            service: 'logs',
            resource: 'delivery-source',
            resourceName: '*',
            arnFormat: cdk.ArnFormat.COLON_RESOURCE_NAME,
          }),
        },
      },
    }));
    accessLogsBucket.addToResourcePolicy(new iam.PolicyStatement({
      sid: 'AWSLogDeliveryAclCheck',
      principals: [new iam.ServicePrincipal('delivery.logs.amazonaws.com')],
      actions: ['s3:GetBucketAcl', 's3:ListBucket'],
      resources: [accessLogsBucket.bucketArn],
      conditions: {
        StringEquals: { 'aws:SourceAccount': this.account },
      },
    }));

    const deliverySource = new logs.CfnDeliverySource(this, 'AccessLogDeliverySource', {
      name: 'vettid-org-cf-access-logs',
      resourceArn: distribution.distributionArn,
      logType: 'ACCESS_LOGS',
    });

    const deliveryDestination = new logs.CfnDeliveryDestination(this, 'AccessLogDeliveryDestination', {
      name: 'vettid-org-cf-logs-s3',
      destinationResourceArn: accessLogsBucket.bucketArn,
      outputFormat: 'json',
    });

    // Full v2 field set per the logging spec, minus cs(Cookie) (spec §5).
    // Field names are fixed once shipped (spec §7) — add, never rename.
    const accessLogDelivery = new logs.CfnDelivery(this, 'AccessLogDelivery', {
      deliverySourceName: deliverySource.name,
      deliveryDestinationArn: deliveryDestination.attrArn,
      recordFields: [
        'timestamp(ms)',
        'date',
        'time',
        'x-edge-location',
        'asn',
        'c-country',
        'c-ip',
        'c-port',
        'cs-method',
        'cs(Host)',
        'x-host-header',
        'cs-uri-stem',
        'cs-uri-query',
        'cs-protocol',
        'cs-protocol-version',
        'cs-bytes',
        'cs(Referer)',
        'cs(User-Agent)',
        'sc-status',
        'sc-bytes',
        'sc-content-type',
        'sc-content-len',
        'sc-range-start',
        'sc-range-end',
        'x-edge-result-type',
        'x-edge-response-result-type',
        'x-edge-detailed-result-type',
        'x-edge-request-id',
        'x-forwarded-for',
        'ssl-protocol',
        'ssl-cipher',
        'time-taken',
        'time-to-first-byte',
        'origin-fbl',
        'origin-lbl',
        'cache-behavior-path-pattern',
        'fle-status',
        'fle-encrypted-fields',
      ],
      s3SuffixPath: 'cloudfront-v2/{distributionid}/{yyyy}/{MM}/{dd}/{HH}',
      s3EnableHiveCompatiblePath: false,
    });
    accessLogDelivery.node.addDependency(deliverySource);
    accessLogDelivery.node.addDependency(deliveryDestination);
    accessLogDelivery.node.addDependency(accessLogsBucket.policy!);

    // Deploy website content from ./website in two passes so browsers get
    // sensible Cache-Control: HTML and metadata revalidate on every visit,
    // static assets (css/js/fonts/images) cache for a week. The exclude/
    // include filters also scope each deployment's pruning to its own files.
    const revalidatePatterns = ['*.html', '*.txt', '*.xml', '*.json'];
    new s3deploy.BucketDeployment(this, 'DeployWebsiteAssets', {
      sources: [s3deploy.Source.asset('./website')],
      destinationBucket: websiteBucket,
      exclude: revalidatePatterns,
      cacheControl: [s3deploy.CacheControl.fromString('public, max-age=604800')],
      distribution: distribution,
      distributionPaths: ['/*'],
    });
    // DeployArdCatalog below rewrites two of this pass's keys with their own
    // content type; it depends on this deployment and shares its asset, so
    // a change here that leaves ./website untouched reruns only this pass
    // and leaves them application/json until the next site change (harmless:
    // ARD §5.1 consumers must not refuse on the media type).
    const deployWebsiteHtml = new s3deploy.BucketDeployment(this, 'DeployWebsiteHtml', {
      sources: [s3deploy.Source.asset('./website')],
      destinationBucket: websiteBucket,
      exclude: ['*'],
      include: revalidatePatterns,
      cacheControl: [s3deploy.CacheControl.fromString('no-cache, must-revalidate')],
      distribution: distribution,
      distributionPaths: ['/*'],
    });

    // Agentic Resource Discovery catalog (ARD 1.0 §5.1): the same document at
    // both well-known names, served as application/ai-catalog+json, the type
    // the spec says it SHOULD carry. The pass above uploads them as
    // application/json (they match *.json); this one runs after it and
    // rewrites the two keys with the right type. The rewrite relies on
    // `aws s3 sync` re-uploading a file whose local copy is newer: the
    // handler extracts the asset at run time, after the pass above has
    // written the keys, so the copy here is always newer. Monday's
    // post-deploy `curl -sI` checks the served type.
    const ardCatalogKeys = ['.well-known/ai-catalog.json', '.well-known/ard.json'];
    const deployArdCatalog = new s3deploy.BucketDeployment(this, 'DeployArdCatalog', {
      sources: [s3deploy.Source.asset('./website')],
      destinationBucket: websiteBucket,
      exclude: ['*'],
      include: ardCatalogKeys,
      prune: false,
      contentType: 'application/ai-catalog+json',
      cacheControl: [s3deploy.CacheControl.fromString('no-cache, must-revalidate')],
      distribution: distribution,
      distributionPaths: ardCatalogKeys.map((k) => `/${k}`),
    });
    deployArdCatalog.node.addDependency(deployWebsiteHtml);

    // Create Glue Database for Athena
    const glueDatabase = new glue.CfnDatabase(this, 'LogsDatabase', {
      catalogId: this.account,
      databaseInput: {
        name: 'vettid_logs',
        description: 'Database for VettID CloudFront access logs',
      },
    });

    // Glue table for the standard logging v2 JSON logs, using partition
    // projection over the cloudfront-v2/{distributionid}/{yyyy}/{MM}/{dd}/{HH}
    // delivery path so no crawler or ALTER TABLE is ever needed.
    // Column names are sanitized; SerDe mappings bind them to the JSON keys
    // that contain parentheses (e.g. "cs(User-Agent)").
    new glue.CfnTable(this, 'CloudFrontV2LogsTable', {
      catalogId: this.account,
      databaseName: glueDatabase.ref,
      tableInput: {
        name: 'cloudfront_logs_v2',
        description: 'CloudFront standard logging v2 (JSON) access logs',
        tableType: 'EXTERNAL_TABLE',
        parameters: {
          'EXTERNAL': 'TRUE',
          'projection.enabled': 'true',
          'projection.distributionid.type': 'injected',
          'projection.log_hour.type': 'date',
          'projection.log_hour.format': 'yyyy/MM/dd/HH',
          'projection.log_hour.interval': '1',
          'projection.log_hour.interval.unit': 'HOURS',
          'projection.log_hour.range': '2026/08/01/00,NOW',
          'storage.location.template': `s3://${accessLogsBucket.bucketName}/AWSLogs/${this.account}/CloudFront/cloudfront-v2/\${distributionid}/\${log_hour}`,
        },
        partitionKeys: [
          { name: 'distributionid', type: 'string' },
          { name: 'log_hour', type: 'string' },
        ],
        storageDescriptor: {
          columns: [
            { name: 'timestamp_ms', type: 'string' },
            { name: 'date', type: 'string' },
            { name: 'time', type: 'string' },
            { name: 'x_edge_location', type: 'string' },
            { name: 'asn', type: 'string' },
            { name: 'c_country', type: 'string' },
            { name: 'c_ip', type: 'string' },
            { name: 'c_port', type: 'string' },
            { name: 'cs_method', type: 'string' },
            { name: 'cs_host', type: 'string' },
            { name: 'x_host_header', type: 'string' },
            { name: 'cs_uri_stem', type: 'string' },
            { name: 'cs_uri_query', type: 'string' },
            { name: 'cs_protocol', type: 'string' },
            { name: 'cs_protocol_version', type: 'string' },
            { name: 'cs_bytes', type: 'string' },
            { name: 'cs_referer', type: 'string' },
            { name: 'cs_user_agent', type: 'string' },
            { name: 'sc_status', type: 'string' },
            { name: 'sc_bytes', type: 'string' },
            { name: 'sc_content_type', type: 'string' },
            { name: 'sc_content_len', type: 'string' },
            { name: 'sc_range_start', type: 'string' },
            { name: 'sc_range_end', type: 'string' },
            { name: 'x_edge_result_type', type: 'string' },
            { name: 'x_edge_response_result_type', type: 'string' },
            { name: 'x_edge_detailed_result_type', type: 'string' },
            { name: 'x_edge_request_id', type: 'string' },
            { name: 'x_forwarded_for', type: 'string' },
            { name: 'ssl_protocol', type: 'string' },
            { name: 'ssl_cipher', type: 'string' },
            { name: 'time_taken', type: 'string' },
            { name: 'time_to_first_byte', type: 'string' },
            { name: 'origin_fbl', type: 'string' },
            { name: 'origin_lbl', type: 'string' },
            { name: 'cache_behavior_path_pattern', type: 'string' },
            { name: 'fle_status', type: 'string' },
            { name: 'fle_encrypted_fields', type: 'string' },
          ],
          location: `s3://${accessLogsBucket.bucketName}/AWSLogs/${this.account}/CloudFront/cloudfront-v2/`,
          inputFormat: 'org.apache.hadoop.mapred.TextInputFormat',
          outputFormat: 'org.apache.hadoop.hive.ql.io.HiveIgnoreKeyTextOutputFormat',
          serdeInfo: {
            serializationLibrary: 'org.openx.data.jsonserde.JsonSerDe',
            // The v2 JSON records use hyphenated keys; every column whose
            // name differs from its JSON key needs an explicit mapping or
            // the SerDe silently reads NULL for it.
            parameters: {
              'mapping.timestamp_ms': 'timestamp(ms)',
              'mapping.x_edge_location': 'x-edge-location',
              'mapping.c_country': 'c-country',
              'mapping.c_ip': 'c-ip',
              'mapping.c_port': 'c-port',
              'mapping.cs_method': 'cs-method',
              'mapping.cs_host': 'cs(Host)',
              'mapping.x_host_header': 'x-host-header',
              'mapping.cs_uri_stem': 'cs-uri-stem',
              'mapping.cs_uri_query': 'cs-uri-query',
              'mapping.cs_protocol': 'cs-protocol',
              'mapping.cs_protocol_version': 'cs-protocol-version',
              'mapping.cs_bytes': 'cs-bytes',
              'mapping.cs_referer': 'cs(Referer)',
              'mapping.cs_user_agent': 'cs(User-Agent)',
              'mapping.sc_status': 'sc-status',
              'mapping.sc_bytes': 'sc-bytes',
              'mapping.sc_content_type': 'sc-content-type',
              'mapping.sc_content_len': 'sc-content-len',
              'mapping.sc_range_start': 'sc-range-start',
              'mapping.sc_range_end': 'sc-range-end',
              'mapping.x_edge_result_type': 'x-edge-result-type',
              'mapping.x_edge_response_result_type': 'x-edge-response-result-type',
              'mapping.x_edge_detailed_result_type': 'x-edge-detailed-result-type',
              'mapping.x_edge_request_id': 'x-edge-request-id',
              'mapping.x_forwarded_for': 'x-forwarded-for',
              'mapping.ssl_protocol': 'ssl-protocol',
              'mapping.ssl_cipher': 'ssl-cipher',
              'mapping.time_taken': 'time-taken',
              'mapping.time_to_first_byte': 'time-to-first-byte',
              'mapping.origin_fbl': 'origin-fbl',
              'mapping.origin_lbl': 'origin-lbl',
              'mapping.cache_behavior_path_pattern': 'cache-behavior-path-pattern',
              'mapping.fle_status': 'fle-status',
              'mapping.fle_encrypted_fields': 'fle-encrypted-fields',
              'ignore.malformed.json': 'true',
            },
          },
        },
      },
    });

    // Create Athena WorkGroup
    const athenaWorkGroup = new athena.CfnWorkGroup(this, 'LogsWorkGroup', {
      name: 'vettid-logs-workgroup',
      description: 'WorkGroup for querying VettID access logs',
      workGroupConfiguration: {
        resultConfiguration: {
          outputLocation: `s3://${athenaResultsBucket.bucketName}/`,
          encryptionConfiguration: {
            encryptionOption: 'SSE_S3',
          },
        },
        enforceWorkGroupConfiguration: true,
        publishCloudWatchMetricsEnabled: false,
      },
    });

    // CloudFront distribution domain name output
    this.distributionDomainName = new cdk.CfnOutput(this, 'DistributionDomainName', {
      value: distribution.distributionDomainName,
      description: 'CloudFront distribution domain name',
    });

    // Bucket name output
    new cdk.CfnOutput(this, 'BucketName', {
      value: websiteBucket.bucketName,
      description: 'S3 bucket name for website content',
    });

    // Distribution ID output
    new cdk.CfnOutput(this, 'DistributionId', {
      value: distribution.distributionId,
      description: 'CloudFront distribution ID',
    });

    // Logs bucket output
    new cdk.CfnOutput(this, 'LogsBucketName', {
      value: logsBucket.bucketName,
      description: 'S3 bucket of the retired legacy CloudFront logs (nothing writes to it; empties itself within 30 days)',
    });

    // Athena database output
    new cdk.CfnOutput(this, 'AthenaDatabase', {
      value: glueDatabase.ref,
      description: 'Athena database name for querying logs',
    });

    // Athena workgroup output
    new cdk.CfnOutput(this, 'AthenaWorkGroup', {
      value: 'vettid-logs-workgroup',
      description: 'Athena workgroup for running queries',
    });

    // Athena results bucket output
    new cdk.CfnOutput(this, 'AthenaResultsBucketName', {
      value: athenaResultsBucket.bucketName,
      description: 'S3 bucket for Athena query results',
    });

    new cdk.CfnOutput(this, 'AccessLogsBucketName', {
      value: accessLogsBucket.bucketName,
      description: 'S3 bucket for CloudFront standard logging v2 (JSON) access logs',
    });

    new cdk.CfnOutput(this, 'WafLogGroupName', {
      value: wafLogGroup.logGroupName,
      description: 'CloudWatch log group with WAF telemetry (JA3/JA4 fingerprints, ordered headers)',
    });

    new cdk.CfnOutput(this, 'WebAclArn', {
      value: webAcl.attrArn,
      description: 'WAF WebACL (telemetry mode) attached to the distribution',
    });
  }
}
