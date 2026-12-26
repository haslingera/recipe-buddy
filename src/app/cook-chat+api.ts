import { chatBody } from '@/lib/justCook/chat';
import { answerChat } from '@/lib/recipeImport/cookChat';
import { withinImportLimit } from '@/lib/recipeImport/importLimit';
import { defaultModel } from '@/lib/recipeImport/importRecipe';
import { QuotaError } from '@/lib/recipeImport/llm';

// POST /cook-chat with a ChatRequest (src/lib/justCook/chat.ts). Answers { answer } or { error }. The conversation in
// Just cook asks (src/lib/justCook/useChat.ts).
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const asked = chatBody(body);
  if (!asked) return Response.json({ error: 'invalid' }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: 'unavailable', reason: 'GEMINI_API_KEY is not set' }, { status: 503 });
  // A limit of its own, so talking never takes away imports
  if (!(await withinImportLimit(request, { SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY }, 'ideas'))) {
    return Response.json({ error: 'limit' }, { status: 429 });
  }

  try {
    return Response.json({ answer: await answerChat(asked, { apiKey, model: process.env.GEMINI_MODEL || defaultModel }) });
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    console.warn(`Answering in Just cook failed: ${reason}`);
    return Response.json({ error: error instanceof QuotaError ? 'busy' : 'unavailable', reason }, { status: 502 });
  }
}
