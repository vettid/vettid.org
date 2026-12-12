import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { loadConfig } from '../lib/config';
import { VettidOrgAuthStack } from '../lib/stacks/auth-stack';
import { VettidOrgDataStack, recoveryRequestKeyAlias } from '../lib/stacks/data-stack';
import { VettidOrgAdminAccessStack } from '../lib/stacks/admin-access-stack';

const env = { account: '123456789012', region: 'us-east-1' };
const newApp = () => new cdk.App({ context: { headscaleLoginServer: 'https://headscale.example.net' } });
const config = loadConfig(newApp().node);

describe('VettidOrgAuthStack', () => {
  const t = Template.fromStack(new VettidOrgAuthStack(newApp(), 'Auth', { config, env }));

  test('both pools are retained, deletion-protected, and closed to self sign-up', () => {
    const pools = t.findResources('AWS::Cognito::UserPool');
    expect(Object.keys(pools)).toHaveLength(2);
    for (const p of Object.values<any>(pools)) {
      expect(p.DeletionPolicy).toBe('Retain');
      expect(p.Properties.DeletionProtection).toBe('ACTIVE');
      expect(p.Properties.AdminCreateUserConfig.AllowAdminCreateUserOnly).toBe(true);
    }
  });

  test('member pool: Lite plan, user_guid attribute, registered + member groups', () => {
    t.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolName: 'vettid-org-members',
      UserPoolTier: 'LITE',
      Schema: Match.arrayWith([Match.objectLike({ Name: 'user_guid', Mutable: false })]),
    });
    t.hasResourceProperties('AWS::Cognito::UserPoolGroup', { GroupName: 'registered' });
    t.hasResourceProperties('AWS::Cognito::UserPoolGroup', { GroupName: 'member' });
  });

  test('member client allows custom auth (magic link + PIN) only, no OAuth, nothing meaningful writable', () => {
    t.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      ClientName: 'vettid-org-account-site',
      ExplicitAuthFlows: ['ALLOW_CUSTOM_AUTH', 'ALLOW_REFRESH_TOKEN_AUTH'],
      GenerateSecret: false,
      PreventUserExistenceErrors: 'ENABLED',
      // Empty would mean "all standard attributes writable" to Cognito.
      WriteAttributes: ['email'],
      AllowedOAuthFlows: Match.absent(),
      CallbackURLs: Match.absent(),
    });
  });

  test('member pool keeps the original email until a change is verified', () => {
    t.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolName: 'vettid-org-members',
      AutoVerifiedAttributes: ['email'],
      UserAttributeUpdateSettings: { AttributesRequireVerificationBeforeUpdate: ['email'] },
    });
  });

  test('admin pool requires TOTP MFA (no SMS) and strong passwords', () => {
    t.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolName: 'vettid-org-admins',
      MfaConfiguration: 'ON',
      EnabledMfas: ['SOFTWARE_TOKEN_MFA'],
      Policies: { PasswordPolicy: Match.objectLike({ MinimumLength: 14, PasswordHistorySize: 5 }) },
    });
  });

  test('admin client: hosted-UI code flow to admin.vettid.org, no writable attributes', () => {
    t.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      ClientName: 'vettid-org-admin-site',
      AllowedOAuthFlows: ['code'],
      CallbackURLs: ['https://admin.vettid.org/'],
      WriteAttributes: ['email'], // immutable on the admin pool
    });
    t.hasResourceProperties('AWS::Cognito::UserPoolDomain', { Domain: 'vettid-org-admin' });
  });

  test('PIN pepper is generated and retained', () => {
    t.hasResource('AWS::SecretsManager::Secret', {
      DeletionPolicy: 'Retain',
      Properties: Match.objectLike({ Name: 'vettid-org-auth/pin-pepper' }),
    });
  });

  test('publishes refs to SSM, exports nothing', () => {
    t.resourceCountIs('AWS::SSM::Parameter', 8);
    expect(JSON.stringify(t.toJSON().Outputs ?? {})).not.toContain('Export');
  });
});

describe('VettidOrgDataStack', () => {
  const t = Template.fromStack(new VettidOrgDataStack(newApp(), 'Data', { config, env }));
  const tables = Object.values<any>(t.findResources('AWS::DynamoDB::GlobalTable'));

  test('creates the planned tables with fixed names', () => {
    expect(tables.map((x) => x.Properties.TableName).sort()).toEqual([
      'vettid-org-audit',
      'vettid-org-invites',
      'vettid-org-magic-links',
      'vettid-org-members',
      'vettid-org-ratelimits',
      'vettid-org-subscription-types',
      'vettid-org-subscriptions',
      'vettid-org-terms',
    ]);
  });

  test('the vault tables and their refs moved to the vault account (VettidOrgVaultStack, VAULT-RELEASES §8.1)', () => {
    expect(JSON.stringify(t.toJSON())).not.toMatch(/vettid-org-vault|data\/vault/);
  });

  test('every table is retained and deletion-protected', () => {
    for (const x of tables) {
      expect(x.DeletionPolicy).toBe('Retain');
      expect(x.Properties.Replicas[0].DeletionProtectionEnabled).toBe(true);
    }
  });

  test('members: email + state GSIs and a stream for lifecycle mail', () => {
    t.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
      TableName: 'vettid-org-members',
      StreamSpecification: { StreamViewType: 'NEW_AND_OLD_IMAGES' },
      GlobalSecondaryIndexes: Match.arrayWith([
        Match.objectLike({ IndexName: 'email-index' }),
        Match.objectLike({ IndexName: 'state-index' }),
      ]),
    });
  });

  test('members: the sparse notice index (a changed name\'s email not queued yet): keys only, one small partition, newest changes last', () => {
    t.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
      TableName: 'vettid-org-members',
      GlobalSecondaryIndexes: Match.arrayWith([
        Match.objectLike({
          IndexName: 'notice-index',
          KeySchema: [{ AttributeName: 'name_notice_pending', KeyType: 'HASH' }, { AttributeName: 'name_notice_at', KeyType: 'RANGE' }],
          Projection: { ProjectionType: 'KEYS_ONLY' },
        }),
      ]),
      AttributeDefinitions: Match.arrayWith([{ AttributeName: 'name_notice_at', AttributeType: 'N' }]),
    });
  });

  test('magic links and rate limits expire via TTL', () => {
    for (const name of ['vettid-org-magic-links', 'vettid-org-ratelimits']) {
      t.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
        TableName: name,
        TimeToLiveSpecification: { AttributeName: 'expires_at', Enabled: true },
      });
    }
  });

  test('2.6.0: the audit table has a TTL for the 90-day address records (events carry no expires_at); the members table has none', () => {
    t.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
      TableName: 'vettid-org-audit',
      TimeToLiveSpecification: { AttributeName: 'expires_at', Enabled: true },
    });
    const members = tables.find((x) => x.Properties.TableName === 'vettid-org-members');
    expect(members.Properties.TimeToLiveSpecification).toBeUndefined();
  });

  test('terms bucket is private, versioned, retained', () => {
    t.hasResource('AWS::S3::Bucket', {
      DeletionPolicy: 'Retain',
      Properties: Match.objectLike({ VersioningConfiguration: { Status: 'Enabled' } }),
    });
  });

  // Release R (VAULT-MESSAGING §11.14.8, VAULT-RELEASES §8.2).
  describe('the recovery request key', () => {
    const keys = Object.values<any>(t.findResources('AWS::KMS::Key'));
    const st = () => keys[0].Properties.KeyPolicy.Statement as any[];
    const vaultRole = 'arn:aws:iam::123456789012:role/vettid-org-member-vault';
    const actions = (x: any): string[] => [].concat(x.Action);

    test('ECDSA P-256 signing key, retained, aliased per stage', () => {
      expect(keys).toHaveLength(1);
      expect(keys[0].Properties).toMatchObject({ KeySpec: 'ECC_NIST_P256', KeyUsage: 'SIGN_VERIFY' });
      expect(keys[0].Properties.EnableKeyRotation).toBeFalsy();
      expect({ d: keys[0].DeletionPolicy, u: keys[0].UpdateReplacePolicy }).toEqual({ d: 'Retain', u: 'Retain' });
      t.hasResourceProperties('AWS::KMS::Alias', { AliasName: 'alias/vettid-org-recovery-request' });
      const staging = loadConfig(new cdk.App({ context: { stage: 'staging' } }).node);
      expect(recoveryRequestKeyAlias(staging)).toBe('alias/vettid-org-staging-recovery-request');
      t.hasResourceProperties('AWS::SSM::Parameter', { Name: '/vettid-org/prod/data/recovery-request-key-arn' });
      t.hasResourceProperties('AWS::SSM::Parameter', { Name: '/vettid-org/prod/data/recovery-request-key-id' });
    });

    test('kms:Sign is allowed to the member API vault function only (ECDSA_SHA_256 over a digest), and denied to everyone else', () => {
      const allows = st().filter((x) => x.Effect !== 'Deny' && actions(x).some((a) => a === 'kms:Sign' || a === 'kms:*' || a === 'kms:Sign*' || a === '*'));
      expect(allows).toHaveLength(1);
      expect(allows[0]).toMatchObject({
        Sid: 'MemberApiVaultFunctionSigns',
        Action: 'kms:Sign',
        Condition: { ArnEquals: { 'aws:PrincipalArn': vaultRole }, StringEquals: { 'kms:SigningAlgorithm': 'ECDSA_SHA_256', 'kms:MessageType': 'DIGEST' } },
      });
      const deny = st().find((x) => x.Effect === 'Deny');
      expect(deny).toMatchObject({ Sid: 'NobodyElseSigns', Principal: { AWS: '*' }, Action: 'kms:Sign', Condition: { ArnNotEquals: { 'aws:PrincipalArn': vaultRole } } });
      // The administrator statement holds no Sign (and no wildcard that would include it).
      const admin = st().find((x) => x.Sid === 'AdministerButNotSign');
      for (const a of actions(admin)) expect(a).not.toMatch(/^kms:(\*|Sign|S\*)/);
    });

    // Not a restriction: the administrator statement's kms:Get* already lets
    // any account principal with an IAM grant read the public key, which is
    // no secret. The statement names who is meant to read it.
    test('the public key is readable by the owner (and, through the administrator statement, by any account principal IAM allows)', () => {
      const admin = st().find((x) => x.Sid === 'AdministerButNotSign');
      expect(actions(admin)).toContain('kms:Get*');
      const read = st().find((x) => x.Sid === 'OwnerReadsPublicKey');
      expect(read.Action).toEqual(['kms:GetPublicKey', 'kms:DescribeKey']);
      expect(read.Condition).toEqual({ ArnLike: { 'aws:PrincipalArn': 'arn:aws:iam::123456789012:role/aws-reserved/sso.amazonaws.com/AWSReservedSSO_VettIDAdmin_*' } });
    });
  });
});

describe('VettidOrgAdminAccessStack', () => {
  const t = Template.fromStack(new VettidOrgAdminAccessStack(newApp(), 'AdminAccess', { config, env }));

  test('exit node: t4g.nano, IMDSv2 with hop limit 1, encrypted disk, SSM-managed', () => {
    t.hasResourceProperties('AWS::EC2::Instance', {
      InstanceType: 't4g.nano',
      BlockDeviceMappings: [Match.objectLike({ Ebs: Match.objectLike({ Encrypted: true, VolumeType: 'gp3' }) })],
      MetadataOptions: { HttpTokens: 'required', HttpPutResponseHopLimit: 1 },
    });
    t.hasResourceProperties('AWS::IAM::Role', {
      ManagedPolicyArns: [Match.objectLike({ 'Fn::Join': Match.arrayWith([Match.arrayWith([Match.stringLikeRegexp('AmazonSSMManagedInstanceCore')])]) })],
    });
  });

  test('only WireGuard is open inbound (no SSH)', () => {
    const sgs = Object.values<any>(t.findResources('AWS::EC2::SecurityGroup'));
    const ingress = sgs.flatMap((sg) => sg.Properties.SecurityGroupIngress ?? []);
    expect(ingress).toEqual([expect.objectContaining({ IpProtocol: 'udp', FromPort: 41641, ToPort: 41641 })]);
  });

  test('joins Headscale as exit node; key comes from Secrets Manager at boot', () => {
    const userData = JSON.stringify(t.findResources('AWS::EC2::Instance'));
    expect(userData).toContain('--login-server=https://headscale.example.net');
    expect(userData).toContain('--advertise-exit-node');
    expect(userData).toContain('--accept-dns=false'); // home DNS is unreachable from AWS
    expect(userData).toContain('/swapfile'); // dnf is OOM-killed on a nano without swap
    expect(userData).toContain('secretsmanager get-secret-value');
  });

  test('never forwards to link-local / IMDS (persistent nftables drop, before forwarding is on)', () => {
    const userData: string = Object.values<any>(t.findResources('AWS::EC2::Instance'))[0].Properties.UserData['Fn::Base64'];
    expect(userData).toContain('type filter hook forward priority -10; policy accept;');
    expect(userData).toContain('ip daddr 169.254.0.0/16 drop');
    expect(userData).toContain('systemctl enable --now vettid-linklocal-drop.service');
    expect(userData).toContain("'WantedBy=multi-user.target'");
    expect(userData.indexOf('vettid-linklocal-drop.service\n')).toBeLessThan(userData.indexOf('net.ipv4.ip_forward'));
  });

  test('SSM session transcripts: 90-day log group the instance role can write', () => {
    t.hasResource('AWS::Logs::LogGroup', {
      DeletionPolicy: 'Retain',
      Properties: { LogGroupName: '/vettid-org/ssm-sessions', RetentionInDays: 90 },
    });
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: ['logs:CreateLogStream', 'logs:PutLogEvents', 'logs:DescribeLogStreams'],
            Resource: { 'Fn::GetAtt': [Match.stringLikeRegexp('^SsmSessionLogs'), 'Arn'] },
          }),
        ]),
      },
    });
  });

  // CloudWatch Logs, from 2027-04-26: log-group actions need the log-group ARN (no `:*`).
  test('exit node role: DescribeLogStreams also on the plain log-group ARN', () => {
    const st = Object.values<any>(t.findResources('AWS::IAM::Policy')).flatMap((p) => p.Properties.PolicyDocument.Statement)
      .filter((x: any) => x.Action === 'logs:DescribeLogStreams');
    expect(st).toHaveLength(1);
    const arn = JSON.stringify(st[0].Resource);
    expect(arn).toContain(':log-group:/vettid-org/ssm-sessions"');
    expect(arn).not.toContain(':*');
  });

  test('admin site WAF logs to CloudWatch with cookie/authorization redacted', () => {
    t.hasResourceProperties('AWS::Logs::LogGroup', { LogGroupName: 'aws-waf-logs-vettid-org-admin', RetentionInDays: 90 });
    t.hasResourceProperties('AWS::WAFv2::LoggingConfiguration', {
      ResourceArn: { 'Fn::GetAtt': [Match.stringLikeRegexp('^SiteAcl'), 'Arn'] },
      RedactedFields: [{ SingleHeader: { Name: 'cookie' } }, { SingleHeader: { Name: 'authorization' } }],
    });
  });

  test('egress IP is retained', () => {
    t.hasResource('AWS::EC2::EIP', { DeletionPolicy: 'Retain' });
  });

  test('site web ACL blocks by default and allows only the egress IP set', () => {
    for (const scope of ['CLOUDFRONT']) {
      t.hasResourceProperties('AWS::WAFv2::WebACL', {
        Scope: scope,
        DefaultAction: { Block: {} },
        Rules: [Match.objectLike({ Action: { Allow: {} }, Statement: { IPSetReferenceStatement: Match.anyValue() } })],
      });
    }
  });

  test('no WAF on the admin user pool (hosted UI calls from Cognito IPs)', () => {
    t.resourceCountIs('AWS::WAFv2::WebACLAssociation', 0);
    t.resourceCountIs('AWS::WAFv2::WebACL', 1);
  });

  test('refuses to synth without a Headscale login server', () => {
    const bare = new cdk.App();
    expect(() => new VettidOrgAdminAccessStack(bare, 'X', { config: loadConfig(bare.node), env })).toThrow(/headscaleLoginServer/);
  });
});

describe('VettidOrgAdminApiStack', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { VettidOrgAdminApiStack } = require('../lib/stacks/admin-api-stack');
  const t = Template.fromStack(new VettidOrgAdminApiStack(newApp(), 'AdminApi', { config, env }));

  test('REST API reachable only via its custom domain', () => {
    t.hasResourceProperties('AWS::ApiGateway::RestApi', { DisableExecuteApiEndpoint: true });
    t.hasResourceProperties('AWS::ApiGateway::DomainName', { DomainName: 'admin-api.vettid.org', SecurityPolicy: 'SecurityPolicy_TLS13_1_2_PFS_PQ_2025_09', EndpointAccessMode: 'STRICT' });
  });

  test('people may invoke the member API account push, by its fixed name (MEMBER-API 2.0.0)', () => {
    const all = Object.values<any>(t.findResources('AWS::IAM::Policy')).flatMap((p) => p.Properties.PolicyDocument.Statement);
    const inv = all.filter((x: any) => JSON.stringify(x.Action).includes('lambda:InvokeFunction') && JSON.stringify(x.Resource).includes('account-push'));
    expect(inv).toHaveLength(1);
    expect(JSON.stringify(inv[0].Resource)).toContain(':function:vettid-org-member-account-push');
    const fns = Object.values<any>(t.findResources('AWS::Lambda::Function')).filter((f) => f.Properties.Environment?.Variables?.ACCOUNT_PUSH_FN);
    expect(fns.map((f) => f.Properties.Environment.Variables.ACCOUNT_PUSH_FN)).toEqual(['vettid-org-member-account-push']);
  });

  test("people may invoke the member API's start-over cancel function (to cancel a member's pending vault deletion), by its ARN from SSM; nothing else is invoked (not the cleanup job), and no admin function reaches the vault tables", () => {
    const policies = Object.values<any>(t.findResources('AWS::IAM::Policy'));
    const all = policies.flatMap((p) => p.Properties.PolicyDocument.Statement);
    const inv = all.filter((x: any) => JSON.stringify(x.Action).includes('lambda:InvokeFunction'));
    expect(inv).toHaveLength(3); // the account push, the start-over cancel and the member-vaults check
    const cancelParam = Object.entries<any>(t.toJSON().Parameters).find(([, v]) => v.Default === '/vettid-org/prod/member-api/start-over-cancel-fn-arn')!;
    const cancelInv = inv.filter((x: any) => JSON.stringify(x.Resource) === JSON.stringify({ Ref: cancelParam[0] }));
    expect(cancelInv).toHaveLength(1);
    expect(cancelInv[0].Action).toBe('lambda:InvokeFunction');
    const param = Object.entries<any>(t.toJSON().Parameters).find(([, v]) => v.Default === '/vettid-org/prod/member-api/start-over-cancel-fn-arn')!;
    expect(param[1].Type).toBe('AWS::SSM::Parameter::Value<String>');
    expect(cancelInv[0].Resource).toEqual({ Ref: param[0] }); // that one function: no wildcard, no other ARN
    expect(JSON.stringify(t.toJSON().Parameters)).not.toContain('cleanup-fn-arn');
    // Only the people function, and it gets the same ARN to call.
    const withEnv = Object.entries<any>(t.findResources('AWS::Lambda::Function')).filter(([, f]) => f.Properties.Environment?.Variables?.START_OVER_CANCEL_FN);
    expect(withEnv.map(([id]) => id.startsWith('People'))).toEqual([true]);
    expect(withEnv[0][1].Properties.Environment.Variables.START_OVER_CANCEL_FN).toEqual({ Ref: param[0] });
    const peopleRole = withEnv[0][1].Properties.Role['Fn::GetAtt'][0];
    expect(policies.filter((p) => JSON.stringify(p.Properties.PolicyDocument.Statement).includes(`"Ref":"${param[0]}"`)).map((p) => p.Properties.Roles)).toEqual([[{ Ref: peopleRole }]]);
    expect(JSON.stringify(all)).not.toMatch(/table\/vettid-org-vault/);
  });

  test("people may invoke the member API's member-vaults function (Delete refuses while the member has a vault), by its ARN from SSM, and only people", () => {
    const policies = Object.values<any>(t.findResources('AWS::IAM::Policy'));
    const all = policies.flatMap((p) => p.Properties.PolicyDocument.Statement);
    const param = Object.entries<any>(t.toJSON().Parameters).find(([, v]) => v.Default === '/vettid-org/prod/member-api/member-vaults-fn-arn')!;
    expect(param[1].Type).toBe('AWS::SSM::Parameter::Value<String>');
    const inv = all.filter((x: any) => JSON.stringify(x.Resource) === JSON.stringify({ Ref: param[0] }));
    expect(inv.map((x: any) => x.Action)).toEqual(['lambda:InvokeFunction']);
    const withEnv = Object.entries<any>(t.findResources('AWS::Lambda::Function')).filter(([, f]) => f.Properties.Environment?.Variables?.MEMBER_VAULTS_FN);
    expect(withEnv.map(([id]) => id.startsWith('People'))).toEqual([true]);
    expect(withEnv[0][1].Properties.Environment.Variables.MEMBER_VAULTS_FN).toEqual({ Ref: param[0] });
    const peopleRole = withEnv[0][1].Properties.Role['Fn::GetAtt'][0];
    expect(policies.filter((p) => JSON.stringify(p.Properties.PolicyDocument.Statement).includes(`"Ref":"${param[0]}"`)).map((p) => p.Properties.Roles)).toEqual([[{ Ref: peopleRole }]]);
  });

  test('resource policy allows only the exit-node egress IP (from SSM)', () => {
    const api = Object.values<any>(t.findResources('AWS::ApiGateway::RestApi'))[0];
    const stmt = api.Properties.Policy.Statement;
    expect(stmt).toHaveLength(1);
    expect(stmt[0].Effect).toBe('Allow');
    expect(JSON.stringify(stmt[0].Condition)).toContain('aws:SourceIp');
    expect(JSON.stringify(t.toJSON().Parameters)).toContain('/vettid-org/prod/admin-access/egress-ip');
  });

  test('every non-OPTIONS method uses the Cognito authorizer', () => {
    const methods = Object.values<any>(t.findResources('AWS::ApiGateway::Method'));
    const real = methods.filter((m) => m.Properties.HttpMethod !== 'OPTIONS');
    expect(real.length).toBeGreaterThanOrEqual(18); // 9 prefixes × (prefix + proxy)
    for (const m of real) expect(m.Properties.AuthorizationType).toBe('COGNITO_USER_POOLS');
  });

  test('five route-group Lambdas, Node 24 on ARM', () => {
    t.resourceCountIs('AWS::Lambda::Function', 5);
    t.allResourcesProperties('AWS::Lambda::Function', { Runtime: 'nodejs24.x', Architectures: ['arm64'] });
  });

  test('gateway-generated errors carry CORS so the UI can explain 401/403', () => {
    t.hasResourceProperties('AWS::ApiGateway::GatewayResponse', {
      ResponseType: 'DEFAULT_4XX',
      ResponseParameters: Match.objectLike({ 'gatewayresponse.header.Access-Control-Allow-Origin': "'https://admin.vettid.org'" }),
    });
  });

  test('people may read a member-pool user (approve: is a user already under the address this request\'s own?), beside creating one', () => {
    const fns = t.findResources('AWS::Lambda::Function');
    const roleId = Object.entries<any>(fns).find(([id]) => id.startsWith('People'))![1].Properties.Role['Fn::GetAtt'][0];
    const stmts = Object.values<any>(t.findResources('AWS::IAM::Policy'))
      .filter((p) => p.Properties.Roles.some((r: any) => r.Ref === roleId))
      .flatMap((p) => p.Properties.PolicyDocument.Statement);
    const memberPool = stmts.filter((s: any) => ([] as string[]).concat(s.Action).includes('cognito-idp:AdminCreateUser'));
    expect(memberPool).toHaveLength(1);
    expect(JSON.stringify(memberPool[0].Resource)).toMatch(/authmemberpoolarn/); // the member pool (SSM), not the admin pool
    expect(([] as string[]).concat(memberPool[0].Action).sort()).toEqual([
      'cognito-idp:AdminAddUserToGroup',
      'cognito-idp:AdminCreateUser',
      'cognito-idp:AdminDeleteUser',
      'cognito-idp:AdminDisableUser',
      'cognito-idp:AdminEnableUser',
      'cognito-idp:AdminGetUser',
      'cognito-idp:AdminUserGlobalSignOut',
    ]);
  });

  test('content Lambda can do everything its terms routes need', () => {
    const stmts = Object.values<any>(t.findResources('AWS::IAM::Policy'))
      .flatMap((p) => p.Properties.PolicyDocument.Statement)
      .filter((s: any) => JSON.stringify(s.Resource).includes('table/vettid-org-terms'));
    const actions = stmts.flatMap((s: any) => [].concat(s.Action));
    for (const a of ['Scan', 'GetItem', 'PutItem', 'Query', 'UpdateItem', 'DeleteItem']) expect(actions).toContain(`dynamodb:${a}`);
  });

  test('vault-canary Lambda may write only the vault_canary flag on a member row', () => {
    const fns = t.findResources('AWS::Lambda::Function');
    const roleId = Object.entries<any>(fns).find(([id]) => id.startsWith('VaultCanary'))![1].Properties.Role['Fn::GetAtt'][0];
    const stmts = Object.values<any>(t.findResources('AWS::IAM::Policy'))
      .filter((p) => p.Properties.Roles.some((r: any) => r.Ref === roleId))
      .flatMap((p) => p.Properties.PolicyDocument.Statement);
    const members = stmts.filter((s: any) => JSON.stringify(s.Resource).includes('table/vettid-org-members'));
    const actions = members.flatMap((s: any) => [].concat(s.Action)).sort();
    expect(actions).toEqual(['dynamodb:GetItem', 'dynamodb:Scan', 'dynamodb:UpdateItem']);
    const update = members.find((s: any) => [].concat(s.Action).includes('dynamodb:UpdateItem' as never));
    expect([].concat(update.Action)).toEqual(['dynamodb:UpdateItem']);
    expect(update.Condition).toEqual({
      'ForAllValues:StringEquals': { 'dynamodb:Attributes': ['user_guid', 'vault_canary', 'updated_at'] },
      StringEqualsIfExists: { 'dynamodb:ReturnValues': ['NONE', 'UPDATED_OLD', 'UPDATED_NEW'] },
    });
    // nothing else on the members table, its indexes, or any other data table but audit (PutItem)
    expect(JSON.stringify(members.map((s: any) => s.Resource))).not.toContain('/index/');
    const writes = stmts.flatMap((s: any) => [].concat(s.Action)).filter((a: string) => a.startsWith('dynamodb:'));
    expect(writes.sort()).toEqual(['dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:Scan', 'dynamodb:UpdateItem']);
  });

  test('vault-service Lambda: get and put the one switch parameter; no other function touches SSM', () => {
    const fns = t.findResources('AWS::Lambda::Function');
    const [fnId, fn] = Object.entries<any>(fns).find(([id]) => id.startsWith('VaultService'))!;
    expect(fn.Properties.Environment.Variables.VAULT_SERVICE_PARAM).toBe('/vettid-org/prod/switch/vault-service');
    const roleId = fns[fnId].Properties.Role['Fn::GetAtt'][0];
    const policies = Object.values<any>(t.findResources('AWS::IAM::Policy'));
    const own = policies.filter((p) => p.Properties.Roles.some((r: any) => r.Ref === roleId)).flatMap((p) => p.Properties.PolicyDocument.Statement);
    const ssm = own.filter((s: any) => JSON.stringify(s.Action).includes('ssm:'));
    expect(ssm).toHaveLength(1);
    expect(ssm[0].Action).toEqual(['ssm:GetParameter', 'ssm:PutParameter']);
    expect(JSON.stringify(ssm[0].Resource)).toContain(':parameter/vettid-org/prod/switch/vault-service"');
    // Its data rights: the audit table (append) only.
    const ddb = own.flatMap((s: any) => [].concat(s.Action)).filter((a: string) => a.startsWith('dynamodb:'));
    expect(ddb).toEqual(['dynamodb:PutItem']);
    const others = policies.filter((p) => !p.Properties.Roles.some((r: any) => r.Ref === roleId)).flatMap((p) => p.Properties.PolicyDocument.Statement);
    expect(JSON.stringify(others.map((s: any) => s.Action))).not.toContain('ssm:');
  });

  test('audit is append-only for writers (no Update/Delete on the audit table)', () => {
    const policies = JSON.stringify(t.findResources('AWS::IAM::Policy'));
    const auditStmts = Object.values<any>(t.findResources('AWS::IAM::Policy'))
      .flatMap((p) => p.Properties.PolicyDocument.Statement)
      .filter((s: any) => JSON.stringify(s.Resource).includes('table/vettid-org-audit'));
    expect(auditStmts.length).toBeGreaterThan(0);
    for (const s of auditStmts) {
      // BatchGetItem (2.6.0): the audit viewer reads the 90-day address records beside a page of events.
      for (const a of [].concat(s.Action)) expect(['dynamodb:PutItem', 'dynamodb:Query', 'dynamodb:BatchGetItem']).toContain(a);
    }
    const reads = auditStmts.filter((s: any) => [].concat(s.Action).some((a: string) => a !== 'dynamodb:PutItem'));
    expect(reads).toHaveLength(1); // the system (audit viewer) Lambda only
    expect(policies).not.toContain('dynamodb:*');
  });
});

describe('VettidOrgAdminSiteStack', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { VettidOrgAdminSiteStack } = require('../lib/stacks/admin-site-stack');
  const t = Template.fromStack(new VettidOrgAdminSiteStack(newApp(), 'AdminSite', { config, env }));

  test('admin.vettid.org distribution sits behind the exit-node web ACL', () => {
    t.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({
        Aliases: ['admin.vettid.org'],
        WebACLId: Match.objectLike({ Ref: Match.stringLikeRegexp('SsmParameterValue.*adminaccess.*sitewebaclarn') }),
      }),
    });
  });

  test('CSP permits only self, the admin API and the admin login', () => {
    const csp = JSON.stringify(t.findResources('AWS::CloudFront::ResponseHeadersPolicy'));
    expect(csp).toContain("connect-src 'self' https://admin-api.vettid.org https://vettid-org-admin.auth.us-east-1.amazoncognito.com;");
    expect(csp).toContain("script-src 'self'");
  });
});

describe('VettidOrgAuthStack member triggers', () => {
  const t = Template.fromStack(new VettidOrgAuthStack(newApp(), 'Auth2', { config, env }));

  test('member pool wires all three custom-auth triggers', () => {
    const pool = Object.values<any>(t.findResources('AWS::Cognito::UserPool')).find((p) => p.Properties.UserPoolName === 'vettid-org-members');
    expect(Object.keys(pool.Properties.LambdaConfig).sort()).toEqual(['CreateAuthChallenge', 'DefineAuthChallenge', 'VerifyAuthChallengeResponse']);
  });

  test('member client allows a 5-minute window for the PIN step', () => {
    t.hasResourceProperties('AWS::Cognito::UserPoolClient', { ClientName: 'vettid-org-account-site', AuthSessionValidity: 5 });
  });
});

describe('VettidOrgMemberApiStack', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { VettidOrgMemberApiStack } = require('../lib/stacks/member-api-stack');
  // The vaults stream (vault account) is context, set after VettidOrgVaultStack deploys.
  const apiApp = new cdk.App({ context: { vaultsStreamArn: 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vaults/stream/2026-10-05T00:00:00.000' } });
  const t = Template.fromStack(new VettidOrgMemberApiStack(apiApp, 'MemberApi', { config: loadConfig(apiApp.node), env }));

  test('four route groups + link mailer + eight jobs (incl. the vault notice job, W8, the vault service watch, the account push, 2.0.0, and the vault-names job, 2.2.0)', () => {
    t.resourceCountIs('AWS::Lambda::Function', 17); // and the start-over cancel and the member-vaults check, two more entry points of the cleanup module; 2.7.0: the recovery attempts sweep; the mail-jobs worker
    for (const p of ['/api/public', '/api/auth', '/api/account', '/api/vault']) {
      t.hasResourceProperties('AWS::ApiGatewayV2::Route', { RouteKey: `ANY ${p}/{proxy+}` });
    }
  });

  test('the mail jobs on the ratelimits table: their own keys only (lock, the claim and record of each email, daily count)', () => {
    const on = (fn: string) =>
      Object.values<any>(t.findResources('AWS::IAM::Policy')).filter((p) => JSON.stringify(p.Properties.Roles).includes(fn))
        .flatMap((p) => p.Properties.PolicyDocument.Statement).filter((x: any) => JSON.stringify(x.Resource).includes('table/vettid-org-ratelimits'))
        .map((x: any) => [[].concat(x.Action), x.Condition['ForAllValues:StringLike']['dynamodb:LeadingKeys']]);
    // The alarms' hand-off keeps nothing there: the worker claims, counts and records (docs/MAIL-JOBS-QUEUE.md).
    expect(on('VaultAlarmMailer')).toEqual([]);
    expect(on('MailJobsWorker')).toEqual([
      [['dynamodb:GetItem', 'dynamodb:UpdateItem'], ['mail-sent#*']],
      [['dynamodb:GetItem', 'dynamodb:UpdateItem'], ['vault-alarm-mail#*']], // the daily count: read before a send, one ADD after an accept
    ]);
    expect(on('VaultNamesJob')).toEqual([[['dynamodb:PutItem', 'dynamodb:DeleteItem'], ['vault-name-lock#*']]]);
    expect(on('VaultNoticeJob')).toEqual([
      [['dynamodb:GetItem', 'dynamodb:PutItem'], ['vault-notice#*']],
      [['dynamodb:PutItem', 'dynamodb:DeleteItem'], ['vault-notices-lock']],
    ]);
  });

  test('jobs are scheduled and the mailer reads the members stream', () => {
    t.hasResourceProperties('AWS::Events::Rule', { ScheduleExpression: 'rate(15 minutes)' });
    t.hasResourceProperties('AWS::Events::Rule', { ScheduleExpression: 'cron(0 7 * * ? *)' });
    t.hasResourceProperties('AWS::Events::Rule', { ScheduleExpression: 'cron(0 15 * * ? *)' }); // vault release notices
    // 2.1.0: the cleanup job's start-over run, every 5 minutes
    t.hasResourceProperties('AWS::Events::Rule', {
      ScheduleExpression: 'rate(5 minutes)',
      Targets: [Match.objectLike({ Input: JSON.stringify({ task: 'start_over' }) })],
    });
    t.hasResourceProperties('AWS::Lambda::EventSourceMapping', { StartingPosition: 'LATEST', BisectBatchOnFunctionError: true });
  });

  describe('MEMBER-API 2.6.0: withdrawing a request, declined requests, request removal', () => {
    const policies = Object.values<any>(t.findResources('AWS::IAM::Policy'));
    const stmtsOf = (roleMatch: RegExp) =>
      policies.filter((p) => roleMatch.test(JSON.stringify(p.Properties.Roles))).flatMap((p) => p.Properties.PolicyDocument.Statement);
    const actions = (stmts: any[]) => stmts.flatMap((s: any) => ([] as string[]).concat(s.Action));

    test('the cleanup job also runs every 15 minutes for withdrawn requests', () => {
      t.hasResourceProperties('AWS::Events::Rule', {
        ScheduleExpression: 'rate(15 minutes)',
        Targets: [Match.objectLike({ Input: JSON.stringify({ task: 'requests' }) })],
      });
    });

    test('the public (internet-facing) function can delete nothing: no DeleteItem, no SES or Cognito delete', () => {
      const pub = actions(stmtsOf(/Public/));
      expect(pub).toEqual(expect.arrayContaining(['dynamodb:UpdateItem', 'dynamodb:PutItem']));
      expect(pub.filter((a) => /Delete/.test(a))).toEqual([]);
    });

    test('the cleanup job removes: members rows, a request\'s own Cognito user (checked first), SES identities but never the domain\'s', () => {
      const stmts = stmtsOf(/vault-cleanup|Cleanup/);
      const all = actions(stmts);
      expect(all).toEqual(expect.arrayContaining(['dynamodb:DeleteItem', 'cognito-idp:AdminGetUser', 'cognito-idp:AdminDeleteUser', 'ses:DeleteEmailIdentity']));
      expect(stmts.some((s: any) => s.Effect === 'Deny' && [].concat(s.Action).includes('ses:DeleteEmailIdentity' as never))).toBe(true);
      // The mailing list: read (is the address on it?), and (MEMBER-API 2.14.0) the account
      // deletion's removal of its entry, as an unsubscribe: the row and its pointer, and a
      // release marker, which is all it may put (its key starts with #release#).
      const list = stmts.filter((s: any) => JSON.stringify(s.Resource).includes('table/vettid-org-mailing-list'));
      expect(list.map((x: any) => [[].concat(x.Action), x.Condition ?? null])).toEqual([
        [['dynamodb:GetItem', 'dynamodb:DeleteItem'], null],
        [['dynamodb:PutItem'], { 'ForAllValues:StringLike': { 'dynamodb:LeadingKeys': ['#release#*'] } }],
      ]);
      expect(JSON.stringify(list.map((x: any) => x.Resource))).not.toContain('/index/');
      // The same prefix the signup code's release markers use.
      expect(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'lambda', 'signup', 'subscribe.mjs'), 'utf8')).toContain('const releaseKey = () => `#release#${');
      // MEMBER-API 2.14.0: the ratelimits table, only the held step's once-per-run marker.
      const rl = stmts.filter((s: any) => JSON.stringify(s.Resource).includes('table/vettid-org-ratelimits'));
      expect(rl.map((x: any) => [[].concat(x.Action), x.Condition ?? null])).toEqual([
        [['dynamodb:PutItem'], { 'ForAllValues:StringLike': { 'dynamodb:LeadingKeys': ['acctdel-held#*'] } }],
      ]);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      expect(require('../lambda/jobs/cleanup').HELD_MARK_PREFIX).toBe('acctdel-held#');
    });

    describe('MEMBER-API 2.14.0: deleting the account', () => {
      const fnEnv = (prefix: string) => Object.entries<any>(t.findResources('AWS::Lambda::Function')).find(([id]) => id.startsWith(prefix))![1].Properties.Environment.Variables;
      const listStmts = (roleMatch: RegExp) => stmtsOf(roleMatch).filter((x: any) => JSON.stringify(x.Resource).includes('table/vettid-org-mailing-list'));

      test('the cleanup job disables sign-in and ends the sessions again for every canceled account, and may send the "not deleted yet" email', () => {
        const all = actions(stmtsOf(/vault-cleanup|Cleanup/));
        // AdminEnableUser: when the row reads active again after that disable (a cancel or a reinstate in between).
        expect(all).toEqual(expect.arrayContaining(['cognito-idp:AdminDisableUser', 'cognito-idp:AdminUserGlobalSignOut', 'cognito-idp:AdminEnableUser', 'ses:SendEmail']));
      });

      test('the account function: the member-vaults check (invoke, by name), the cancel link\'s AdminEnableUser, the mailing list read only', () => {
        const fns = Object.entries<any>(t.findResources('AWS::Lambda::Function'));
        const check = fns.find(([id]) => id.startsWith('MemberVaults'))!;
        const fn = fns.find(([id]) => id.startsWith('Account'))!;
        const roleId = fn[1].Properties.Role['Fn::GetAtt'][0];
        const stmts = policies.filter((p) => JSON.stringify(p.Properties.Roles).includes(roleId)).flatMap((p) => p.Properties.PolicyDocument.Statement);
        const invokes = stmts.filter((x: any) => [].concat(x.Action).includes('lambda:InvokeFunction' as never));
        expect(JSON.stringify(invokes)).toContain(check[0]);
        expect(fn[1].Properties.Environment.Variables).toMatchObject({ MEMBER_VAULTS_FN: { Ref: check[0] }, TABLE_MAILING_LIST: 'vettid-org-mailing-list' });
        expect(actions(stmts)).toEqual(expect.arrayContaining(['cognito-idp:AdminEnableUser', 'cognito-idp:AdminDisableUser', 'cognito-idp:AdminUserGlobalSignOut']));
        expect(actions(stmts.filter((x: any) => JSON.stringify(x.Resource).includes('table/vettid-org-mailing-list')))).toEqual(['dynamodb:GetItem']);
      });

      test('the members-stream mailer reads the mailing list (the confirmation\'s wording), and nothing else of it; its stream is not filtered', () => {
        expect(actions(listStmts(/MembersStreamMailer/))).toEqual(['dynamodb:GetItem']);
        expect(fnEnv('MembersStreamMailer')).toMatchObject({ TABLE_MAILING_LIST: 'vettid-org-mailing-list' });
        const mappings = Object.values<any>(t.findResources('AWS::Lambda::EventSourceMapping')).filter((m) => JSON.stringify(m.Properties.FunctionName).includes('MembersStreamMailer'));
        expect(mappings).toHaveLength(1);
        expect(mappings[0].Properties.FilterCriteria).toBeUndefined();
      });

      test('alarms on a held deletion and on a confirmation that could not be sent, as the removal alarms', () => {
        for (const [name, metric] of [['vettid-org-account-deletions-held', 'AccountDeletionsHeld'], ['vettid-org-account-deletion-mail-failures', 'AccountDeletionMailFailures']]) {
          t.hasResourceProperties('AWS::CloudWatch::Alarm', {
            AlarmName: name, Namespace: 'VettID/MemberApi', MetricName: metric, Statistic: 'Sum', Period: 3600,
            EvaluationPeriods: 1, Threshold: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', TreatMissingData: 'notBreaching',
            AlarmDescription: Match.stringLikeRegexp('RUNBOOK "Account deletions held"'),
          });
        }
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { deletionEmf } = require('../lambda/shared/account-deletion');
        for (const m of ['AccountDeletionsHeld', 'AccountDeletionMailFailures']) {
          const emf = JSON.parse(deletionEmf(m, 2, 0));
          expect(emf._aws.CloudWatchMetrics[0]).toEqual({ Namespace: 'VettID/MemberApi', Dimensions: [[]], Metrics: [{ Name: m, Unit: 'Count' }] });
          expect(emf[m]).toBe(2);
        }
      });
    });

    test("the cleanup job reads a member's row (a start-over is carried out only for an active account); it can delete one, as before, and cannot put or update one", () => {
      const members = stmtsOf(/vault-cleanup|Cleanup/).filter((s: any) => JSON.stringify(s.Resource).includes('table/vettid-org-members'));
      expect([...new Set(actions(members))].sort()).toEqual(['dynamodb:DeleteItem', 'dynamodb:GetItem', 'dynamodb:Query']);
      // The read is on the table only, not on an index.
      const get = members.filter((s: any) => ([] as string[]).concat(s.Action).includes('dynamodb:GetItem'));
      expect(get).toHaveLength(1);
      expect(JSON.stringify(get[0].Resource)).not.toContain('/index/');
    });

    test('the start-over cancel: a second function on the cleanup module that runs only cancelHandler, under the cleanup job\'s role (no role, policy or vault-account grant of its own); its ARN is published; no schedule targets it', () => {
      const fns = Object.entries<any>(t.findResources('AWS::Lambda::Function'));
      const cancel = fns.find(([id]) => id.startsWith('StartOverCancel'))!;
      const cleanupFn = fns.find(([id]) => id.startsWith('CleanupJob'))!;
      expect(cancel[1].Properties.Handler).toBe('index.cancelHandler');
      expect(cleanupFn[1].Properties.Handler).toBe('index.handler');
      expect(cancel[1].Properties.Role).toEqual(cleanupFn[1].Properties.Role);
      expect(cancel[1].Properties.FunctionName).toBeUndefined();
      expect(cleanupFn[1].Properties.FunctionName).toBeUndefined(); // still its generated name: not replaced
      // One role with the fixed name the vault account's policies know, and no role or policy made for the new function.
      const roles = Object.entries<any>(t.findResources('AWS::IAM::Role'));
      expect(roles.filter(([, r]) => r.Properties.RoleName === 'vettid-org-member-cleanup')).toHaveLength(1);
      expect(roles.filter(([id]) => id.startsWith('StartOverCancel'))).toEqual([]);
      expect(Object.keys(t.findResources('AWS::IAM::Policy')).filter((id) => id.startsWith('StartOverCancel'))).toEqual([]);
      const param = Object.values<any>(t.findResources('AWS::SSM::Parameter')).find((p) => p.Properties.Name === '/vettid-org/prod/member-api/start-over-cancel-fn-arn')!;
      expect(param.Properties.Value).toEqual({ 'Fn::GetAtt': [cancel[0], 'Arn'] });
      // The schedules still target the cleanup job only, with what they sent before.
      const targets = Object.values<any>(t.findResources('AWS::Events::Rule')).flatMap((r) => r.Properties.Targets ?? []);
      expect(targets.filter((x: any) => JSON.stringify(x.Arn).includes(cancel[0]))).toEqual([]);
      const cleanupInputs = targets.filter((x: any) => JSON.stringify(x.Arn).includes(cleanupFn[0])).map((x: any) => x.Input).sort();
      expect(cleanupInputs).toEqual(['{"task":"requests"}', '{"task":"start_over"}', undefined]);
      // Nobody in this stack may invoke it (the admin API does, from its own stack).
      expect(Object.values<any>(t.findResources('AWS::Lambda::Permission')).filter((p) => JSON.stringify(p.Properties.FunctionName).includes(cancel[0]))).toEqual([]);
    });

    test("the member-vaults check: a third function on the cleanup module that runs only memberVaultsHandler, under a fixed-name role of its own that may only Query the vaults table and its user-index; its ARN is published; no schedule targets it", () => {
      const fns = Object.entries<any>(t.findResources('AWS::Lambda::Function'));
      const check = fns.find(([id]) => id.startsWith('MemberVaults'))!;
      const cleanupFn = fns.find(([id]) => id.startsWith('CleanupJob'))!;
      expect(check[1].Properties.Handler).toBe('index.memberVaultsHandler');
      expect(check[1].Properties.Role).not.toEqual(cleanupFn[1].Properties.Role);
      const roleId = check[1].Properties.Role['Fn::GetAtt'][0];
      expect(t.findResources('AWS::IAM::Role')[roleId].Properties.RoleName).toBe('vettid-org-member-member-vaults');
      const stmts = Object.values<any>(t.findResources('AWS::IAM::Policy'))
        .filter((p) => JSON.stringify(p.Properties.Roles).includes(roleId))
        .flatMap((p) => p.Properties.PolicyDocument.Statement);
      const dynamo = stmts.filter((x: any) => JSON.stringify(x.Action).includes('dynamodb:'));
      expect([...new Set(dynamo.flatMap((x: any) => [].concat(x.Action)))]).toEqual(['dynamodb:Query']);
      expect(dynamo.flatMap((x: any) => [].concat(x.Resource)).map((r: any) => String(r).replace(/^.*:table\//, '')).sort()).toEqual(['vettid-org-vaults', 'vettid-org-vaults/index/user-index']);
      // Nothing else but its logs: no queue, no other table, no SES, no Cognito.
      expect(stmts.filter((x: any) => !JSON.stringify(x.Action).includes('dynamodb:') && !JSON.stringify(x.Action).includes('logs:') && !JSON.stringify(x.Action).includes('xray:'))).toEqual([]);
      const param = Object.values<any>(t.findResources('AWS::SSM::Parameter')).find((p) => p.Properties.Name === '/vettid-org/prod/member-api/member-vaults-fn-arn')!;
      expect(param.Properties.Value).toEqual({ 'Fn::GetAtt': [check[0], 'Arn'] });
      const targets = Object.values<any>(t.findResources('AWS::Events::Rule')).flatMap((r) => r.Properties.Targets ?? []);
      expect(targets.filter((x: any) => JSON.stringify(x.Arn).includes(check[0]))).toEqual([]);
      expect(Object.values<any>(t.findResources('AWS::Lambda::Permission')).filter((p) => JSON.stringify(p.Properties.FunctionName).includes(check[0]))).toEqual([]);
    });

    test('vaults without a member: alarms on the first sighting, on the deletions and on what was held, as the removal alarms; none on waiting or operator-held ones', () => {
      for (const [name, metric] of [['vettid-org-orphan-vaults-seen', 'OrphanVaultsSeen'], ['vettid-org-orphan-vault-deletions', 'OrphanVaultDeletions'], ['vettid-org-orphan-vaults-held', 'OrphanVaultsHeld']]) {
        t.hasResourceProperties('AWS::CloudWatch::Alarm', {
          AlarmName: name, Namespace: 'VettID/MemberApi', MetricName: metric, Statistic: 'Sum', Period: 3600,
          EvaluationPeriods: 1, Threshold: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', TreatMissingData: 'notBreaching',
        });
      }
      for (const m of ['OrphanVaultsWaiting', 'OrphanVaultsOperatorHeld']) expect(Object.values<any>(t.findResources('AWS::CloudWatch::Alarm')).filter((a) => a.Properties.MetricName === m)).toEqual([]);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const emf = JSON.parse(require('../lambda/jobs/cleanup').orphanVaultEmf({ marked: 3, waiting: 4, cleared: 9, requested: 2, operator_held: 5, held: 0, read_errors: 1, failures: 1 }, 0));
      expect(emf._aws.CloudWatchMetrics[0].Namespace).toBe('VettID/MemberApi');
      expect(emf._aws.CloudWatchMetrics[0].Dimensions).toEqual([[]]);
      expect(emf._aws.CloudWatchMetrics[0].Metrics.map((m: any) => m.Name)).toEqual(['OrphanVaultsSeen', 'OrphanVaultsWaiting', 'OrphanVaultDeletions', 'OrphanVaultsOperatorHeld', 'OrphanVaultsHeld']);
      expect([emf.OrphanVaultsSeen, emf.OrphanVaultsWaiting, emf.OrphanVaultDeletions, emf.OrphanVaultsOperatorHeld, emf.OrphanVaultsHeld]).toEqual([3, 4, 2, 5, 2]);
    });

    test('the cleanup job may write orphan_seen_at and (2.10.0) deletion_resumed_at on a vault row, never the host\'s deleting_at (and still nothing else new)', () => {
      const upd = stmtsOf(/vault-cleanup|Cleanup/).filter((x: any) => [].concat(x.Action).includes('dynamodb:UpdateItem' as never) && JSON.stringify(x.Resource).includes('table/vettid-org-vaults'));
      expect(upd.map((x: any) => x.Condition['ForAllValues:StringEquals']['dynamodb:Attributes'])).toEqual([['vault_id', 'deletion_requested_at', 'deletion', 'orphan_seen_at', 'deletion_resumed_at', 'account_deleted_at']]); // 2.11.0: the account deletion's mark
      expect(JSON.stringify(policies)).not.toContain('deleting_at');
    });

    test('held start-overs: alarms on a missing member row and on a failed read (three runs in a row), on the metrics the job writes; none on a suspended account', () => {
      const alarm = (name: string) => Object.values<any>(t.findResources('AWS::CloudWatch::Alarm')).find((a) => a.Properties.AlarmName === name)!;
      for (const [name, metric] of [['vettid-org-start-over-held-no-member', 'StartOverHeldNoMember'], ['vettid-org-start-over-held-read-error', 'StartOverHeldReadError']]) {
        expect(alarm(name).Properties).toMatchObject({
          Namespace: 'VettID/MemberApi', MetricName: metric, Statistic: 'Maximum', Period: 300,
          Threshold: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', EvaluationPeriods: 3, DatapointsToAlarm: 3, TreatMissingData: 'notBreaching',
        });
        expect(alarm(name).Properties.Dimensions).toBeUndefined();
        expect(alarm(name).Properties.AlarmActions).toBeUndefined(); // not the management account here; production is below
        expect(alarm(name).Properties.AlarmDescription).toContain('RUNBOOK');
      }
      expect(Object.values<any>(t.findResources('AWS::CloudWatch::Alarm')).filter((a) => a.Properties.MetricName === 'StartOverHeldNotActive')).toEqual([]);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const emf = JSON.parse(require('../lambda/jobs/cleanup').startOverEmf({ not_active: 1, no_member: 2, read_error: 3 }, 0));
      expect(emf._aws.CloudWatchMetrics[0].Namespace).toBe('VettID/MemberApi');
      expect(emf._aws.CloudWatchMetrics[0].Dimensions).toEqual([[]]);
      expect(emf._aws.CloudWatchMetrics[0].Metrics.map((m: any) => m.Name)).toEqual(['StartOverHeldNotActive', 'StartOverHeldNoMember', 'StartOverHeldReadError']);
      expect([emf.StartOverHeldNotActive, emf.StartOverHeldNoMember, emf.StartOverHeldReadError]).toEqual([1, 2, 3]);
    });

    test('alarms on the EMF metrics the cleanup job writes: a removal that fails, and one given up on', () => {
      for (const [name, metric] of [['vettid-org-request-removal-failing', 'RequestRemovalFailures'], ['vettid-org-request-removal-abandoned', 'RequestRemovalAbandoned']]) {
        t.hasResourceProperties('AWS::CloudWatch::Alarm', {
          AlarmName: name, Namespace: 'VettID/MemberApi', MetricName: metric, Statistic: 'Sum', Period: 3600,
          EvaluationPeriods: 1, Threshold: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', TreatMissingData: 'notBreaching',
        });
      }
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const emf = JSON.parse(require('../lambda/jobs/cleanup').removalEmf(1, 0, 0));
      expect(emf._aws.CloudWatchMetrics[0].Namespace).toBe('VettID/MemberApi');
      expect(emf._aws.CloudWatchMetrics[0].Metrics.map((m: any) => m.Name)).toEqual(['RequestRemovalFailures', 'RequestRemovalAbandoned']);
    });

    test('in production both alarm to the security-alerts topic', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ORG } = require('../lib/config');
      const prodApp = new cdk.App({ context: { vaultsStreamArn: 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vaults/stream/2026-10-05T00:00:00.000' } });
      const p = Template.fromStack(new VettidOrgMemberApiStack(prodApp, 'MemberApiProdRequests', { config: loadConfig(prodApp.node), env: { account: ORG.management, region: 'us-east-1' } }));
      const alarms = Object.values<any>(p.findResources('AWS::CloudWatch::Alarm')).filter((a) => String(a.Properties.AlarmName).startsWith('vettid-org-request-removal-'));
      expect(alarms).toHaveLength(2);
      for (const a of alarms) expect(JSON.stringify(a.Properties.AlarmActions)).toContain(`:sns:us-east-1:${ORG.management}:vettid-org-security-alerts`);
      // The two held-start-over alarms too.
      const held = Object.values<any>(p.findResources('AWS::CloudWatch::Alarm')).filter((a) => String(a.Properties.AlarmName).startsWith('vettid-org-start-over-held-'));
      expect(held.map((a) => a.Properties.AlarmName).sort()).toEqual(['vettid-org-start-over-held-no-member', 'vettid-org-start-over-held-read-error']);
      for (const a of held) expect(JSON.stringify(a.Properties.AlarmActions)).toContain(`:sns:us-east-1:${ORG.management}:vettid-org-security-alerts`);
      // And the one on vaults without a member.
      const orphans = Object.values<any>(p.findResources('AWS::CloudWatch::Alarm')).filter((a) => String(a.Properties.AlarmName).startsWith('vettid-org-orphan-vault'));
      expect(orphans.map((a) => a.Properties.AlarmName).sort()).toEqual(['vettid-org-orphan-vault-deletions', 'vettid-org-orphan-vaults-held', 'vettid-org-orphan-vaults-seen']);
      for (const a of orphans) expect(JSON.stringify(a.Properties.AlarmActions)).toContain(`:sns:us-east-1:${ORG.management}:vettid-org-security-alerts`);
      // MEMBER-API 2.14.0: the account deletion's two.
      const deletions = Object.values<any>(p.findResources('AWS::CloudWatch::Alarm')).filter((a) => String(a.Properties.AlarmName).startsWith('vettid-org-account-deletion'));
      expect(deletions.map((a) => a.Properties.AlarmName).sort()).toEqual(['vettid-org-account-deletion-mail-failures', 'vettid-org-account-deletions-held']);
      for (const a of deletions) expect(JSON.stringify(a.Properties.AlarmActions)).toContain(`:sns:us-east-1:${ORG.management}:vettid-org-security-alerts`);
    });

    test('function logs keep the retention they had (one month): not changed by 2.6.0', () => {
      const groups = Object.values<any>(t.findResources('AWS::Logs::LogGroup')).filter((g) => !g.Properties.LogGroupName);
      expect(groups.length).toBe(17); // the start-over cancel function's own, and the member-vaults check's; 2.7.0: the attempts sweep's; the mail-jobs worker's
      for (const g of groups) expect(g.Properties.RetentionInDays).toBe(30);
    });
  });

  test('no wildcard DynamoDB access; audit is append-only', () => {
    const stmts = Object.values<any>(t.findResources('AWS::IAM::Policy')).flatMap((p) => p.Properties.PolicyDocument.Statement);
    expect(JSON.stringify(stmts)).not.toContain('dynamodb:*');
    for (const s of stmts.filter((x: any) => JSON.stringify(x.Resource).includes('table/vettid-org-audit'))) {
      expect([].concat(s.Action)).toEqual(['dynamodb:PutItem']);
    }
  });

  test('functions that may delete SES identities are denied the vettid.org domain identity', () => {
    const stmts = Object.values<any>(t.findResources('AWS::IAM::Policy')).flatMap((p) => p.Properties.PolicyDocument.Statement);
    const deletes = stmts.filter((s: any) => ([] as string[]).concat(s.Action).includes('ses:DeleteEmailIdentity'));
    expect(deletes.some((s: any) => s.Effect === 'Allow')).toBe(true);
    expect(deletes.some((s: any) => s.Effect === 'Deny' && JSON.stringify(s.Resource).includes('identity/vettid.org'))).toBe(true);
  });

  describe('vault route group', () => {
    const stmts = () => Object.values<any>(t.findResources('AWS::IAM::Policy')).flatMap((p) => p.Properties.PolicyDocument.Statement);
    const str = (x: unknown) => JSON.stringify(x);

    test('release R: kms:Sign on the recovery request key, for the vault routes only; its id and ARN from SSM', () => {
      const signs = stmts().filter((s: any) => str(s.Action).includes('kms:Sign'));
      expect(signs).toHaveLength(1);
      expect(signs[0].Action).toBe('kms:Sign');
      expect(signs[0].Condition).toEqual({ StringEquals: { 'kms:SigningAlgorithm': 'ECDSA_SHA_256', 'kms:MessageType': 'DIGEST' } });
      expect(str(signs[0].Resource)).toMatch(/^\{"Ref":"SsmParameterValue.*recoveryrequestkeyarn/);
      const vaultFn = Object.values<any>(t.findResources('AWS::Lambda::Function')).find((f) => f.Properties.Environment?.Variables?.RECOVERY_REQUEST_KEY_ID);
      expect(vaultFn).toBeDefined();
      expect(str(vaultFn.Properties.Environment.Variables.RECOVERY_REQUEST_KEY_ARN)).toContain('recoveryrequestkeyarn');
      const withKey = Object.values<any>(t.findResources('AWS::Lambda::Function')).filter((f) => f.Properties.Environment?.Variables?.RECOVERY_REQUEST_KEY_ARN);
      expect(withKey).toHaveLength(1);
      const params = Object.values<any>(t.toJSON().Parameters).map((v) => v.Default);
      expect(params).toEqual(expect.arrayContaining(['/vettid-org/prod/data/recovery-request-key-arn', '/vettid-org/prod/data/recovery-request-key-id']));
    });

    test('2.9.0: RECOVERY_CANCEL_ID_FROM_RELEASE only when the context sets it, on the vault routes only; unset by default (never named)', () => {
      const fns = (tpl: Template) => Object.values<any>(tpl.findResources('AWS::Lambda::Function')).filter((f) => f.Properties.Environment?.Variables?.RECOVERY_CANCEL_ID_FROM_RELEASE !== undefined);
      expect(fns(t)).toHaveLength(0);
      const app = new cdk.App({ context: { headscaleLoginServer: 'https://headscale.example.net', recoveryCancelIdFromRelease: 3 } });
      const cfg = loadConfig(app.node);
      expect(cfg.recoveryCancelIdFromRelease).toBe(3);
      const set = fns(Template.fromStack(new VettidOrgMemberApiStack(app, 'MemberApiCancelId', { config: cfg, env })));
      expect(set).toHaveLength(1);
      expect(set[0].Properties.Environment.Variables.RECOVERY_CANCEL_ID_FROM_RELEASE).toBe('3');
      expect(set[0].Properties.Environment.Variables.RECOVERY_REQUEST_KEY_ID).toBeDefined(); // the vault routes' function
      // A staging synth reads its own key, never prod's; a bad value fails the synth.
      expect(loadConfig(new cdk.App({ context: { stage: 'staging', recoveryCancelIdFromRelease: 3 } }).node).recoveryCancelIdFromRelease).toBeUndefined();
      expect(loadConfig(new cdk.App({ context: { stage: 'staging', stagingRecoveryCancelIdFromRelease: '19' } }).node).recoveryCancelIdFromRelease).toBe(19);
      for (const bad of [0, -1, 'x', '', 1.5]) expect(() => loadConfig(new cdk.App({ context: { recoveryCancelIdFromRelease: bad } }).node)).toThrow(/recoveryCancelIdFromRelease/);
    });

    test('release R: the recovery attempts sweep runs every 5 minutes under its own role; it scans the request table and writes only the API\'s `recovery`', () => {
      const roleId = Object.entries<any>(t.findResources('AWS::IAM::Role')).find(([, r]) => r.Properties.RoleName === 'vettid-org-member-vault-attempts')![0];
      const fns = Object.entries<any>(t.findResources('AWS::Lambda::Function')).filter(([, f]) => str(f.Properties.Role).includes(roleId));
      expect(fns).toHaveLength(1);
      const rule = Object.values<any>(t.findResources('AWS::Events::Rule')).find((r) => str(r.Properties.Targets).includes(fns[0][0]));
      expect(rule.Properties.ScheduleExpression).toBe('rate(5 minutes)');
      const pol = Object.values<any>(t.findResources('AWS::IAM::Policy')).filter((p) => str(p.Properties.Roles).includes(roleId)).flatMap((p) => p.Properties.PolicyDocument.Statement);
      expect(str(pol)).not.toContain('sqs:');
      expect(str(pol)).not.toContain('kms:');
      const vaultWrite = pol.find((x: any) => x.Action === 'dynamodb:UpdateItem' && str(x.Resource).includes('table/vettid-org-vaults'));
      expect(vaultWrite.Condition['ForAllValues:StringEquals']['dynamodb:Attributes']).toEqual(['vault_id', 'recovery', 'updated_at']);
      const scans = pol.filter((x: any) => str(x.Action).includes('dynamodb:Scan'));
      expect(scans).toHaveLength(2);
      const reqScan = scans.find((x: any) => str(x.Resource).includes('table/vettid-org-vault-requests'));
      expect(reqScan.Condition).toBeUndefined();
      // 2.9.0: the vault table only projected to three attributes (the host's P15 conditions); never all of them.
      const vaultScan = scans.find((x: any) => str(x.Resource).includes('table/vettid-org-vaults'));
      expect(vaultScan.Condition).toEqual({
        'ForAllValues:StringEquals': { 'dynamodb:Attributes': ['vault_id', 'recovery', 'recovery_cancelled'] },
        StringEqualsIfExists: { 'dynamodb:Select': 'SPECIFIC_ATTRIBUTES' },
        Null: { 'dynamodb:Attributes': 'false' },
      });
      expect(str(vaultScan.Resource)).not.toContain('/index/');
      // N1: on the request table it may put only cancel links and update only the notices' attributes.
      const reqStmts = pol.filter((x: any) => str(x.Resource).includes('table/vettid-org-vault-requests'));
      expect(reqStmts.map((x: any) => x.Action).sort()).toEqual(['dynamodb:PutItem', 'dynamodb:Scan', 'dynamodb:UpdateItem', 'dynamodb:UpdateItem']);
      expect(reqStmts.find((x: any) => x.Action === 'dynamodb:PutItem').Condition).toEqual({ 'ForAllValues:StringLike': { 'dynamodb:LeadingKeys': ['rcancel#*'] } });
      const [slotUpdate, noticeUpdate] = reqStmts.filter((x: any) => x.Action === 'dynamodb:UpdateItem');
      expect(slotUpdate.Condition).toEqual({
        'ForAllValues:StringEquals': {
          'dynamodb:Attributes': [
            'request_id', 'expires_at', 'recovery_id', 'code', 'attempt_noticing', 'attempt_notice_tries', 'attempt_noticed_at', 'attempt_notice_failed',
            'cancel_noticed_at', 'cancelled_recovery_id',
          ],
        },
      });
      // 2.9.0: the notice of a cancel from the phone, its own rows and attributes only (the one update that may create an item).
      expect(noticeUpdate.Condition).toEqual({
        'ForAllValues:StringEquals': {
          'dynamodb:Attributes': ['request_id', 'vault_id', 'user_guid', 'recovery_id', 'noticing', 'notice_tries', 'noticed_at', 'notice_failed', 'expires_at'],
        },
        'ForAllValues:StringLike': { 'dynamodb:LeadingKeys': ['rcnotice#*'] },
      });
      // It never writes recovery_cancelled (the host's), anywhere.
      for (const w of pol.filter((x: any) => /PutItem|UpdateItem/.test(str(x.Action)))) expect(str(w.Condition ?? {})).not.toContain('recovery_cancelled');
    });

    test('sqs:SendMessage only to vettid-org-vault-control-* queues, the stream jobs\' failure queue and the mail-jobs queue; the worker alone receives', () => {
      const queue = (name: string) => Object.keys(t.findResources('AWS::SQS::Queue')).find((k) => new RegExp(`^${name}[0-9A-F]{8}$`).test(k))!;
      const to = (prefix: string) => (s: any) => str(s.Resource) === str({ 'Fn::GetAtt': [queue(prefix), 'Arn'] });
      const toFailures = to('StreamFailures');
      const toMail = to('MailJobs');
      const all = stmts().filter((s: any) => str(s.Action).includes('sqs:'));
      expect(all.filter(toFailures)).toHaveLength(3); // the three stream jobs
      for (const q of all.filter(toFailures)) expect(q.Action).toEqual(['sqs:SendMessage', 'sqs:GetQueueAttributes', 'sqs:GetQueueUrl']);
      // The two hand-offs send; the worker's event source receives. Nothing touches the DLQ but an operator.
      expect(all.filter(toMail).map((q: any) => q.Action)).toEqual([
        'sqs:SendMessage', 'sqs:SendMessage',
        ['sqs:ReceiveMessage', 'sqs:ChangeMessageVisibility', 'sqs:GetQueueUrl', 'sqs:DeleteMessage', 'sqs:GetQueueAttributes'],
      ]);
      expect(all.filter(to('MailJobsDlq'))).toEqual([]);
      const sqsStmts = all.filter((s: any) => !toFailures(s) && !toMail(s));
      expect(sqsStmts).toHaveLength(3); // the vault routes, the cleanup job's vault deletions (§12.5), the account push (2.0.0)
      for (const q of sqsStmts) {
        expect(q.Action).toBe('sqs:SendMessage');
        expect(str(q.Resource)).toContain(':369484479783:vettid-org-vault-control-*'); // the vault account
      }
    });

    test("vault and release writes are limited to the API's own attributes (never lease, sealed_release or status)", () => {
      const writes = stmts().filter(
        (s: any) => /dynamodb:(PutItem|UpdateItem)/.test(str(s.Action)) && /table\/vettid-org-(vaults|vault-releases)"/.test(str(s.Resource)),
      );
      expect(writes).toHaveLength(7); // the API's two, the alarm mailer's, the cleanup job's deletion mark and start request, the vault-names job's (2.2.0), the attempts sweep's (2.7.0)
      for (const w of writes) {
        const attrs: string[] = w.Condition['ForAllValues:StringEquals']['dynamodb:Attributes'];
        for (const f of ['lease', 'sealed_release', 'vault_version', 'state_version', 'status', 'available']) expect(attrs).not.toContain(f);
      }
      // The instance registry is read-only to the API.
      const instanceWrites = stmts().filter((s: any) => str(s.Resource).includes('vettid-org-vault-instances') && /Put|Update|Delete/.test(str(s.Action)));
      expect(instanceWrites).toHaveLength(0);
    });

    test('the alarm mailer: only the vaults stream records with alarm_pending, or (2.7.1) of a deleted row handled and swept, and may only clear the alarm flag', () => {
      t.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
        StartingPosition: 'LATEST',
        FilterCriteria: {
          Filters: [
            { Pattern: JSON.stringify({ eventName: ['MODIFY'], dynamodb: { NewImage: { alarm_pending: { BOOL: [true] } } } }) },
            {
              Pattern: JSON.stringify({
                eventName: ['MODIFY'],
                dynamodb: {
                  NewImage: {
                    state: { S: ['deleted'] },
                    att_sweep_pending: { BOOL: [{ exists: false }] },
                    alarm: { M: { kind: { S: ['vault_deleted'] }, handled_at: { N: [{ exists: true }] } } },
                  },
                },
              }),
            },
          ],
        },
      });
      const alarmWrites = stmts().filter(
        (s: any) => str(s.Action) === '"dynamodb:UpdateItem"' && str(s.Resource).includes('table/vettid-org-vaults"') && str(s.Condition).includes('alarm_pending'),
      );
      expect(alarmWrites).toHaveLength(1);
      expect(alarmWrites[0].Condition['ForAllValues:StringEquals']['dynamodb:Attributes']).toEqual(['vault_id', 'alarm', 'alarm_pending']);
      // The API itself never writes alarm fields.
      const apiWrites = stmts().filter((s: any) => /PutItem/.test(str(s.Action)) && str(s.Resource).includes('table/vettid-org-vaults"'));
      for (const w of apiWrites) expect(str(w.Condition)).not.toContain('alarm');
    });

    test('2.2.0: the vault-names job reads only name_change_pending records; may only clear the flag and write the result, and on the member row only the names', () => {
      t.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
        StartingPosition: 'LATEST',
        BisectBatchOnFunctionError: true,
        FilterCriteria: { Filters: [{ Pattern: JSON.stringify({ eventName: ['MODIFY'], dynamodb: { NewImage: { name_change_pending: { BOOL: [true] } } } }) }] },
      });
      const fn = Object.entries<any>(t.findResources('AWS::Lambda::Function')).find(([id]) => id.startsWith('VaultNamesJob'))!;
      expect(fn[1].Properties.Environment.Variables.ACCOUNT_PUSH_FN).toBeDefined();
      const roles = Object.values<any>(t.findResources('AWS::IAM::Role'));
      expect(roles.map((r) => r.Properties.RoleName)).toContain('vettid-org-member-vault-names');
      const policy = Object.values<any>(t.findResources('AWS::IAM::Policy')).find((p) => str(p.Properties.Roles).includes('VaultNamesJob'))!;
      const own = policy.Properties.PolicyDocument.Statement;
      const vaultWrites = own.filter((s: any) => str(s.Action).includes('UpdateItem') && str(s.Resource).includes('table/vettid-org-vaults"'));
      expect(vaultWrites).toHaveLength(1);
      expect(vaultWrites[0].Condition['ForAllValues:StringEquals']['dynamodb:Attributes']).toEqual(['vault_id', 'name_change', 'name_change_pending', 'name_change_result']);
      const memberWrites = own.filter((s: any) => str(s.Action).includes('UpdateItem') && str(s.Resource).includes('table/vettid-org-members'));
      expect(memberWrites).toHaveLength(1);
      expect(memberWrites[0].Condition['ForAllValues:StringEquals']['dynamodb:Attributes']).toEqual(['user_guid', 'first_name', 'last_name', 'name_changed_at', 'name_change_applied', 'name_notice_pending', 'name_notice_at', 'updated_at']);
      // The check's own source of pending notices: a Query of the members' sparse index, its one partition, nothing else of the table.
      const index = own.filter((s: any) => str(s.Action).includes('dynamodb:Query') && str(s.Resource).includes('table/vettid-org-members'));
      expect(index).toHaveLength(1);
      expect(index[0].Condition['ForAllValues:StringLike']['dynamodb:LeadingKeys']).toEqual(['y']);
      // Nothing else: no vault queue sends (account-push sends; its event source only reports to the failure queue), no deletes, no other table writes.
      const queues = own.filter((s: any) => str(s.Action).includes('sqs:'));
      expect(queues.map((s: any) => s.Resource)).toEqual([
        { 'Fn::GetAtt': [expect.stringMatching(/^MailJobs/), 'Arn'] }, // the change's email, queued
        { 'Fn::GetAtt': [expect.stringMatching(/^StreamFailures/), 'Arn'] },
      ]);
      expect(own.filter((s: any) => /PutItem|DeleteItem/.test(str(s.Action)) && /vettid-org-(members|vaults)/.test(str(s.Resource)))).toEqual([]);
      expect(own.some((s: any) => str(s.Action).includes('lambda:InvokeFunction'))).toBe(true);
      // The worker sends its email.
      expect(own.some((s: any) => str(s.Action).includes('ses:'))).toBe(false);
    });

    test('the alarms\' hand-off: no SES, no member or audit rights; it may only queue (sqs:SendMessage), with a whole-call deadline', () => {
      const policy = Object.values<any>(t.findResources('AWS::IAM::Policy')).find((p) => str(p.Properties.Roles).includes('VaultAlarmMailer'))!;
      const own = policy.Properties.PolicyDocument.Statement;
      expect(own.some((s: any) => str(s.Action).includes('ses:'))).toBe(false);
      expect(own.filter((s: any) => /table\/vettid-org-(members|audit|ratelimits)/.test(str(s.Resource)))).toEqual([]);
      const queues = own.filter((s: any) => str(s.Action).includes('sqs:'));
      expect(queues.map((s: any) => [s.Action, s.Resource])).toEqual([
        ['sqs:SendMessage', { 'Fn::GetAtt': [expect.stringMatching(/^MailJobs[0-9A-F]{8}$/), 'Arn'] }],
        [expect.anything(), { 'Fn::GetAtt': [expect.stringMatching(/^StreamFailures/), 'Arn'] }],
      ]);
      const fns = Object.entries<any>(t.findResources('AWS::Lambda::Function'));
      for (const id of ['VaultAlarmMailer', 'VaultNamesJob']) {
        const vars = fns.find(([k]) => k.startsWith(id))![1].Properties.Environment.Variables;
        expect(vars.AWS_CALL_DEADLINE_MS).toBe('10000');
        expect(vars.MAIL_QUEUE_URL).toEqual({ Ref: expect.stringMatching(/^MailJobs[0-9A-F]{8}$/) });
      }
      const worker = Object.values<any>(t.findResources('AWS::IAM::Policy')).find((p) => str(p.Properties.Roles).includes('MailJobsWorker'))!;
      const sends = worker.Properties.PolicyDocument.Statement.filter((s: any) => str(s.Action).includes('ses:SendEmail'));
      // Mail from the configured sender only: any identity (a stage in the SES sandbox names the recipients' too), on every stage, and that From address.
      expect(sends).toHaveLength(1);
      expect(sends[0].Condition).toEqual({ StringEquals: { 'ses:FromAddress': 'no-reply@vettid.org' } });
      expect(str(sends[0].Resource)).toContain(':identity/*');
      // The member row: the address and the names, nothing else; the ratelimits rights are reads and updates of the worker's own keys.
      const members = worker.Properties.PolicyDocument.Statement.filter((s: any) => str(s.Resource).includes('table/vettid-org-members'));
      expect(members.map((s: any) => [s.Action, s.Condition['ForAllValues:StringEquals']['dynamodb:Attributes']])).toEqual([['dynamodb:GetItem', ['user_guid', 'email', 'first_name', 'last_name', 'name_change_applied']]]);
      expect(members[0].Condition.Null).toEqual({ 'dynamodb:Attributes': 'false' }); // a request that names no attribute is refused
      const audit = worker.Properties.PolicyDocument.Statement.filter((s: any) => str(s.Resource).includes('table/vettid-org-audit'));
      expect(audit.map((s: any) => s.Action)).toEqual(['dynamodb:PutItem']);
    });

    test('vault rows are deleted only by the cleanup job and the deletion notice (§12.5)', () => {
      const deletes = stmts().filter((s: any) => str(s.Action).includes('dynamodb:DeleteItem') && str(s.Resource).includes('table/vettid-org-vaults'));
      expect(deletes).toHaveLength(2);
      const actions = deletes.map((d: any) => ([] as string[]).concat(d.Action).sort().join(',')).sort();
      expect(actions).toEqual(['dynamodb:DeleteItem', 'dynamodb:DeleteItem,dynamodb:Query,dynamodb:Scan']);
      // The cleanup job may only mark a deletion requested.
      const mark = stmts().filter((s: any) => String(str(s.Condition)).includes('deletion_requested_at'));
      expect(mark).toHaveLength(1);
      expect(mark[0].Condition['ForAllValues:StringEquals']['dynamodb:Attributes']).toEqual(['vault_id', 'deletion_requested_at', 'deletion', 'orphan_seen_at', 'deletion_resumed_at', 'account_deleted_at']); // 2.6.5: the orphan mark; 2.10.0: the resume; 2.11.0: the account deletion's mark
    });

    test('the queue URL prefix is pinned to the vault account and region', () => {
      const fns = Object.values<any>(t.findResources('AWS::Lambda::Function'));
      const vs = fns.filter((f) => f.Properties.Environment?.Variables?.VAULT_QUEUE_URL_PREFIX);
      expect(vs).toHaveLength(3); // the vault routes, the cleanup job and the account push
      for (const v of vs) {
        expect(str(v.Properties.Environment.Variables.VAULT_QUEUE_URL_PREFIX)).toContain('https://sqs.us-east-1.amazonaws.com/369484479783/vettid-org-vault-control-');
      }
    });
  });

  describe('MEMBER-API 2.0.0: setup codes, app keys, the account push', () => {
    const fns = () => Object.entries<any>(t.findResources('AWS::Lambda::Function'));
    const fnOf = (prefix: string) => fns().find(([id]) => id.startsWith(prefix))![1];
    const stmtsOf = (prefix: string) => {
      const roleId = fnOf(prefix).Properties.Role['Fn::GetAtt'][0];
      return Object.values<any>(t.findResources('AWS::IAM::Policy'))
        .filter((p) => p.Properties.Roles.some((r: any) => r.Ref === roleId))
        .flatMap((p) => p.Properties.PolicyDocument.Statement);
    };
    const str = (v: unknown) => JSON.stringify(v);

    test('only the vault routes read k_code, by name (an SSM SecureString nobody here can write)', () => {
      const all = Object.values<any>(t.findResources('AWS::IAM::Policy')).flatMap((p) => p.Properties.PolicyDocument.Statement);
      const keyStmts = all.filter((x: any) => str(x.Resource).includes('enroll-code-key'));
      expect(keyStmts).toHaveLength(1);
      expect(keyStmts[0].Action).toBe('ssm:GetParameter');
      expect(str(keyStmts[0].Resource)).toContain(':parameter/vettid-org/prod/member/enroll-code-key"');
      expect(stmtsOf('VaultFunction')).toContainEqual(keyStmts[0]);
      expect(fnOf('VaultFunction').Properties.Environment.Variables.ENROLL_CODE_KEY_PARAM).toBe('/vettid-org/prod/member/enroll-code-key');
      expect(all.some((x: any) => str(x.Action).includes('ssm:Put'))).toBe(false);
    });

    test('the vault routes: members by email (typed codes), subscriptions (the snapshot), no legacy session variable', () => {
      const own = stmtsOf('VaultFunction');
      expect(own.some((x: any) => str(x.Action).includes('dynamodb:Query') && str(x.Resource).includes('vettid-org-members/index/*'))).toBe(true);
      expect(own.some((x: any) => str(x.Action).includes('dynamodb:GetItem') && str(x.Resource).includes('vettid-org-subscriptions'))).toBe(true);
      expect(fnOf('VaultFunction').Properties.Environment.Variables.VAULT_LEGACY_SESSION_AUTH).toBeUndefined();
    });

    test('the account push: fixed names, the vault grants of its own matrix entry, invoked by the account routes', () => {
      const push = fnOf('VaultAccountPush');
      expect(push.Properties.FunctionName).toBe('vettid-org-member-account-push');
      t.hasResourceProperties('AWS::IAM::Role', { RoleName: 'vettid-org-member-account-push' });
      const own = stmtsOf('VaultAccountPush');
      const vault = own.filter((x: any) => str(x.Resource).includes('369484479783'));
      expect(vault.map((x: any) => [x.Action, x.Resource])).toEqual([
        ['dynamodb:GetItem', 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vaults'],
        ['dynamodb:GetItem', 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vault-instances'],
        ['dynamodb:PutItem', 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vault-requests'],
        ['sqs:SendMessage', 'arn:aws:sqs:us-east-1:369484479783:vettid-org-vault-control-*'],
      ]);
      expect(own.some((x: any) => str(x.Action).includes('UpdateItem'))).toBe(false);
      expect(str(fnOf('AccountFunction').Properties.Environment.Variables.ACCOUNT_PUSH_FN)).toContain('VaultAccountPush');
      expect(stmtsOf('AccountFunction').some((x: any) => str(x.Action).includes('lambda:InvokeFunction'))).toBe(true);
    });

    test('alarm MemberEnrollTypedCeiling on the EMF metric the vault routes write', () => {
      t.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'vettid-org-member-enroll-typed-ceiling',
        Namespace: 'VettID/MemberApi',
        MetricName: 'EnrollTypedCeiling',
        Statistic: 'Sum',
        Threshold: 1,
        ComparisonOperator: 'GreaterThanOrEqualToThreshold',
        TreatMissingData: 'notBreaching',
      });
    });

    test('the removed legacy session switch: its context keys are refused on every stage', () => {
      expect(() => loadConfig(new cdk.App({ context: { prodVaultLegacySessionAuth: true } }).node)).toThrow(/removed/);
      expect(() => loadConfig(new cdk.App({ context: { vaultLegacySessionAuth: true } }).node)).toThrow(/removed/);
      expect(() => loadConfig(new cdk.App({ context: { stage: 'staging', stagingVaultLegacySessionAuth: true } }).node)).toThrow(/removed/);
      expect(() => loadConfig(new cdk.App({ context: { stage: 'staging', stagingVaultLegacySessionAuth: 'false' } }).node)).toThrow(/removed/);
      // Whatever the stage, and the message names the key found.
      expect(() => loadConfig(new cdk.App({ context: { stage: 'staging', prodVaultLegacySessionAuth: true } }).node)).toThrow(/^context prodVaultLegacySessionAuth: removed/);
      expect(() => loadConfig(new cdk.App({ context: { stagingVaultLegacySessionAuth: true } }).node)).toThrow(/^context stagingVaultLegacySessionAuth: removed.*cdk\.json context/);
      expect(() => loadConfig(new cdk.App({ context: { stage: 'staging' } }).node)).not.toThrow();
    });
  });

  describe('vault service switch (MEMBER-API "Vault service pause")', () => {
    const PARAM_ARN = ':parameter/vettid-org/prod/switch/vault-service"';
    const fns = () => Object.entries<any>(t.findResources('AWS::Lambda::Function'));
    const roleOf = (prefix: string) => fns().find(([id]) => id.startsWith(prefix))![1].Properties.Role['Fn::GetAtt'][0];
    const stmtsOf = (roleId: string) =>
      Object.values<any>(t.findResources('AWS::IAM::Policy'))
        .filter((p) => p.Properties.Roles.some((r: any) => r.Ref === roleId))
        .flatMap((p) => p.Properties.PolicyDocument.Statement);

    test('read-only: ssm:GetParameter on the one parameter, for the vault routes, the cleanup job and the watch; nobody here may write it', () => {
      const all = Object.values<any>(t.findResources('AWS::IAM::Policy')).flatMap((p) => p.Properties.PolicyDocument.Statement);
      // (The vault routes also read the setup codes' key, MEMBER-API 2.0.0: below.)
      const ssm = all.filter((s: any) => JSON.stringify(s.Action).includes('ssm:') && !JSON.stringify(s.Resource).includes('enroll-code-key'));
      expect(ssm).toHaveLength(3);
      for (const s of ssm) {
        expect(s.Action).toBe('ssm:GetParameter');
        expect(JSON.stringify(s.Resource)).toContain(PARAM_ARN);
      }
      for (const prefix of ['VaultFunction', 'CleanupJob', 'VaultServiceWatch']) {
        const own = stmtsOf(roleOf(prefix)).filter((s: any) => JSON.stringify(s.Resource).includes(PARAM_ARN));
        expect({ prefix, n: own.length }).toEqual({ prefix, n: 1 });
      }
      const withEnv = fns().filter(([, f]) => f.Properties.Environment?.Variables?.VAULT_SERVICE_PARAM).map(([id]) => id.replace(/[0-9A-F]{8}$/, ''));
      expect(withEnv.sort()).toEqual(['CleanupJobFn', 'VaultFunctionFn', 'VaultServiceWatchFn']);
    });

    test('the watch: every 5 minutes, no rights but the read (the metric is EMF, no PutMetricData)', () => {
      t.hasResourceProperties('AWS::Events::Rule', { ScheduleExpression: 'rate(5 minutes)' });
      const own = stmtsOf(roleOf('VaultServiceWatch'));
      expect(own.map((s: any) => s.Action)).toEqual(['ssm:GetParameter']);
    });

    test('alarms: paused (5 min) and paused for 24 h, on VettID/MemberApi VaultServicePaused; no recipient outside the management account', () => {
      t.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'vettid-org-vault-service-paused', Namespace: 'VettID/MemberApi', MetricName: 'VaultServicePaused',
        Statistic: 'Maximum', Period: 300, EvaluationPeriods: 1, Threshold: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', TreatMissingData: 'notBreaching',
      });
      t.hasResourceProperties('AWS::CloudWatch::Alarm', { AlarmName: 'vettid-org-vault-service-paused-24h', Period: 3600, EvaluationPeriods: 24, DatapointsToAlarm: 24 });
      for (const a of Object.values<any>(t.findResources('AWS::CloudWatch::Alarm'))) expect(a.Properties.AlarmActions).toBeUndefined();
    });

    test('a silent watch alarms: no VaultServicePaused sample for 20 minutes (missing data breaches)', () => {
      t.hasResourceProperties('AWS::CloudWatch::Alarm', {
        AlarmName: 'vettid-org-vault-service-watch-silent', Namespace: 'VettID/MemberApi', MetricName: 'VaultServicePaused',
        Statistic: 'SampleCount', Period: 300, EvaluationPeriods: 4, DatapointsToAlarm: 4, Threshold: 1,
        ComparisonOperator: 'LessThanThreshold', TreatMissingData: 'breaching',
      });
    });

    test('in production (the management account) all three alarm to the security-alerts topic; the paused and silent-watch alarms also say when they end', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ORG } = require('../lib/config');
      const prodApp = new cdk.App({ context: { vaultsStreamArn: 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vaults/stream/2026-10-05T00:00:00.000' } });
      const p = Template.fromStack(new VettidOrgMemberApiStack(prodApp, 'MemberApiProd', { config: loadConfig(prodApp.node), env: { account: ORG.management, region: 'us-east-1' } }));
      const topic = `:sns:us-east-1:${ORG.management}:vettid-org-security-alerts`;
      const alarms = Object.values<any>(p.findResources('AWS::CloudWatch::Alarm')).filter((a) => String(a.Properties.AlarmName).startsWith('vettid-org-vault-service-'));
      expect(alarms.map((a) => a.Properties.AlarmName).sort()).toEqual([
        'vettid-org-vault-service-paused', 'vettid-org-vault-service-paused-24h', 'vettid-org-vault-service-watch-silent',
      ]);
      for (const a of alarms) expect(JSON.stringify(a.Properties.AlarmActions)).toContain(topic);
      const first = alarms.find((a) => a.Properties.AlarmName === 'vettid-org-vault-service-paused');
      expect(JSON.stringify(first.Properties.OKActions)).toContain(topic);
      expect(alarms.find((a) => a.Properties.AlarmName.endsWith('-24h')).Properties.OKActions).toBeUndefined();
      const silent = alarms.find((a) => a.Properties.AlarmName.endsWith('-watch-silent'));
      expect(JSON.stringify(silent.Properties.OKActions)).toContain(topic);
    });

    test('no deploy creates or changes the parameter', () => {
      const params = Object.values<any>(t.findResources('AWS::SSM::Parameter'));
      expect(JSON.stringify(params)).not.toContain('switch/vault-service');
    });
  });

  test('access log records request metadata only', () => {
    const stage = Object.values<any>(t.findResources('AWS::ApiGatewayV2::Stage'))[0];
    const fmt = stage.Properties.AccessLogSettings.Format as string;
    expect(fmt).toContain('$context.requestId');
    expect(fmt.toLowerCase()).not.toMatch(/cookie|header|body/);
  });

  test('origin-verify secret is generated, and published API domain feeds the site', () => {
    t.hasResourceProperties('AWS::SecretsManager::Secret', { Name: 'vettid-org-member-api/origin-verify' });
    t.hasResourceProperties('AWS::SSM::Parameter', { Name: '/vettid-org/prod/member-api/domain' });
  });
});

describe('VettidOrgAccountSiteStack', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { VettidOrgAccountSiteStack } = require('../lib/stacks/account-site-stack');
  const t = Template.fromStack(new VettidOrgAccountSiteStack(newApp(), 'AccountSite', { config, env }));

  test('the edge gate (MEMBER-API 2.14.0): /account/delete/ and its cancel page are served signed out; the rest of /account/ is still redirected', () => {
    const code = Object.values<any>(t.findResources('AWS::CloudFront::Function')).map((f) => f.Properties.FunctionCode as string).find((c) => c.includes('var GATE'))!;
    // eslint-disable-next-line no-new-func
    const handler = new Function(`${code}; return handler;`)() as (e: unknown) => any;
    const status = (uri: string) => handler({ request: { uri, headers: {}, querystring: {}, cookies: {} } }).statusCode;
    for (const uri of ['/account/', '/account', '/account/deletex', '/account/deletex/', '/account/vault/deletion/']) expect([uri, status(uri)]).toEqual([uri, 302]);
    for (const uri of ['/account/delete/', '/account/delete', '/account/delete/cancel/']) expect(status(uri)).not.toBe(302);
  });

  test('/api/* goes to the member API with the origin-verify header, uncached', () => {
    const dist = Object.values<any>(t.findResources('AWS::CloudFront::Distribution'))[0].Properties.DistributionConfig;
    expect(dist.Aliases).toEqual(['account.vettid.org']);
    const api = dist.CacheBehaviors.find((b: any) => b.PathPattern === '/api/*');
    expect(api.ViewerProtocolPolicy).toBe('https-only');
    const origin = dist.Origins.find((o: any) => o.Id === api.TargetOriginId);
    expect(JSON.stringify(origin.OriginCustomHeaders)).toContain('X-Origin-Verify');
    expect(JSON.stringify(origin.OriginCustomHeaders)).toContain('resolve:secretsmanager:vettid-org-member-api/origin-verify');
  });

  test('API origin requests forward cookies, CSRF header and viewer address only', () => {
    t.hasResourceProperties('AWS::CloudFront::OriginRequestPolicy', {
      OriginRequestPolicyConfig: Match.objectLike({
        CookiesConfig: { CookieBehavior: 'all' },
        HeadersConfig: { HeaderBehavior: 'whitelist', Headers: ['Content-Type', 'X-VettID-CSRF', 'X-VettID-App', 'CloudFront-Viewer-Address'] },
      }),
    });
  });

  describe('assetlinks.json per stage (VAULT-MESSAGING 0.26.0 §11.10.8, "Android package"; D5)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { ANDROID_APP_LINKS, androidAssetLinks } = require('../lib/config');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as typeof import('fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as typeof import('path');

    const PROD_STATEMENT = [{
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'com.vettid.app',
        sha256_cert_fingerprints: ['31:A1:96:13:AA:10:F2:09:E0:89:45:F9:47:F9:4F:7C:E3:E6:E5:AC:34:24:57:FF:99:69:A6:79:86:92:8E:65'],
      },
    }];
    // vettid-vault enclave/releasecfg/staging.json `android_signers`, both, in its order.
    const STAGING_SIGNERS = [
      'bd83a0753faa6af6f8d81b9f76a04ac1a499ea6c7f46c6f1113d4b5787ecb2c4',
      '2fed27b72746797a931fd414ff3dac4cd969fa0c2ff36209ae05365f580014f2',
    ];
    const colons = (hex: string) => hex.toUpperCase().match(/../g)!.join(':');
    const STAGING_STATEMENT = [{
      relation: ['delegate_permission/common.handle_all_urls'],
      target: { namespace: 'android_app', package_name: 'com.vettid.app.staging', sha256_cert_fingerprints: STAGING_SIGNERS.map(colons) },
    }];

    /** The document the stage's account site deploys at /.well-known/assetlinks.json, as synthesized. */
    function served(stage: string): { host: string; bodies: string[] } {
      const app = new cdk.App({ context: { ...(stage === 'prod' ? {} : { stage }), 'aws:cdk:bundling-stacks': [] } });
      const stack = new VettidOrgAccountSiteStack(app, 'AccountSite', { config: loadConfig(app.node), env });
      const dist = Object.values<any>(Template.fromStack(stack).findResources('AWS::CloudFront::Distribution'))[0].Properties.DistributionConfig;
      const out = app.synth().directory;
      const bodies = fs.readdirSync(out)
        .map((d: string) => path.join(out, d, '.well-known', 'assetlinks.json'))
        .filter((f: string) => fs.existsSync(f))
        .map((f: string) => fs.readFileSync(f, 'utf8'));
      return { host: dist.Aliases[0], bodies };
    }

    test('production: com.vettid.app with the production signing certificate, as before', () => {
      expect(androidAssetLinks('prod')).toEqual(PROD_STATEMENT);
      const s = served('prod');
      expect(s.host).toBe('account.vettid.org');
      expect(s.bodies).toEqual([JSON.stringify(PROD_STATEMENT)]);
    });

    test('staging: com.vettid.app.staging with both staging signers, on the host the staging build claims', () => {
      expect(androidAssetLinks('staging')).toEqual(STAGING_STATEMENT);
      const s = served('staging');
      // vettid-android app/src/staging/AndroidManifest.xml: the one App Link host the staging build adds.
      expect(s.host).toBe('account.staging.vettid.org');
      expect(s.bodies).toEqual([JSON.stringify(STAGING_STATEMENT)]);
    });

    test('one statement per stage: neither site names the other channel\'s package or signers', () => {
      const prod = JSON.stringify(androidAssetLinks('prod'));
      const staging = JSON.stringify(androidAssetLinks('staging'));
      expect(androidAssetLinks('prod')).toHaveLength(1);
      expect(androidAssetLinks('staging')).toHaveLength(1);
      expect(prod).not.toContain('com.vettid.app.staging');
      expect(staging).not.toContain('"com.vettid.app"');
      for (const f of ANDROID_APP_LINKS.staging.sha256CertFingerprints) expect(prod).not.toContain(f);
      for (const f of ANDROID_APP_LINKS.prod.sha256CertFingerprints) expect(staging).not.toContain(f);
    });

    test('digests are SHA-256 in uppercase colon-separated hex, each listed once', () => {
      for (const stage of ['prod', 'staging']) {
        const fps = ANDROID_APP_LINKS[stage].sha256CertFingerprints as string[];
        expect(fps.length).toBeGreaterThan(0);
        expect(new Set(fps).size).toBe(fps.length);
        for (const f of fps) expect(f).toMatch(/^[0-9A-F]{2}(:[0-9A-F]{2}){31}$/);
      }
    });

    test('a stage with no app publishes no statement', () => {
      expect(androidAssetLinks('dev')).toBeNull();
      expect(androidAssetLinks('constructor')).toBeNull();
      expect(served('dev').bodies).toEqual([]);
    });

    test('the document is a known path of the edge function', () => {
      const code = JSON.stringify(t.findResources('AWS::CloudFront::Function'));
      expect(code).toContain('/.well-known/assetlinks.json');
    });
  });

  describe('apple-app-site-association per stage (iPhone setup Universal Link)', () => {
    const AASA = '/.well-known/apple-app-site-association';
    const PROD_AASA = '{"applinks":{"details":[{"appIDs":["3X25CJ86MV.com.vettid.app"],"components":[{"/":"/vault/enroll/*"}]}]}}';
    const STAGING_AASA = '{"applinks":{"details":[{"appIDs":["3X25CJ86MV.com.vettid.app.staging"],"components":[{"/":"/vault/enroll/*"}]}]}}';
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as typeof import('fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as typeof import('path');

    function synth(stage: string) {
      const app = new cdk.App({ context: { ...(stage === 'prod' ? {} : { stage }), 'aws:cdk:bundling-stacks': [] } });
      const stack = new VettidOrgAccountSiteStack(app, 'AccountSite', { config: loadConfig(app.node), env });
      const tpl = Template.fromStack(stack);
      const out = app.synth().directory;
      const bodies = fs.readdirSync(out)
        .map((d: string) => path.join(out, d, '.well-known', 'apple-app-site-association'))
        .filter((f: string) => fs.existsSync(f))
        .map((f: string) => fs.readFileSync(f, 'utf8'));
      return { tpl, bodies };
    }

    test.each([['prod', PROD_AASA], ['staging', STAGING_AASA]])('%s: the deployment carries the exact JSON', (stage, json) => {
      expect(synth(stage).bodies).toEqual([json]);
    });

    test('a stage with no app publishes no file', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { appleAppSiteAssociation } = require('../lib/config');
      expect(appleAppSiteAssociation('dev')).toBeNull();
      expect(appleAppSiteAssociation('constructor')).toBeNull();
      expect(synth('dev').bodies).toEqual([]);
    });

    test.each(['prod', 'staging'])('%s: served as application/json, revalidated, in its own deployment', (stage) => {
      const deps = Object.values<any>(synth(stage).tpl.findResources('Custom::CDKBucketDeployment')).map((r) => r.Properties);
      const own = deps.filter((d) => JSON.stringify(d.Include ?? []).includes('apple-app-site-association'));
      expect(own).toHaveLength(1);
      expect(own[0].SystemMetadata['content-type']).toBe('application/json');
      expect(own[0].SystemMetadata['cache-control']).toBe('no-cache, must-revalidate');
      expect(own[0].Include).toEqual(['.well-known/apple-app-site-association']);
      expect(JSON.stringify(own[0].DistributionPaths)).toBe('["/.well-known/apple-app-site-association"]');
      // No other pass touches (or prunes) the file, and none labels it with a type.
      const others = deps.filter((x) => x !== own[0]);
      for (const d of others) expect(JSON.stringify(d.Include ?? [])).not.toContain('apple-app-site-association');
      // The week-long asset pass (which would prune it) excludes it explicitly.
      expect(others.filter((d) => JSON.stringify(d.Exclude ?? []).includes('apple-app-site-association'))).toHaveLength(1);
    });

    test('no CloudFront function rewrites, redirects or 404s the path', () => {
      for (const stage of ['prod', 'staging']) {
        const code = Object.values<any>(synth(stage).tpl.findResources('AWS::CloudFront::Function'))[0].Properties.FunctionCode as string;
        // eslint-disable-next-line no-new-func
        const handler = new Function(`${code}; return handler;`)() as (e: unknown) => any;
        const r = handler({ request: { uri: AASA, headers: {}, querystring: {}, cookies: {} } });
        expect(r.statusCode).toBeUndefined();
        expect(r.uri).toBe(AASA);
        // Not a blanket exception: other extensionless paths still get the clean-URL rewrite.
        expect(handler({ request: { uri: '/.well-known/other', headers: {}, querystring: {}, cookies: {} } }).statusCode).toBe(404);
      }
      const code = Object.values<any>(synth('prod').tpl.findResources('AWS::CloudFront::Function'))[0].Properties.FunctionCode as string;
      // eslint-disable-next-line no-new-func
      const handler = new Function(`${code}; return handler;`)() as (e: unknown) => any;
      const at = (uri: string) => handler({ request: { uri, headers: {}, querystring: {}, cookies: {} } });
      // Exact match only: a trailing slash or an encoded spelling is not the file.
      expect(at(AASA + '/').uri).not.toBe(AASA);
      expect(at(AASA + '/').statusCode).toBe(404);
      expect(at('/.well-known/apple-app-site-associatio%6E').statusCode).toBe(404);
      expect(at('/.well-known/apple%2Dapp-site-association').statusCode).toBe(404);
      const dist = Object.values<any>(synth('prod').tpl.findResources('AWS::CloudFront::Distribution'))[0].Properties.DistributionConfig;
      expect(dist.CustomErrorResponses).toBeUndefined();
      expect(dist.DefaultCacheBehavior.ViewerProtocolPolicy).toBe('redirect-to-https'); // http -> https, then the file itself
    });
  });

  describe('edge function with the real site tree', () => {
    const code = Object.values<any>(t.findResources('AWS::CloudFront::Function'))[0].Properties.FunctionCode as string;
    // eslint-disable-next-line no-new-func
    const handler = new Function(`${code}; return handler;`)() as (e: unknown) => any;
    const req = (uri: string, cookies: Record<string, unknown> = {}) => handler({ request: { uri, headers: {}, querystring: {}, cookies } });
    const signedIn = { vid_s: { value: '1' } };

    test('stays within the CloudFront Functions size limit', () => {
      expect(code.length).toBeLessThan(10 * 1024);
    });

    test('the vault recovery page is behind the /account/ gate', () => {
      expect(req('/account/vault/recovery/').statusCode).toBe(302);
      expect(req('/account/vault/recovery/', signedIn).uri).toBe('/account/vault/recovery/index.html');
    });

    test.each(['/vault/recovery/cancel', '/vault/recovery/cancel/'])('the emailed cancel link %s needs no session', (uri) => {
      const r = req(uri);
      expect(r.statusCode).toBeUndefined();
      expect(r.uri).toBe('/vault/recovery/cancel/index.html');
    });

    test.each(['/request/withdraw', '/request/withdraw/'])('2.6.0: the emailed withdrawal link %s needs no session', (uri) => {
      const r = req(uri);
      expect(r.statusCode).toBeUndefined();
      expect(r.uri).toBe('/request/withdraw/index.html');
      expect(req('/js/request-withdraw.js').statusCode).toBeUndefined();
    });

    test('2.6.0: the withdrawal page acts only on a click, by POST, with the token from the fragment', () => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { readFileSync } = require('node:fs');
      const js = readFileSync('sites/account/js/request-withdraw.js', 'utf8') as string;
      const html = readFileSync('sites/account/request/withdraw/index.html', 'utf8') as string;
      expect(html).toContain('<meta name="referrer" content="no-referrer">');
      expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
      expect(html).not.toMatch(/<form|<script(?![^>]*src="\/js\/)/); // no form to auto-submit, no inline script (CSP)
      // The token leaves the address bar and the history before anything else.
      expect(js).toContain("history.replaceState(null, '', location.pathname + location.search)");
      expect(js).toContain('location.hash');
      expect(js).not.toMatch(/location\.search\b(?!\))|URLSearchParams|localStorage|sessionStorage|document\.cookie/);
      // One call, inside the click handler; nothing is sent on load.
      const calls = [...js.matchAll(/publicPost\(/g)];
      expect(calls).toHaveLength(1);
      expect(js.indexOf("btn.addEventListener('click'")).toBeGreaterThan(0);
      expect(js.indexOf("btn.addEventListener('click'")).toBeLessThan(calls[0].index!);
      expect(js).toContain("publicPost('/api/public/request/withdraw', { token })");
      expect(js).not.toMatch(/\bfetch\(|\.get\(/);
    });

    test('2.1.0: the start-over page is behind the gate; its emailed cancel link needs no session', () => {
      expect(req('/account/vault/deletion/').statusCode).toBe(302);
      expect(req('/account/vault/deletion/', signedIn).uri).toBe('/account/vault/deletion/index.html');
      for (const uri of ['/vault/deletion/cancel', '/vault/deletion/cancel/']) {
        const r = req(uri);
        expect(r.statusCode).toBeUndefined();
        expect(r.uri).toBe('/vault/deletion/cancel/index.html');
      }
      for (const uri of ['/js/deletion.js', '/js/deletion-cancel.js']) expect(req(uri).statusCode).toBeUndefined();
    });

    test.each(['/js/vault.js', '/js/recovery.js', '/js/recovery-code.js', '/js/qr.js', '/js/vendor/qrcode-generator.js', '/js/vendor/qrcode-generator.LICENSE.txt', '/config.json'])('%s is a known file', (uri) => {
      expect(req(uri).statusCode).toBeUndefined();
    });

    test('unknown vault paths get the branded 404', () => {
      expect(req('/vault/').statusCode).toBe(404);
      expect(req('/account/vault/nope/', signedIn).statusCode).toBe(404);
    });
  });

  test('config.json: stage, public site, no Android link until one is configured', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { accountSiteConfig } = require('../lib/stacks/account-site-stack');
    expect(accountSiteConfig(config)).toEqual({ stage: 'prod', release_log_url: 'https://vettid.org/security/releases/', android_app_url: null });
    expect(accountSiteConfig(loadConfig(new cdk.App({ context: { stage: 'staging', stagingAndroidAppUrl: 'https://example.org/a' } }).node)))
      .toEqual({ stage: 'staging', release_log_url: 'https://staging.vettid.org/security/releases/', android_app_url: 'https://example.org/a' });
    // MEMBER-API 2.8.0: the time scale only when it is not 1 (never in production).
    expect(accountSiteConfig(loadConfig(new cdk.App({ context: { stage: 'staging', stagingTimeScale: 24, stagingTimeScaleFromRelease: 18 } }).node)))
      .toEqual({ stage: 'staging', release_log_url: 'https://staging.vettid.org/security/releases/', android_app_url: null, time_scale: 24 });
    expect(accountSiteConfig(loadConfig(new cdk.App({ context: { stage: 'staging', stagingTimeScale: 1 } }).node))).not.toHaveProperty('time_scale');
    // Deployed in the revalidating pass: the site, config.json and assetlinks.json.
    const deps = Object.values<any>(t.findResources('Custom::CDKBucketDeployment')).map((r) => r.Properties);
    const html = deps.find((d) => JSON.stringify(d.Include ?? []).includes('*.json'));
    expect(html.SourceObjectKeys).toHaveLength(3);
  });

  test('the Android app link comes from context (https only)', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { loadConfig: load } = require('../lib/config');
    expect(load(new cdk.App({ context: { androidAppUrl: 'https://vettid.org/download/' } }).node).androidAppUrl)
      .toBe('https://vettid.org/download/');
    expect(load(new cdk.App({ context: { stage: 'staging', stagingAndroidAppUrl: 'https://example.org/staging.apk' } }).node).androidAppUrl)
      .toBe('https://example.org/staging.apk');
    expect(load(new cdk.App().node).androidAppUrl).toBeUndefined();
    expect(() => load(new cdk.App({ context: { androidAppUrl: 'http://example.org' } }).node)).toThrow(/https URL/);
  });

  test('CSP: same-origin only', () => {
    const csp = JSON.stringify(t.findResources('AWS::CloudFront::ResponseHeadersPolicy'));
    expect(csp).toContain("connect-src 'self';");
    expect(csp).toContain("script-src 'self'");
  });

  test('distribution sits behind its own CLOUDFRONT web ACL (default allow)', () => {
    t.hasResourceProperties('AWS::WAFv2::WebACL', { Name: 'vettid-org-account', Scope: 'CLOUDFRONT', DefaultAction: { Allow: {} } });
    t.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: Match.objectLike({ WebACLId: { 'Fn::GetAtt': [Match.stringLikeRegexp('^WebAcl'), 'Arn'] } }),
    });
  });

  test('per-IP rate limits: 30/5min on /api/public + /api/auth, 300/5min on all /api; IP reputation counts', () => {
    const acl = Object.values<any>(t.findResources('AWS::WAFv2::WebACL'))[0].Properties;
    const rule = (name: string) => acl.Rules.find((r: any) => r.Name === name);
    const prefixes = (stmt: any): string[] =>
      stmt.OrStatement ? stmt.OrStatement.Statements.flatMap(prefixes) : [stmt.ByteMatchStatement.SearchString];

    const auth = rule('rate-limit-auth');
    expect(auth.Action).toEqual({ Block: { CustomResponse: { ResponseCode: 429 } } });
    expect(auth.Statement.RateBasedStatement).toMatchObject({ Limit: 30, AggregateKeyType: 'IP', EvaluationWindowSec: 300 });
    expect(prefixes(auth.Statement.RateBasedStatement.ScopeDownStatement)).toEqual(['/api/public/', '/api/auth/']);

    const api = rule('rate-limit-api');
    expect(api.Statement.RateBasedStatement).toMatchObject({ Limit: 300, AggregateKeyType: 'IP', EvaluationWindowSec: 300 });
    expect(prefixes(api.Statement.RateBasedStatement.ScopeDownStatement)).toEqual(['/api/']);

    const rep = rule('aws-ip-reputation');
    expect(rep.OverrideAction).toEqual({ Count: {} });
    expect(rep.Statement.ManagedRuleGroupStatement.Name).toBe('AWSManagedRulesAmazonIpReputationList');
  });

  test('WAF logs to CloudWatch (90 days) with cookie/authorization redacted', () => {
    t.hasResource('AWS::Logs::LogGroup', {
      DeletionPolicy: 'Retain',
      Properties: { LogGroupName: 'aws-waf-logs-vettid-org-account', RetentionInDays: 90 },
    });
    t.hasResourceProperties('AWS::WAFv2::LoggingConfiguration', {
      RedactedFields: [{ SingleHeader: { Name: 'cookie' } }, { SingleHeader: { Name: 'authorization' } }],
    });
  });
});
