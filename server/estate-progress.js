import { assignedTrack, countedDays, daysNeeded, logTask, restoreDaily } from '../src/daily.js';
import { stages } from '../src/progress.js';

function dayInZone(zone, now) {
  if (typeof zone !== 'string' || zone.length > 80) throw new RangeError('Invalid timezone');
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const get = type => parts.find(part => part.type === type).value;
  return get('year') + '-' + get('month') + '-' + get('day');
}

export async function estateProgress(customer, input, env, request, now = new Date()) {
  const { action } = input ?? {};
  if (!['load','log','build'].includes(action)) return { status: 'invalid', http: 400 };
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const table = new URL('/rest/v1/caviar_estate_progress',env.SUPABASE_URL);
    if (!key || table.protocol !== 'https:') return { status: 'unavailable', http: 503 };
    const query = new URL(table);
    query.search = new URLSearchParams({
      shopify_customer_id: 'eq.' + customer.customerId,
      select: 'timezone,revision,stage,daily',
    });
    const call = async (url, method, body, prefer) => {
      const response = await request(url.href,{
        method, redirect: 'manual', signal: AbortSignal.timeout(8000),
        headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) throw new Error('Estate storage unavailable');
      return method === 'POST' ? null : await response.json();
    };
    let [row] = await call(query,'GET');
    if (!row && action === 'load') {
      try { dayInZone(input.timezone,now); } catch { return { status: 'invalid', http: 400 }; }
      await call(table,'POST',{ shopify_customer_id: customer.customerId, timezone: input.timezone },'resolution=ignore-duplicates,return=minimal');
      [row] = await call(query,'GET');
    }
    if (!row) return { status: 'reload', http: 409 };
    const day = dayInZone(row.timezone,now);
    const daily = restoreDaily(row.daily);
    const snapshot = { stage: row.stage, daily, day, revision: row.revision, timezone: row.timezone };
    if (action === 'load') return { status: 'saved', ...snapshot, http: 200 };
    if (input.revision !== row.revision || input.day !== day) return { status: 'reload', ...snapshot, http: 409 };

    let update;
    if (action === 'log') {
      const entry = daily.days[day];
      const track = assignedTrack(customer.programId,day,entry?.track ?? input.focus);
      const nextDaily = logTask(daily,row.stage,day,input.task,input.note,track);
      if (nextDaily === daily) return { status: 'invalid-task', http: 422 };
      update = { daily: nextDaily };
    } else {
      if (row.stage >= stages.length - 1 || countedDays(daily,row.stage,day) < daysNeeded(row.stage)) {
        return { status: 'build-locked', http: 422 };
      }
      update = { stage: row.stage + 1 };
    }
    query.searchParams.set('revision','eq.' + row.revision);
    const [saved] = await call(query,'PATCH',{ ...update, revision: row.revision + 1 },'return=representation');
    if (!saved) return { status: 'reload', http: 409 };
    return { status: 'saved', ...snapshot, ...update, revision: saved.revision, http: 200 };
  } catch {
    return { status: 'unavailable', http: 503 };
  }
}
