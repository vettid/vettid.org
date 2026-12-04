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

  test('scripts and styles revalidate on every visit, like the pages (a cached script once drew a stale QR)', () => {
    const deps = Object.values<any>(t.findResources('Custom::CDKBucketDeployment')).map((r) => r.Properties);
    const week = deps.find((d) => d.SystemMetadata?.['cache-control'] === 'public, max-age=604800');
    const fresh = deps.find((d) => d.SystemMetadata?.['cache-control'] === 'no-cache, must-revalidate' && (d.Include ?? []).includes('*.html'));
    expect(week.Exclude).toEqual(expect.arrayContaining(['*.js', '*.css']));
    expect(fresh.Include).toEqual(expect.arrayContaining(['*.js', '*.css']));
  });

  test('no CloudFront access logs and no CloudFront-Viewer-Address forwarded (no viewer address is logged or stored)', () => {
    const dist = Object.values<any>(t.findResources('AWS::CloudFront::Distribution'))[0].Properties.DistributionConfig;
    expect(dist.Logging).toBeUndefined();
    expect(Object.keys(t.findResources('AWS::S3::Bucket'))).toHaveLength(1);
    const policy = Object.values<any>(t.findResources('AWS::CloudFront::OriginRequestPolicy'))[0].Properties.OriginRequestPolicyConfig;
    // User-Agent for the log's coarse client class only; never the viewer's address header.
    expect(policy.HeadersConfig.Headers).toEqual(['Content-Type', 'Accept', 'User-Agent']);
    expect(policy.HeadersConfig.Headers).not.toContain('CloudFront-Viewer-Address');
  });

  test('the service may read and conditionally write the table (sessions and the daily log salt)', () => {
    const tableId = Object.keys(t.findResources('AWS::DynamoDB::Table'))[0];
    const policies = Object.values<any>(t.findResources('AWS::IAM::Policy')).flatMap((p) => p.Properties.PolicyDocument.Statement);
    const onTable = policies.filter((st) => JSON.stringify(st.Resource).includes(tableId));
    const actions = onTable.flatMap((st) => [].concat(st.Action));
    expect(actions).toEqual(expect.arrayContaining(['dynamodb:GetItem', 'dynamodb:PutItem']));
  });

  test('/s/<id> is the session view (edge function)', () => {
    const fns = Object.values<any>(t.findResources('AWS::CloudFront::Function'));
    expect(fns).toHaveLength(1);
    expect(fns[0].Properties.FunctionCode).toContain('var ROUTES = [["/s/","/s/index.html"]];');
  });

  test('/s/<id> asked for anything but HTML is a 307 to /api/s/<id>; browsers still get the page', () => {
    const code = Object.values<any>(t.findResources('AWS::CloudFront::Function'))[0].Properties.FunctionCode as string;
    // Run the real generated CloudFront Function.
    // eslint-disable-next-line no-new-func
    const handler = new Function(`${code}; return handler;`)() as (e: unknown) => any;
    const id = 'AbCdEfGhIjKlMnOpQrSt_-';
    const req = (uri: string, accept?: string) => handler({ request: { uri, headers: accept !== undefined ? { accept: { value: accept } } : {}, querystring: {} } });
    // Agents and curl: application/json, a wildcard, no Accept at all.
    for (const a of ['application/json', 'Application/JSON; charset=utf-8', '*/*', undefined, '']) {
      const r = req(`/s/${id}`, a);
      expect(r.statusCode).toBe(307);
      expect(r.headers.location.value).toBe(`/api/s/${id}`);
      expect(r.headers['cache-control'].value).toBe('no-store');
      expect(r.headers.vary.value).toBe('Accept');
    }
    // A browser navigation always sends text/html: the session view.
    for (const a of ['text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', 'text/html, application/json', 'TEXT/HTML']) {
      const r = req(`/s/${id}`, a);
      expect(r.statusCode).toBeUndefined();
      expect(r.uri).toBe('/s/index.html');
    }
    // Only one plain path segment is redirected; other paths are untouched.
    expect(req(`/s/${id}/x`).statusCode).toBeUndefined();
    expect(req('/s/a%2Fb').statusCode).toBeUndefined();
    expect(req('/s/index.html').statusCode).toBeUndefined();
    expect(req('/').statusCode).toBeUndefined();
    expect(req('/assets/snacks.css').uri).toBe('/assets/snacks.css');
  });

  test('WAF rate limits per address, with no sampled requests or log (no addresses kept)', () => {
    const acl = Object.values<any>(t.findResources('AWS::WAFv2::WebACL'))[0].Properties;
    expect(acl.Scope).toBe('CLOUDFRONT');
    const rb = (r: any) => r.Statement.RateBasedStatement;
    expect(acl.Rules.map((r: any) => [rb(r).Limit, rb(r).EvaluationWindowSec, rb(r).ScopeDownStatement.ByteMatchStatement.SearchString]))
      .toEqual([[10, 600, '/api/sessions'], [1500, 300, '/api/']]);
    expect(SNACKS_RATE_LIMITS.sessions).toEqual({ limit: 10, windowSec: 600 });
    for (const r of acl.Rules) expect(r.VisibilityConfig.SampledRequestsEnabled).toBe(false);
    t.resourceCountIs('AWS::WAFv2::LoggingConfiguration', 0);
  });

  test('the service function gets the table, host and origin secret, and API throttling is on', () => {
    t.hasResourceProperties('AWS::Lambda::Function', {
      Environment: { Variables: Match.objectLike({ SNACKS_HOST: 'snacks.vettid.org', SNACKS_TABLE: Match.anyValue(), ORIGIN_VERIFY_SECRET_ARN: Match.anyValue() }) },
    });
    t.hasResourceProperties('AWS::ApiGatewayV2::Stage', { DefaultRouteSettings: { ThrottlingRateLimit: 100, ThrottlingBurstLimit: 200 } });
  });
});
