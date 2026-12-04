import { testLoginToken } from '@/lib/testLogin/server';

// POST /test-login with { "name": "lena", "reset"?: true }. Answers { email, tokenHash } for the test user lena@recipe-buddy.test, or
// 404 where test login is off (everywhere but the preview environment). See src/lib/testLogin/server.ts.
export async function POST(request: Request) {
  let name: unknown;
  let reset = false;
  try {
    const body = (await request.json()) as { name?: unknown; reset?: unknown };
    name = body.name;
    reset = body.reset === true;
  } catch {
    name = undefined;
  }
  const result = await testLoginToken(name, {
    ENABLE_TEST_LOGIN: process.env.ENABLE_TEST_LOGIN,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  }, reset);
  if (result.status === 'off') return new Response(null, { status: 404 });
  if (result.status === 'invalid') return Response.json({ error: 'invalid_name' }, { status: 400 });
  if (result.status === 'failed') return Response.json({ error: 'failed' }, { status: 502 });
  return Response.json({ email: result.email, tokenHash: result.tokenHash });
}
