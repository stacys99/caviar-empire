import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyShopifyCompletion } from '../server/shopify-completion.js';

const customerId = 'gid://shopify/Customer/1';

function shopify(value) {
  return async (url, options) => {
    assert.equal(new URL(url).host,'account.theroevault.com');
    assert.equal(options.headers.Authorization,'test-access-token');
    return Response.json({
      data: { customer: { id: customerId, metafield: value === null ? null : { value } } },
    });
  };
}

test('a verified Shopify customer can unlock only the expected completed program', async () => {
  const matching = JSON.stringify({ program_id: 'cm-intro-v1', status: 'completed' });
  assert.deepEqual(await verifyShopifyCompletion('test-access-token',shopify(matching)),
    { status: 'completed', customerId, programId: 'cm-intro-v1' });
  for (const value of [null,'broken',JSON.stringify({ program_id: 'other', status: 'completed' })]) {
    assert.equal((await verifyShopifyCompletion('test-access-token',shopify(value))).status,'locked');
  }
});

test('missing or expired identity and Shopify failures never grant access', async () => {
  assert.deepEqual(await verifyShopifyCompletion(''),{ status: 'signed-out' });
  assert.deepEqual(await verifyShopifyCompletion('expired',async () => new Response(null,{ status: 401 })),
    { status: 'signed-out' });
  assert.deepEqual(await verifyShopifyCompletion('token',async () => Response.json({ errors: [{ message: 'denied' }] })),
    { status: 'unavailable' });
});
