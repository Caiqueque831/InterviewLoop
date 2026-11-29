import { pdfPageText } from './transcript'
import { openLocalPdf } from './local-pdf'
import { reflowPdfResume } from './resume-points.mjs'
import { id, type SourceDocument } from './model'

import { encodeOriginal, maxFileBytes } from './original-file'
export const maxText = 100_000

export class ImportError extends Error {
  constructor(public readonly reason: 'type' | 'size' | 'empty' | 'pdf-text' | 'long') {
    super(reason)
  }
}

export function validateText(text: string): string {
  if (!text.trim()) throw new ImportError('empty')
  if (text.length > maxText) throw new ImportError('long')
  return text
}

export async function readPdfPages(buffer: ArrayBuffer, forTranscript = false) {
  const task = await openLocalPdf(buffer)
  try {
    const pdf = await task.promise
    const pages: string[] = []
    let length = 0
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number)
      const content = await page.getTextContent()
      const text = pdfPageText(content.items, forTranscript)
      length += text.length + (number > 1 ? (forTranscript ? 3 : 1) : 0)
      if (length > maxText) throw new ImportError('long')
      pages.push(text)
      page.cleanup()
    }
    return pages
  } finally {
    await task.destroy()
  }
}

export async function importDocument(file: File, forTranscript = false): Promise<SourceDocument> {
  const kind = file.name.split('.').pop()?.toLowerCase()
  if (kind !== 'pdf' && kind !== 'docx' && kind !== 'txt') throw new ImportError('type')
  if (file.size > maxFileBytes) throw new ImportError('size')
  const buffer = await file.arrayBuffer()
  // PDF.js may transfer and detach the buffer while extracting pages.
  const originalBase64 = forTranscript || kind === 'pdf' ? encodeOriginal(buffer) : undefined
  let pdfPageCount: number | undefined
  let text: string

  if (kind === 'txt') {
    const [first, second] = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength))
    const encoding = first === 0xff && second === 0xfe ? 'utf-16le' : first === 0xfe && second === 0xff ? 'utf-16be' : 'utf-8'
    text = new TextDecoder(encoding).decode(buffer)
  } else if (kind === 'docx') {
    const mammoth = await import('mammoth')
    const extractRawText = mammoth.extractRawText ?? mammoth.default.extractRawText
    text = (await extractRawText({ arrayBuffer: buffer })).value
  } else {
    const pages = await readPdfPages(buffer, forTranscript)
    text = forTranscript ? pages.join('\n\f\n') : reflowPdfResume(pages.join('\f'))
    if (!text.trim()) throw new ImportError('pdf-text')
    if (!forTranscript) pdfPageCount = pages.length
  }
  return { id: id(), kind, name: file.name, text: validateText(text), ...(originalBase64 ? { originalBase64 } : {}), ...(pdfPageCount && { pdfPageCount }) }
}

export const importResume = importDocument
