import { verifyShopifyCompletion } from './shopify-completion.js';

const courseSlug = 'caviar-mindset-introduction';

export async function verifyCompletion(token, request, env) {
  const result = await verifyShopifyCompletion(token,request);
  if (result.status === 'unavailable') return { ...result, check: 'shopify' };
  if (result.status !== 'completed') return result;
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return { status: 'unavailable', check: 'supabase-config' };
  try {
    const url = new URL('/rest/v1/program_completions', env.SUPABASE_URL);
    const key = env.SUPABASE_SERVICE_ROLE_KEY;
    if (url.protocol !== 'https:' || !key) return { status: 'unavailable' };
    url.search = new URLSearchParams({
      select: 'player_id,players!program_completions_player_id_fkey!inner(id),programs!program_completions_program_id_fkey!inner(id)',
      'players.shopify_customer_id': 'eq.' + result.customerId,
      'programs.slug': 'eq.' + courseSlug,
      'players.is_demo': 'eq.false',
      is_demo: 'eq.false',
      limit: '1',
    });
    const response = await request(url.href, {
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: { apikey: key, Authorization: 'Bearer ' + key },
    });
    if (!response.ok) return { status: 'unavailable', check: 'supabase-http-' + response.status };
    const rows = await response.json();
    if (!Array.isArray(rows)) return { status: 'unavailable' };
    if (rows.length) return result;

    // New Shopify graduates can be recorded without a separate Supabase Auth login.
    const syncUrl = new URL('/rest/v1/shopify_game_completions',url);
    syncUrl.search = new URLSearchParams({ on_conflict: 'shopify_customer_id,program_id' });
    const synced = await request(syncUrl.href,{
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: {
        apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates,return=minimal',
      },
      body: JSON.stringify({ shopify_customer_id: result.customerId, program_id: result.programId }),
    });
    return synced.ok ? result : { status: 'unavailable', check: 'supabase-sync-http-' + synced.status };
  } catch {
    return { status: 'unavailable', check: 'supabase-connection' };
  }
}
