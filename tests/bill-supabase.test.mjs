import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { checkSetup, tidyURL } = await import('../src/admin/bill-supabase.js');
const url = 'https://abcd1234.supabase.co', jwt = role => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.y`;

test('only the publishable key is accepted', () => {
  assert.equal(checkSetup(url, 'sb_publishable_abc'), ''); assert.equal(checkSetup(url, jwt('anon')), '');
  assert.match(checkSetup(url, 'sb_secret_abc'), /secret/); assert.match(checkSetup(url, jwt('service_role')), /secret/);
  assert.match(checkSetup(url, 'hello'), /publishable/); assert.match(checkSetup('http://evil.example', 'sb_publishable_abc'), /project URL/);
});
test('project URL copied with a path is tidied', () => assert.equal(tidyURL(' https://abcd1234.supabase.co/rest/v1/ '), url));
