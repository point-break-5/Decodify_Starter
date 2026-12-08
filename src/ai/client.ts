/**
 * Optional reference client for FreeLLMAPI or any OpenAI-compatible `/v1` gateway.
 *
 * The default target is FreeLLMAPI (https://freellmapi.co) at
 * `http://localhost:3001/v1`, or any OpenAI-compatible endpoint set via
 * `.env.local`. Deployed builds use the function in `api/`, which holds the key.
 * `director.ts` and `companion.ts` are the only callers, and both have an
 * offline fallback.
 *
 * Rules for the optional AI track (see docs/AI.md):
 *   1. read the endpoint and key from env, never hardcode them;
 *   2. always keep a non-AI fallback;
 *   3. never await a model call inside the game loop.
 */

const isLocal = /^(localhost|127\.|\[::1\]|$)/.test(globalThis.location?.hostname ?? '');

/**
 * Where requests go when `.env.local` does not say:
 *   - deployed: our own function in `api/`, if it has a key, else the public model
 *   - on localhost: nowhere, so the game and its tests stay silent
 */
const DEFAULT_BASE_URL = isLocal ? '' : '/api/v1';

/** Keyless OpenAI-compatible model. It allows one reply per 45 s per player. */
const PUBLIC_URL = 'https://text.pollinations.ai/openai';
const PUBLIC_MODEL = 'openai';
const PUBLIC_GAP_MS = 46_000;
const usePublic = !env('VITE_AI_BASE_URL') && !isLocal;

const DEFAULT_MODEL = 'auto';
const REQUEST_TIMEOUT_MS = 25_000;

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface AskOptions {
  /** Extra system instructions prepended to the prompt. */
  system?: string;
  temperature?: number;
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatCompletion {
  choices?: Array<{ message?: { content?: string } }>;
}

function env(key: string): string | undefined {
  const value: unknown = import.meta.env?.[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export function aiConfig(): AiConfig {
  return {
    baseUrl: env('VITE_AI_BASE_URL') ?? DEFAULT_BASE_URL,
    apiKey: env('VITE_AI_API_KEY') ?? '',
    model: env('VITE_AI_MODEL') ?? DEFAULT_MODEL,
  };
}

let primaryDown = false;
let publicReadyAt = 0;

/** Milliseconds until the public model may be asked again, or null if unused. */
export const publicWait = (): number | null =>
  usePublic ? Math.max(0, publicReadyAt - performance.now()) : null;

/**
 * Ask the model for plain text. Returns `null` for every failure (offline,
 * CORS, timeout, bad status, empty reply) so callers can fall back silently.
 */
export async function ask(prompt: string, options: AskOptions = {}): Promise<string | null> {
  const { baseUrl, apiKey, model } = aiConfig();
  const messages: ChatMessage[] = [];
  if (options.system) messages.push({ role: 'system', content: options.system });
  messages.push({ role: 'user', content: prompt });
  const body = { messages, temperature: options.temperature ?? 0.7 };

  if (baseUrl && !primaryDown) {
    const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const text = await send(url, { ...body, model }, apiKey);
    if (text || !usePublic) return text;
    primaryDown = true;
  }
  // Respect the public limit here instead of sending calls that will be refused.
  if (!usePublic || performance.now() < publicReadyAt) return null;
  publicReadyAt = performance.now() + PUBLIC_GAP_MS;
  return send(PUBLIC_URL, { messages, model: PUBLIC_MODEL });
}

async function send(url: string, body: object, apiKey = ''): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      // Overloaded: come back when the service says, not before.
      const seconds = Number(response.headers.get('retry-after'));
      if (url === PUBLIC_URL && seconds > 0) {
        publicReadyAt = performance.now() + (seconds + 2) * 1000;
      }
      return null;
    }

    const data = (await response.json()) as ChatCompletion;
    const text = data.choices?.[0]?.message?.content;
    return typeof text === 'string' && text.trim() !== '' ? text.trim() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Ask for JSON and validate it before returning. A bad or unexpected shape
 * yields `null`, never a crash and never an unvalidated object.
 */
export async function askJson<T>(
  prompt: string,
  guard: (value: unknown) => value is T,
  options: AskOptions = {},
): Promise<T | null> {
  const system = [options.system, 'Reply with valid JSON only. No markdown fences, no commentary.']
    .filter(Boolean)
    .join('\n');

  const text = await ask(prompt, { ...options, system });
  if (!text) return null;

  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const value: unknown = JSON.parse(cleaned);
    return guard(value) ? value : null;
  } catch {
    return null;
  }
}

/** Dialogue helper: turn a plain-text reply into short, non-empty lines. */
export async function askLines(prompt: string, options: AskOptions = {}): Promise<string[] | null> {
  const text = await ask(prompt, options);
  if (!text) return null;

  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\d.\s]+/, '').trim())
    .filter(Boolean);

  return lines.length > 0 ? lines : null;
}
