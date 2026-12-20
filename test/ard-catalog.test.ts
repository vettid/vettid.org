import * as fs from 'fs';
import * as path from 'path';
import * as cdk from 'aws-cdk-lib/core';
import { Template } from 'aws-cdk-lib/assertions';
import { VettidOrgStack } from '../lib/stacks/web-stack';

// The Agentic Resource Discovery catalog (ARD 1.0, card GC #31482). It is an
// authoritative claim about the domain, so it lists only what llms.txt lists.
const WK = path.join(__dirname, '..', 'website', '.well-known');
const catalogSrc = fs.readFileSync(path.join(WK, 'ai-catalog.json'), 'utf8');
const catalog = JSON.parse(catalogSrc);
const llms = fs.readFileSync(path.join(__dirname, '..', 'website', 'llms.txt'), 'utf8');

describe('ARD catalog (/.well-known/ai-catalog.json, ard.json)', () => {
  test('ard.json is the same document as ai-catalog.json', () => {
    expect(fs.readFileSync(path.join(WK, 'ard.json'), 'utf8')).toBe(catalogSrc);
  });

  test('the file is in canonical layout, so no member name is duplicated (JCS input, §5.1)', () => {
    expect(JSON.stringify(catalog, null, 2) + '\n').toBe(catalogSrc);
  });

  test('manifest shape: specVersion 1.0, host with displayName, entries', () => {
    expect(catalog.specVersion).toBe('1.0');
    expect(typeof catalog.host.displayName).toBe('string');
    expect(Array.isArray(catalog.entries)).toBe(true);
    expect(catalog.entries.length).toBeGreaterThan(0);
  });

  test('each entry: urn:air:vettid.org identifier, type, url and no data, displayName, 2-5 queries', () => {
    const ids = new Set<string>();
    for (const e of catalog.entries) {
      expect(e.identifier).toMatch(/^urn:air:vettid\.org:[a-z0-9][a-z0-9/._-]*$/);
      expect(ids.has(e.identifier)).toBe(false);
      ids.add(e.identifier);
      expect(e.version).toBeUndefined();
      expect(e.type).toMatch(/^[a-z]+\/[a-z0-9.+-]+$/);
      expect(typeof e.url).toBe('string');
      expect(e.data).toBeUndefined();
      expect(typeof e.displayName).toBe('string');
      expect(typeof e.description).toBe('string');
      expect(e.representativeQueries.length).toBeGreaterThanOrEqual(2);
      expect(e.representativeQueries.length).toBeLessThanOrEqual(5);
    }
  });

  test('every URL in the catalog is llms.txt itself or one llms.txt lists', () => {
    const urls = [catalog.host.documentationUrl, ...catalog.entries.map((e: { url: string }) => e.url)];
    for (const u of urls) {
      if (u === 'https://vettid.org/llms.txt') continue;
      expect(llms).toContain(`](${u})`);
    }
  });

  test('no agent or MCP cards: nothing callable is published yet', () => {
    for (const e of catalog.entries) {
      expect(e.type).not.toMatch(/agent-card|mcp-server-card|ai-registry/);
    }
    expect(fs.existsSync(path.join(WK, 'agent-card.json'))).toBe(false);
    expect(fs.existsSync(path.join(WK, 'mcp'))).toBe(false);
  });

  test('LEASH wording follows the site: no "submitted"', () => {
    expect(catalogSrc).not.toMatch(/\bsubmitted\b/i);
  });

  test('both names deploy as application/ai-catalog+json, after the revalidating pass', () => {
    const app = new cdk.App();
    const stack = new VettidOrgStack(app, 'TestArd', {
      domainName: 'test.example.com',
      enableCustomDomain: false,
      env: { account: '123456789012', region: 'us-east-1' },
    });
    const t = Template.fromStack(stack);
    const deps = Object.entries<any>(t.findResources('Custom::CDKBucketDeployment'));
    const ard = deps.find(([, r]) => r.Properties.SystemMetadata?.['content-type'] === 'application/ai-catalog+json');
    expect(ard).toBeDefined();
    const [, res] = ard!;
    expect(res.Properties.Include).toEqual(['.well-known/ai-catalog.json', '.well-known/ard.json']);
    expect(res.Properties.Exclude).toEqual(['*']);
    expect(res.Properties.Prune).toBe(false);
    expect(res.Properties.SystemMetadata['cache-control']).toBe('no-cache, must-revalidate');
    expect(res.DependsOn).toEqual(expect.arrayContaining([expect.stringMatching(/^DeployWebsiteHtmlCustomResource/)]));
  });
});
