import * as cdk from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { loadConfig } from '../lib/config';
import { SNACKS_RATE_LIMITS, VettidOrgSnacksStack } from '../lib/stacks/snacks-stack';

const app = new cdk.App();
const config = loadConfig(app.node);
const t = Template.fromStack(new VettidOrgSnacksStack(app, 'Snacks', { config, env: { account: '123456789012', region: 'us-east-1' } }));

describe('VettidOrgSnacksStack', () => {
  test('the table expires items by ttl and is retained like every table', () => {
    t.hasResource('AWS::DynamoDB::Table', {
      DeletionPolicy: 'Retain',
      Properties: Match.objectLike({
        BillingMode: 'PAY_PER_REQUEST',
        TimeToLiveSpecification: { AttributeName: 'ttl', Enabled: true },
        KeySchema: [{ AttributeName: 'pk', KeyType: 'HASH' }, { AttributeName: 'sk', KeyType: 'RANGE' }],
      }),
    });
  });

  test('snacks.vettid.org: page from S3, /api/* to the HTTP API with the origin-verify header and Accept', () => {
    t.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Aliases: ['snacks.vettid.org'],
        CacheBehaviors: [Match.objectLike({ PathPattern: '/api/*' })],
        Origins: Match.arrayWith([Match.objectLike({ OriginCustomHeaders: [Match.objectLike({ HeaderName: 'X-Origin-Verify' })] })]),
      }),
    });
    t.hasResourceProperties('AWS::CloudFront::OriginRequestPolicy', {
      OriginRequestPolicyConfig: Match.objectLike({ HeadersConfig: { HeaderBehavior: 'whitelist', Headers: Match.arrayWith(['Accept']) } }),
    });
    t.hasResourceProperties('AWS::Route53::RecordSet', { Name: 'snacks.vettid.org.', Type: 'A' });
  });

  test('/s/<id> is the session view (edge function)', () => {
    const fns = Object.values<any>(t.findResources('AWS::CloudFront::Function'));
    expect(fns).toHaveLength(1);
    expect(fns[0].Properties.FunctionCode).toContain('var ROUTES = [["/s/","/s/index.html"]];');
  });

  test('WAF rate limits per address, with no sampled requests or log (no addresses kept)', () => {
    const acl = Object.values<any>(t.findResources('AWS::WAFv2::WebACL'))[0].Properties;
    expect(acl.Scope).toBe('CLOUDFRONT');
    expect(acl.Rules.map((r: any) => [r.Statement.RateBasedStatement.Limit, r.Statement.RateBasedStatement.ScopeDownStatement.ByteMatchStatement.SearchString]))
      .toEqual([[SNACKS_RATE_LIMITS.sessions, '/api/sessions'], [SNACKS_RATE_LIMITS.api, '/api/']]);
    for (const r of acl.Rules) expect(r.VisibilityConfig.SampledRequestsEnabled).toBe(false);
    t.resourceCountIs('AWS::WAFv2::LoggingConfiguration', 0);
  });

  test('the service function gets the table, host and origin secret, and API throttling is on', () => {
    t.hasResourceProperties('AWS::Lambda::Function', {
      Environment: { Variables: Match.objectLike({ SNACKS_HOST: 'snacks.vettid.org', SNACKS_TABLE: Match.anyValue(), ORIGIN_VERIFY_SECRET_ARN: Match.anyValue() }) },
    });
    t.hasResourceProperties('AWS::ApiGatewayV2::Stage', { DefaultRouteSettings: { ThrottlingRateLimit: 20, ThrottlingBurstLimit: 40 } });
  });
});
