import { programId } from '../src/daily.js';

const endpoint = 'https://account.theroevault.com/customer/api/2026-10/graphql';
const query = `query GameCourseCompletion {
  customer {
    id
    metafield(namespace: "caviar_mindset", key: "cm_intro_v1") { value }
  }
}`;

export async function verifyShopifyCompletion(accessToken, request = fetch) {
  if (typeof accessToken !== 'string' || !accessToken.trim()) return { status: 'signed-out' };

  let response, payload;
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(),8000);
  try {
    response = await request(endpoint, {
      method: 'POST',
      redirect: 'manual',
      headers: { Authorization: accessToken, 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'Caviar-Empire-Test/1.0' },
      body: JSON.stringify({ query }),
      signal: deadline.signal,
    });
    if (response.status === 401 || response.status === 403) return { status: 'signed-out' };
    if (!response.ok) return { status: 'unavailable' };
    payload = await response.json();
  } catch {
    return { status: 'unavailable' };
  } finally {
    clearTimeout(timer);
  }
  if (payload?.errors?.length) return { status: 'unavailable' };
  const customer = payload?.data?.customer;
  if (!/^gid:\/\/shopify\/Customer\/\d+$/.test(customer?.id)) return { status: 'unavailable' };

  let completion;
  try { completion = JSON.parse(customer.metafield?.value); } catch {}
  const completed = completion?.program_id === programId && completion?.status === 'completed';
  return { status: completed ? 'completed' : 'locked', customerId: customer.id, programId };
}
