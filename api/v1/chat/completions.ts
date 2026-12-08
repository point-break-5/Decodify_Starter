/**
 * Vercel function that holds the AI key, so the browser never sees it.
 *
 * Set AI_API_KEY (plus AI_BASE_URL and AI_MODEL for a provider other than
 * Groq). Without a key it tries the project's own Vercel AI Gateway. Any
 * failure returns an error status, and the game uses its built-in director.
 */
const MAX_INPUT = 3000;

export async function POST(request: Request): Promise<Response> {
  const fail = (status: number, error: string) => Response.json({ error }, { status });
  // Only the game's own pages may spend the quota.
  if (request.headers.get('sec-fetch-site') !== 'same-origin') return fail(403, 'forbidden');

  const key = process.env.AI_API_KEY;
  const token = key ?? request.headers.get('x-vercel-oidc-token');
  if (!token) return fail(503, 'AI is not configured');
  const baseUrl = key
    ? (process.env.AI_BASE_URL ?? 'https://api.groq.com/openai/v1')
    : 'https://ai-gateway.vercel.sh/v1';
  const model =
    process.env.AI_MODEL ?? (key ? 'llama-3.3-70b-versatile' : 'google/gemini-2.5-flash-lite');

  try {
    const { messages, temperature } = (await request.json()) as {
      messages?: unknown;
      temperature?: unknown;
    };
    if (!Array.isArray(messages) || JSON.stringify(messages).length > MAX_INPUT) {
      return fail(400, 'bad request');
    }
    const reply = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        model,
        messages,
        temperature: typeof temperature === 'number' ? temperature : 0.7,
        max_tokens: 600,
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!reply.ok) {
      console.error('AI provider error', reply.status, (await reply.text()).slice(0, 300));
      return fail(502, 'AI provider error');
    }
    return Response.json(await reply.json());
  } catch {
    return fail(502, 'AI unavailable');
  }
}
