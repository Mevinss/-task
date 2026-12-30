import { toLines, type Line } from './lines';

export type PdfProblem = 'password' | 'wrong-password' | 'broken' | 'no-text' | 'too-big';
export class PdfError extends Error { constructor(public problem: PdfProblem) { super(problem); } }

/** Читает текст PDF в браузере: файл никуда не отправляется и не сохраняется. */
export async function readPdf(file: Blob, password?: string): Promise<Line[]> {
  if (file.size > 25 * 1024 * 1024) throw new PdfError('too-big');
  // Библиотека большая, поэтому загружается только здесь. Вариант legacy работает и в старых Safari.
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), password });
  try {
    const doc = await task.promise;
    const out: Line[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      out.push(...toLines(content.items.flatMap((i) => ('str' in i ? [{ text: i.str, x: i.transform[4], y: i.transform[5], width: i.width, height: i.height }] : [])), n));
    }
    if (!out.length) throw new PdfError('no-text');
    return out;
  } catch (e) {
    if (e instanceof PdfError) throw e;
    if ((e as Error)?.name === 'PasswordException') throw new PdfError(password ? 'wrong-password' : 'password');
    throw new PdfError('broken');
  } finally {
    task.destroy();
  }
}
