import { restoreProfile, courseGuidance } from './personalize.js?v=course-guidance-1';
import { earnedRewards, rewards } from './estate-rewards.js';

export function setupEstateTools({ verified, getState, saveGoal, openDaily, updateWorld, stopMovement }) {
  const get = id => document.getElementById(id);
  const guidance = get('guidance');
  const rewardDialog = get('rewards');
  const form = get('guidance-form');
  const output = get('guidance-output');
  const status = get('guidance-status');
  const holderButton = get('check-holder');
  const holderStatus = get('holder-status');
  let holder = false;
  let proposed;
  let voiceRequest;
  const listen = get('listen-guidance');
  const audio = get('guidance-audio');

  function clearVoice() {
    voiceRequest?.abort();
    voiceRequest = null;
    audio.pause();
    if (audio.hasAttribute('src')) {
      URL.revokeObjectURL(audio.src);
      audio.removeAttribute('src');
      audio.load();
    }
    audio.hidden = true;
    listen.disabled = false;
  }

  guidance.addEventListener('close',clearVoice);

  async function post(path, body) {
    const response = await fetch('/api/' + path,{
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    return response.json();
  }
  get('guidance-mode').textContent = 'Course guidance uses your focus, goal, and available time. It runs in your browser.';
  const aiButton = get('request-ai-guidance');
  aiButton.hidden = !verified;
  aiButton.disabled = !verified;
  if (openDaily) get('use-guidance').textContent = 'Use goal in today’s tasks';
  get('open-guidance').addEventListener('click',() => {
    stopMovement();
    const profile = getState().profile;
    if (profile && !proposed && !form.querySelector('button').disabled) {
      for (const [key,value] of Object.entries(profile)) form.elements[key].value = value;
    }
    guidance.showModal();
  });
  form.addEventListener('submit',async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const profile = restoreProfile({ ...values, minutes: Number(values.minutes) });
    if (!profile) return;
    const ai = verified && event.submitter?.id === 'request-ai-guidance';
    const buttons = form.querySelectorAll('button');
    buttons.forEach(button => { button.disabled = true; });
    clearVoice();
    output.hidden = true;
    proposed = null;
    status.textContent = 'Preparing guidance…';
    try {
      const suggestion = ai ? await post('guidance',{ profile, question: values.question }) : courseGuidance(profile,values.question);
      if (suggestion.status === 'limited') {
        status.textContent = 'Please wait a minute before asking again.';
        return;
      }
      if (!['course','generated'].includes(suggestion.status)) throw new Error();
      proposed = { profile: restoreProfile({ ...profile, goal: suggestion.goal }), action: suggestion.action, mentor: suggestion.mentor, voice: suggestion.voice };
      listen.hidden = !proposed.voice;
      get('guidance-goal').textContent = 'Goal · ' + suggestion.goal;
      get('guidance-action').textContent = 'First action · ' + suggestion.action;
      get('guidance-mentor').textContent = 'Mentor · ' + suggestion.mentor;
      get('use-guidance').disabled = !proposed.profile;
      output.hidden = false;
      status.textContent = ai ? 'AI-generated guidance' : 'Course-based guidance';
    } catch {
      status.textContent = 'Guidance is unavailable. Try again later.';
    } finally {
      buttons.forEach(button => { button.disabled = button === aiButton && !verified; });
    }
  });
  listen.addEventListener('click',async () => {
    if (!proposed?.voice) return;
    const request = new AbortController();
    voiceRequest = request;
    listen.disabled = true;
    status.textContent = 'Generating mentor audio…';
    try {
      const response = await fetch('/api/guidance/voice',{
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.any([request.signal,AbortSignal.timeout(20000)]),
        body: JSON.stringify({ ...proposed.voice, text: proposed.mentor }),
      });
      if (!response.ok || response.headers.get('Content-Type') !== 'audio/mpeg') throw new Error();
      const clip = await response.blob();
      if (request.signal.aborted) return;
      if (!clip.size) throw new Error();
      audio.src = URL.createObjectURL(clip);
      audio.hidden = false;
      status.textContent = 'Mentor audio ready.';
      await audio.play().catch(() => {});
    } catch {
      if (!request.signal.aborted) status.textContent = 'Voice is unavailable. You can still read the mentor’s reply.';
    } finally {
      if (voiceRequest === request) {
        voiceRequest = null;
        listen.disabled = !audio.hidden;
      }
    }
  });

  get('use-guidance').addEventListener('click',() => {
    if (!proposed?.profile) return;
    saveGoal(proposed.profile,proposed.action);
    guidance.close();
    openDaily?.();
  });

  get('open-rewards').addEventListener('click',() => {
    stopMovement();
    const earned = earnedRewards(getState());
    get('reward-list').replaceChildren(...Object.entries(rewards).map(([key,label]) => {
      const item = document.createElement('li');
      item.textContent = key[0].toUpperCase() + key.slice(1) + ' · ' + label + ' · ' + (earned.has(key) ? 'Unlocked' : 'Locked');
      return item;
    }));
    rewardDialog.showModal();
  });
  if (verified) holderButton.textContent = 'Verify 888 VAULT ownership';
  holderButton.addEventListener('click',async () => {
    if (!verified) {
      holder = !holder;
      holderStatus.textContent = holder ? 'Demo holder · Gold Pearl beacon displayed.' : 'Demo holder preview closed.';
      updateWorld();
      return;
    }
    holder = false;
    updateWorld();
    const wallet = window.phantom?.solana;
    if (!wallet?.isPhantom) {
      holderStatus.textContent = 'Open this game with the Phantom wallet installed.';
      return;
    }
    holderButton.disabled = true;
    holderStatus.textContent = 'Waiting for Phantom to connect…';
    try {
      const { publicKey } = await wallet.connect();
      const address = publicKey.toString();
      holderStatus.textContent = 'Preparing your wallet verification message…';
      const challenge = await post('holder/challenge',{ address });
      if (challenge.status !== 'challenge' || challenge.student !== address) throw new Error();
      holderStatus.textContent = 'Waiting for you to sign the message in Phantom…';
      const signed = await wallet.signMessage(new TextEncoder().encode(challenge.message),'utf8');
      const signature = btoa(String.fromCharCode(...signed.signature)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
      holderStatus.textContent = 'Checking Mainnet ownership…';
      const result = await post('holder/prove',{ address,signature });
      holder = result.status === 'holder';
      holderStatus.textContent = holder ? 'Verified 888 VAULT holder · Gold Pearl beacon displayed.'
        : result.status === 'no-holding' ? 'No eligible 888 VAULT asset found in this wallet.' : 'Holder verification could not complete.';
      updateWorld();
    } catch {
      holderStatus.textContent = 'Holder verification could not complete.';
    } finally {
      holderButton.disabled = false;
    }
  });
  return { hasHolderPerk: () => holder };
}
