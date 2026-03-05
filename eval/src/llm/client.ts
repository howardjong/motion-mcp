import OpenAI from 'openai';
import { config } from 'dotenv';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

// Load .env from project root (motion-mcp/)
const __dirname = typeof import.meta.dirname === 'string'
  ? import.meta.dirname
  : resolve(fileURLToPath(import.meta.url), '..');
config({ path: resolve(__dirname, '../../../.env') });

const client = new OpenAI();

// Models that use the completions endpoint (non-chat)
const COMPLETIONS_MODELS = ['codex', 'davinci', 'babbage', 'curie'];

function isCompletionsModel(model: string): boolean {
  return COMPLETIONS_MODELS.some((m) => model.toLowerCase().includes(m));
}

export async function callLLM(
  model: string,
  prompt: string,
  temperature: number
): Promise<string> {
  let text: string | null;

  if (isCompletionsModel(model)) {
    // Use responses API for codex models
    const response = await client.responses.create({
      model,
      input: prompt,
      temperature,
    });
    text = response.output_text;
  } else {
    const response = await client.chat.completions.create({
      model,
      max_tokens: 16384,
      temperature,
      messages: [{ role: 'user', content: prompt }],
    });
    text = response.choices[0]?.message?.content;
  }

  if (!text) {
    throw new Error('No text response from LLM');
  }

  return cleanHtml(text);
}

function cleanHtml(raw: string): string {
  let text = raw.trim();

  // Strip markdown fences if present
  text = text.replace(/^```html?\s*\n?/i, '');
  text = text.replace(/\n?```\s*$/i, '');

  // Find the start of the HTML document
  const doctypeIndex = text.search(/<!doctype html>/i);
  if (doctypeIndex > 0) {
    text = text.slice(doctypeIndex);
  }

  // Trim trailing non-HTML content after </html>
  const htmlCloseMatch = text.match(/<\/html>/i);
  if (htmlCloseMatch && htmlCloseMatch.index !== undefined) {
    text = text.slice(0, htmlCloseMatch.index + '</html>'.length);
  }

  return text.trim();
}
