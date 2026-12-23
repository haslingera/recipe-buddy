import { keyAccepted } from '@/lib/testLogin/server';
import { sharedInviteCode } from '@/lib/testLogin/seed';

// GET /test-invite (or /test-invite?as=anna): opens Lena's invite link as the test user `as` (default anna), who has
// two recipes of their own, to try joining by an invite link. 404 where test login is
// off (everywhere but the preview environment).
export async function GET(request: Request) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (process.env.ENABLE_TEST_LOGIN !== '1' || !secret) return new Response(null, { status: 404 });
  const params = new URL(request.url).searchParams;
  const requested = params.get('as') ?? 'anna';
  const as = /^[a-z0-9-]{1,24}$/.test(requested) ? requested : 'anna';
  // Opened as a page, so the key comes in the address. Without it, the screen atlas asks for it and comes back here.
  if (!keyAccepted(params.get('key'), { TEST_LOGIN_KEY: process.env.TEST_LOGIN_KEY })) {
    if (params.has('key')) return new Response(null, { status: 404 });
    return Response.redirect(new URL(`/dev/screens?then=${encodeURIComponent(`/test-invite?as=${as}`)}`, request.url), 302);
  }
  try {
    const code = await sharedInviteCode(secret, as);
    return Response.redirect(new URL(`/invite/${code}?testProfile=${as}`, request.url), 302);
  } catch (error) {
    console.warn(`Test invite failed: ${error instanceof Error ? error.message : String(error)}`);
    return Response.json({ error: 'failed' }, { status: 502 });
  }
}
