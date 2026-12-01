import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { isSupportedGame, parseGameDraft } from '../_shared/game-draft.ts';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: object, status = 200) => Response.json(body, { headers, status });

function verificationCode() {
  const random = new Uint32Array(1);
  do {
    crypto.getRandomValues(random);
  } while (random[0] >= 4_294_000_000);
  return String(random[0] % 1_000_000).padStart(6, '0');
}

async function hash(secret: string, value: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers });
  if (request.method !== 'POST') return reply({ error: 'Method unavailable.' }, 405);

  try {
    const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return reply({ error: 'Sign in to CLUTCH first.' }, 401);
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data: { user }, error: authError } = await admin.auth.getUser(token);
    if (authError || !user || user.is_anonymous) {
      return reply({ error: 'Sign in to CLUTCH again to manage your game profiles.' }, 401);
    }

    const body = await request.json().catch(() => null);
    const action = body?.action;
    const game = body?.game;
    if (!isSupportedGame(game)) return reply({ error: 'Select a supported game.' }, 400);
    if (!['send', 'verify', 'disconnect'].includes(action)) return reply({ error: 'Invalid request.' }, 400);

    const params: Record<string, unknown> = { p_user: user.id, p_action: action, p_game: game };
    let delivery: { email: string; code: string; challengeId: string; apiKey: string; sender: string } | undefined;
    const secret = Deno.env.get('GAME_LINK_CODE_SECRET');
    if (action !== 'disconnect' && (!secret || secret.length < 32)) {
      return reply({ error: 'Email verification is temporarily unavailable.' }, 503);
    }

    if (action === 'send') {
      const apiKey = Deno.env.get('RESEND_API_KEY');
      const sender = Deno.env.get('GAME_LINK_VERIFICATION_FROM');
      if (!apiKey || !sender) return reply({ error: 'Email delivery is temporarily unavailable.' }, 503);
      let draft;
      try {
        draft = parseGameDraft(game, body.draft);
      } catch (error) {
        return reply({ error: (error as Error).message }, 400);
      }
      const challengeId = crypto.randomUUID();
      const code = verificationCode();
      params.p_draft = draft;
      params.p_challenge = challengeId;
      params.p_hash = await hash(secret!, `code:${user.id}:${challengeId}:${code}`);
      params.p_recipient_hash = await hash(secret!, `email:${draft.email.toLowerCase()}`);
      delivery = { email: draft.email, code, challengeId, apiKey, sender };
    } else if (action === 'verify') {
      const { challengeId, code } = body;
      if (typeof challengeId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(challengeId)
        || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
        return reply({ error: 'Enter the six-digit code.' }, 400);
      }
      params.p_challenge = challengeId;
      params.p_hash = await hash(secret!, `code:${user.id}:${challengeId}:${code}`);
    }

    const { data, error } = await admin.rpc('manage_game_profile', params);
    if (error) {
      console.error('Game profile database operation failed', action, error.code);
      return reply({ error: 'Could not complete the request. Please try again.' }, 500);
    }
    if (data.error) return reply(data, action === 'send' ? 429 : 400);
    if (!delivery) return reply(data);

    const sent = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${delivery.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: delivery.sender,
        to: [delivery.email],
        subject: 'Your CLUTCH game profile verification code',
        text: `Your CLUTCH code is ${delivery.code}. It expires in 10 minutes. This code verifies access to this email address. Ignore this message if you did not request it.`,
      }),
      signal: AbortSignal.timeout(12_000),
    }).catch(() => null);
    if (!sent?.ok) {
      console.error('Game profile email delivery failed', sent?.status ?? 'network');
      return reply({ error: 'Could not send the email. Check the address and try again in one minute.', retryAfter: 60 }, 502);
    }
    return reply({ challengeId: delivery.challengeId, retryAfter: 60 });
  } catch {
    return reply({ error: 'Could not complete the request. Please try again.' }, 500);
  }
});
