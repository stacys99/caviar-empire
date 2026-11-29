const collection = 'BQXaR236vBfTmgY3MUQ9eUfMr3g5n74aPdFexiyJntrV';

export async function checkHolder(wallet, env, request) {
  try {
    const url = new URL(env.SOLANA_MAINNET_DAS_URL);
    if (url.protocol !== 'https:') return 'unavailable';
    const response = await request(url.href,{
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 'caviar-holder', method: 'searchAssets',
        params: { ownerAddress: wallet, grouping: ['collection',collection], page: 1, limit: 20 },
      }),
    });
    if (!response.ok) return 'unavailable';
    const payload = await response.json();
    const items = payload.result?.items;
    if (!Array.isArray(items)) return 'unavailable';
    return items.some(asset => asset.interface === 'MplCoreAsset' && asset.burnt === false &&
      asset.ownership?.owner === wallet &&
      asset.grouping?.some(group => group.group_key === 'collection' && group.group_value === collection))
      ? 'holder' : 'no-holding';
  } catch {
    return 'unavailable';
  }
}
