import { publicDevnetRpc, verifyCertificate } from './solana-certificate.js';

const sample = 'AfhiiKv67itcdtCbzoBpMLfBxmYeXPsyigf7b8W748Rq';
const errors = {
  'invalid-address': 'Enter a valid Solana certificate address.',
  'not-found': 'No account exists at that address on Solana Devnet.',
  'wrong-account': 'This account is not a ROE educational certificate.',
  'challenge-expired': 'The wallet verification expired. Try again.',
  'wallet-mismatch': 'The signature does not match the certificate’s student wallet.',
  'signed-out': 'Sign in to the game again to verify your wallet.',
  unavailable: 'Solana verification is temporarily unavailable. Try again.',
};

export function setupCertificate(graduate, enabled, stopMovement) {
  const get = id => document.getElementById(id);
  const dialog = get('certificate');
  const form = get('certificate-form');
  const address = form.elements.address;
  const status = get('certificate-status');
  const proof = get('certificate-prove');
  const explorer = get('certificate-explorer');
  const details = get('certificate-data');
  const open = get('open-certificate');
  let current;
  open.hidden = !enabled;
  open.addEventListener('click',() => { stopMovement(); dialog.showModal(); });

  async function lookup(value) {
    current = null;
    details.hidden = proof.hidden = explorer.hidden = true;
    status.textContent = 'Checking Solana Devnet…';
    try {
      const resultFromServer = await fetch('/api/certificate?' + new URLSearchParams({ address:value }))
        .then(response => response.json()).catch(() => ({ status:'unavailable' }));
      const browserLookup = resultFromServer.status === 'unavailable';
      const result = browserLookup ? await verifyCertificate(value,undefined,[publicDevnetRpc]) : resultFromServer;
      if (address.value.trim() !== value) return;
      if (!['active','revoked'].includes(result.status)) {
        status.textContent = errors[result.status] ?? errors.unavailable;
        return;
      }
      current = result;
      status.textContent = result.status === 'revoked'
        ? 'Revoked certificate · Solana Devnet'
        : 'Active ROE certificate · Solana Devnet. Wallet ownership has not been verified.';
      if (browserLookup) status.textContent += ' Public lookup from this browser.';
      details.hidden = explorer.hidden = false;
      get('certificate-student').textContent = result.student;
      get('certificate-product').textContent = result.product;
      get('certificate-issued').textContent = new Date(result.issuedAt).toLocaleString();
      explorer.href = 'https://explorer.solana.com/address/' + result.address + '?cluster=devnet';
      proof.hidden = !graduate || result.status !== 'active' || value === sample;
    } catch {
      status.textContent = errors.unavailable;
    }
  }
  form.addEventListener('submit',event => { event.preventDefault(); lookup(address.value.trim()); });
  address.addEventListener('input',() => { current = null; proof.hidden = details.hidden = explorer.hidden = true; status.textContent = ''; });
  get('certificate-sample').addEventListener('click',() => { address.value = sample; lookup(sample); });

  proof.addEventListener('click',async () => {
    const provider = window.phantom?.solana;
    if (!provider?.isPhantom) {
      status.textContent = 'Open this page in a browser with the Phantom Solana wallet to verify ownership.';
      return;
    }
    const selected = current;
    if (!selected) return;
    proof.disabled = true;
    async function post(path,body) {
      const response = await fetch('/api/certificate/' + path,{
        method:'POST',headers:{ 'Content-Type':'application/json' },body:JSON.stringify(body),
      });
      return response.json();
    }
    try {
      const challenge = await post('challenge',{ address:selected.address });
      if (current !== selected) return;
      if (challenge.status === 'unavailable') {
        status.textContent = 'The game server couldn’t reach Solana Devnet. Your certificate lookup is available. Try Verify my wallet again shortly.';
        return;
      }
      if (challenge.status !== 'challenge' || challenge.student !== selected.student) {
        status.textContent = errors[challenge.status] ?? errors.unavailable;
        return;
      }
      const connection = await provider.connect();
      if (current !== selected) return;
      if (connection.publicKey.toString() !== selected.student) {
        status.textContent = 'Connect the wallet listed as the student on this certificate.';
        return;
      }
      const signed = await provider.signMessage(new TextEncoder().encode(challenge.message),'utf8');
      const signature = btoa(String.fromCharCode(...signed.signature))
        .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
      const result = await post('prove',{ address:selected.address,signature });
      if (current !== selected) return;
      status.textContent = result.status === 'wallet-verified'
        ? 'Verified active ROE certificate · Student wallet confirmed on Solana Devnet.'
        : errors[result.status] ?? errors.unavailable;
    } catch {
      if (current === selected) status.textContent = 'Wallet verification did not complete.';
    } finally {
      proof.disabled = false;
    }
  });

  return dialog;
}
