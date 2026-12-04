import { bakingInviteCode } from '@/lib/testLogin/seed';

// GET /test-invite (or /test-invite?as=anna): opens the "can view" link of Lena's test collection "Weekend baking" as
// the test user `as` (default anna), who has nothing yet, to try joining by an invite link. 404 where test login is
// off (everywhere but the preview environment).
export async function GET(request: Request) {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (process.env.ENABLE_TEST_LOGIN !== '1' || !secret) return new Response(null, { status: 404 });
  const requested = new URL(request.url).searchParams.get('as') ?? 'anna';
  const as = /^[a-z0-9-]{1,24}$/.test(requested) ? requested : 'anna';
  try {
    const code = await bakingInviteCode(secret);
    return Response.redirect(new URL(`/invite/${code}?testProfile=${as}`, request.url), 302);
  } catch (error) {
    console.warn(`Test invite failed: ${error instanceof Error ? error.message : String(error)}`);
    return Response.json({ error: 'failed' }, { status: 502 });
  }
}
