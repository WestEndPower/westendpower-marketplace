import assert from 'node:assert/strict';
import {test} from 'node:test';
import worker from '../services/tractor-specs/worker.mjs';

const env = {OPENAI_API_KEY: 'test-only', LOOKUP_LIMIT: {limit: async () => ({success: true})}};
const request = (body, origin = 'https://westendpower.github.io') => new Request('https://worker.example/tractor-specs', {
  method: 'POST', headers: {Origin: origin, 'CF-Connecting-IP': '192.0.2.6', 'Content-Type': 'application/json'},
  body: JSON.stringify(body)
});
const source = {type: 'url', url: 'https://www.yanmartractor.com/sa223.pdf'};
function searched(specs, sources = [source]) {
  return Response.json({output: [
    {type: 'web_search_call', action: {sources}},
    {type: 'message', content: [{type: 'output_text', text: JSON.stringify(specs), annotations: []}]}
  ]});
}
test('AI lookup restricts the first search to manufacturer sources and returns only documented values', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const input = JSON.parse(options.body);
    assert.equal(input.model, 'gpt-6.1-terra');
    assert.deepEqual(input.tools[0].filters.allowed_domains, ['yanmartractor.com', 'yanmar.com']);
    return searched({modelMatched: true, engineHp: 21.5, lift: null, hitch: 'Limited Category 1', sourceUrls: [source.url]});
  });
  const result = await worker.fetch(request({brand: 'Yanmar', model: 'SA223'}), env);
  assert.equal(fetch.mock.callCount(), 1);
  const data = await result.json();
  assert.equal(data.manufacturerVerified, true);
  assert.deepEqual(data.specs, {engineHp: 21.5, hitch: 'Limited Category 1'});
  assert.equal(data.sources[0].url, source.url);
});

test('no manufacturer result can fall back to sourced specs with verification required', async t => {
  let calls = 0;
  const reported = {type: 'url', url: 'https://dealer.example/sa223'};
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    calls++;
    const input = JSON.parse(options.body);
    if (calls === 1) return searched({modelMatched: false, sourceUrls: []});
    assert.equal(input.tools[0].filters, undefined);
    return searched({modelMatched: true, ptoHp: 15.6, sourceUrls: [reported.url, 'https://unverified.example/']}, [reported]);
  });
  const data = await (await worker.fetch(request({brand: 'Yanmar', model: 'SA223'}), env)).json();
  assert.equal(data.manufacturerVerified, false);
  assert.deepEqual(data.specs, {ptoHp: 15.6});
  assert.deepEqual(data.sources.map(row => row.url), [reported.url]);
});

test('an invalid request or missing credentials cannot call the lookup model', async t => {
  const fetch = t.mock.method(globalThis, 'fetch');
  assert.equal((await worker.fetch(request({brand: 'Yanmar', model: ''}), env)).status, 400);
  assert.equal((await worker.fetch(request({brand: 'Yanmar', model: 'SA223'}, 'https://other.example'), env)).status, 403);
  assert.equal((await worker.fetch(request({brand: 'Yanmar', model: 'SA223'}), {})).status, 503);
  assert.equal(fetch.mock.callCount(), 0);
});
