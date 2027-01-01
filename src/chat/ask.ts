import type { FinanceState } from '../finance/types';
import { runTool, type Source } from './tools';

export interface Part { text?: string; thought?: boolean; functionCall?: { id?: string; name: string; args?: Record<string, unknown> }; functionResponse?: { id?: string; name: string; response: Record<string, unknown> }; [other: string]: unknown }
export interface Content { role: 'user' | 'model'; parts: Part[] }
export type Send = (contents: Content[], today: string) => Promise<Content>;

/** Код ошибки из api/chat.mjs, понятный человеку. */
export class ChatError extends Error { constructor(public code: string) { super(code); } }

const ROUNDS = 5;
const KEEP = 6;
const starts = (c: Content) => c.role === 'user' && !c.parts.some((p) => p.functionResponse);

/** Старые вопросы не отправляем: дешевле, и наружу уходит меньше данных. Обрезаем целыми вопросами. */
export function recent(history: Content[]): Content[] {
  const at = history.flatMap((c, i) => (starts(c) ? [i] : []));
  return at.length > KEEP ? history.slice(at[at.length - KEEP]) : history;
}

/** Один вопрос. Модель просит данные, планер считает их здесь, пока не появится ответ. */
export async function ask(question: string, history: Content[], state: FinanceState, today: string, send: Send) {
  const contents: Content[] = [...recent([...history, { role: 'user', parts: [{ text: question }] }])];
  const sources: Source[] = [];
  for (let i = 0; i < ROUNDS; i++) {
    const reply = await send(contents, today);
    // Части модели возвращаем без изменений: в них подписи размышлений, без которых Gemini откажет.
    contents.push(reply);
    const calls = reply.parts.flatMap((p) => (p.functionCall ? [p.functionCall] : []));
    if (!calls.length) {
      const text = reply.parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('').replace(/\*\*/g, '').trim();
      if (!text) throw new ChatError('again');
      return { text, sources, history: contents };
    }
    contents.push({
      role: 'user',
      parts: calls.map((c) => {
        const { data, source } = runTool(c.name, c.args ?? {}, state, today);
        if (source && !sources.some((x) => x.label === source.label)) sources.push(source);
        return { functionResponse: { ...(c.id ? { id: c.id } : {}), name: c.name, response: data } };
      }),
    });
  }
  throw new ChatError('again');
}
