import type { SourceDocument } from './model'

export const maxFileBytes = 10 * 1024 * 1024

export function encodeOriginal(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  const chunks: string[] = []
  // Each complete chunk must end on a three-byte boundary to avoid interior padding.
  for (let offset = 0; offset < bytes.length; offset += 24576) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + 24576))))
  }
  return chunks.join('')
}

export function validOriginal(value: unknown): value is string {
  if (typeof value !== 'string' || !value.length || value.length % 4 || value.length > 4 * Math.ceil(maxFileBytes / 3)) return false
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0
  return value.length / 4 * 3 - padding <= maxFileBytes && !/[^A-Za-z0-9+/]/u.test(value.slice(0, value.length - padding))
}

export function originalFile(source: SourceDocument) {
  if (!source.originalBase64 || source.kind === 'paste') {
    return new Blob([source.text], { type: 'text/plain;charset=utf-8' })
  }
  const raw = atob(source.originalBase64)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  const mime = source.kind === 'pdf' ? 'application/pdf'
    : source.kind === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : bytes[0] === 255 && bytes[1] === 254 ? 'text/plain;charset=utf-16le'
    : bytes[0] === 254 && bytes[1] === 255 ? 'text/plain;charset=utf-16be' : 'text/plain;charset=utf-8'
  return new Blob([bytes], { type: mime })
}
