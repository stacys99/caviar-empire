export const roeProgram = 'AgLgRNkHxgryW1c254Fm1X7Jo9FnuL9C3KeDCCZbihdb';
export const publicDevnetRpc = 'https://api.devnet.solana.com';
const devnetProviders = [
  publicDevnetRpc,
  'https://explorer-api.devnet.solana.com',
  'https://solana-devnet.api.onfinality.io/public',
];
const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const discriminator = 'cae5dedc74144a43';

export function decodeAddress(text) {
  if (typeof text !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(text)) return null;
  let value = 0n;
  for (const char of text) value = value * 58n + BigInt(alphabet.indexOf(char));
  const bytes = [];
  for (; value; value >>= 8n) bytes.unshift(Number(value & 255n));
  for (const char of text) {
    if (char !== '1') break;
    bytes.unshift(0);
  }
  return bytes.length === 32 ? new Uint8Array(bytes) : null;
}

function encodeAddress(bytes) {
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) + BigInt(byte);
  let address = '';
  for (; value; value /= 58n) address = alphabet[Number(value % 58n)] + address;
  for (const byte of bytes) {
    if (byte !== 0) break;
    address = '1' + address;
  }
  return address;
}

export async function verifyCertificate(address, request = (url, options) => fetch(url,options), providers = devnetProviders) {
  if (!decodeAddress(address)) return { status: 'invalid-address' };
  for (const rpc of providers) {
    const result = await readCertificate(rpc,address,request);
    if (result.status !== 'unavailable') return result;
  }
  return { status: 'unavailable' };
}

async function readCertificate(rpc,address,request) {
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(),3500);
  try {
    const response = await request(rpc,{
      method: 'POST', redirect: 'manual', signal: deadline.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAccountInfo', params: [address,{ encoding: 'base64', commitment: 'finalized' }] }),
    });
    if (!response.ok) return { status: 'unavailable', reason: response.status };
    const payload = await response.json();
    if (payload.error || !payload.result || !Object.hasOwn(payload.result,'value')) return { status: 'unavailable', reason: payload.error?.code ?? 'response' };
    const account = payload.result.value;
    if (!account) return { status: 'not-found' };
    if (account.owner !== roeProgram || account.executable !== false || account.data?.[1] !== 'base64') return { status: 'wrong-account' };
    const bytes = Uint8Array.from(atob(account.data[0]),char => char.charCodeAt(0));
    const type = Array.from(bytes.slice(0,8),byte => byte.toString(16).padStart(2,'0')).join('');
    if (bytes.length !== 113 || type !== discriminator || bytes[112] > 1) return { status: 'wrong-account' };
    const seconds = Number(new DataView(bytes.buffer).getBigInt64(104,true));
    if (seconds <= 0 || seconds > 8640000000000) return { status: 'wrong-account' };
    return {
      status: bytes[112] ? 'revoked' : 'active',
      address,
      student: encodeAddress(bytes.slice(8,40)),
      product: encodeAddress(bytes.slice(40,72)),
      expert: encodeAddress(bytes.slice(72,104)),
      issuedAt: new Date(seconds * 1000).toISOString(),
    };
  } catch (error) {
    return { status: 'unavailable', reason: deadline.signal.aborted ? 'timeout' : error?.name ?? 'error' };
  } finally {
    clearTimeout(timer);
  }
}
