import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveSteam } from '../steam-resolver.mjs';

test('resolves a public Steam XML profile', async () => {
  const result = await resolveSteam('boriska24', null, async url => {
    assert.equal(url, 'https://steamcommunity.com/id/boriska24/?xml=1');
    return { ok: true, text: async () => '<steamID64>76561198148762286</steamID64>' };
  });
  assert.deepEqual(result, { status: 200, steamId: '76561198148762286' });
});
test('rejects invalid names and handles unavailable profiles', async () => {
  assert.equal((await resolveSteam('../bad')).status, 400);
  assert.equal((await resolveSteam('missing', null, async () => ({ ok: false, status: 404 }))).status, 404);
  assert.equal((await resolveSteam('test', null, async () => { throw Error(); })).status, 502);
});
test('supports the Steam Web API response', async () => {
  const result = await resolveSteam('test', 'example-key', async url => {
    assert.equal(url.searchParams.get('vanityurl'), 'test');
    return { ok: true, json: async () => ({ response: { success: 1, steamid: '76561198148762286' } }) };
  });
  assert.equal(result.steamId, '76561198148762286');
});
