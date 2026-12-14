type Job = { id: string; lease: string; notice_id: string; token: string; category: string; ticket: string | null };
type ExpoResult = { status: string; id?: string; details?: { error?: string } };
type Result = 'ticket' | 'delivered' | 'invalid_device' | 'retry' | 'resend' | 'failed';

const projectUrl = Deno.env.get('SUPABASE_URL');
const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const workerSecret = Deno.env.get('PUSH_WORKER_SECRET');
const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
const expoUrl = 'https://exp.host/--/api/v2/push';

const messages: Record<string, { title: string; body: string }> = {
  teams: { title: 'Team update', body: 'Open CLUTCH to see your team activity.' },
  messages: { title: 'New message', body: 'Open CLUTCH to read your message.' },
  tournaments: { title: 'Tournament update', body: 'Open CLUTCH to see what changed.' },
  coaching: { title: 'Coaching update', body: 'Open CLUTCH to see your coaching activity.' },
};

async function rpc<T>(name: string, body: object): Promise<T> {
  const response = await fetch(`${projectUrl}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: serviceRole!, Authorization: `Bearer ${serviceRole}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Database operation failed (${response.status}).`);
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

async function finish(job: Job, result: Result, ticket?: string) {
  await rpc('finish_clutch_push', { p_id: job.id, p_lease: job.lease, p_result: result, p_ticket: ticket });
}

async function expo<T>(path: string, request: object): Promise<{ data?: T; retry: boolean }> {
  try {
    const response = await fetch(`${expoUrl}/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(expoAccessToken ? { Authorization: `Bearer ${expoAccessToken}` } : {}),
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      console.error('Expo push HTTP error', { path, status: response.status });
      // Authentication/credentials configuration may be repaired while the queue is still live.
      return { retry: response.status !== 400 && response.status !== 413 };
    }
    return { data: (await response.json()).data, retry: true };
  } catch {
    console.error('Expo push request failed', { path });
    return { retry: true };
  }
}

function classify(response: ExpoResult | undefined, receipt: boolean): Result {
  if (!response) return 'retry';
  if (response.status === 'ok') return receipt ? 'delivered' : response.id ? 'ticket' : 'retry';
  const error = response.details?.error;
  if (error === 'DeviceNotRegistered') return 'invalid_device';
  if (error === 'MessageRateExceeded') return receipt ? 'resend' : 'retry';
  if (error === 'InvalidCredentials' || error === 'MismatchSenderId') {
    console.error('Expo push credential error', { error });
    return receipt ? 'resend' : 'retry';
  }
  console.error('Expo push delivery error', { error: error ?? 'unknown' });
  return 'failed';
}

async function runBatch(receipts: boolean) {
  const jobs = await rpc<Job[]>('claim_clutch_push', { p_receipts: receipts, p_limit: 100 });
  if (!jobs.length) return 0;

  const response = receipts
    ? await expo<Record<string, ExpoResult>>('getReceipts', { ids: jobs.map(({ ticket }) => ticket) })
    : await expo<ExpoResult[]>('send', jobs.map((job) => ({
      to: job.token,
      ...messages[job.category],
      sound: 'default',
      channelId: 'clutch-updates',
      ttl: 86400,
      data: { noticeId: job.notice_id },
    })));

  // Bound concurrent writes to the database while handling each ticket separately.
  for (let start = 0; start < jobs.length; start += 10) {
    await Promise.all(jobs.slice(start, start + 10).map((job, offset) => {
      const result = Array.isArray(response.data) ? response.data[start + offset] : response.data?.[job.ticket ?? ''];
      return finish(job, response.retry ? classify(result, receipts) : 'failed', result?.id);
    }));
  }
  return jobs.length;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (!workerSecret || request.headers.get('x-clutch-worker-secret') !== workerSecret) {
    return new Response(null, { status: 401 });
  }
  if (!projectUrl || !serviceRole) return new Response(null, { status: 503 });

  try {
    const [ sends, receipts ] = await Promise.all([runBatch(false), runBatch(true)]);
    return Response.json({ sends, receipts });
  } catch {
    // Expired leases can be reclaimed by the next scheduled run.
    console.error('CLUTCH push worker could not finish the current batch.');
    return new Response(null, { status: 503 });
  }
});
