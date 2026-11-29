import type { ReviewDirection } from './review-direction'

export interface ParsedQuestion { direction?: ReviewDirection; question: string; answer: string; speaker: string; followUp: boolean; evidence: string[] }

// Accept text exported with full-width or separated glyphs. Match in the original
// string so evidence offsets still refer to the uploaded file.
const pad = '[\\t\\p{Zs}\\u200b\\ufeff]*'
const chineseLabels = ['问题', '问', '回答', '答', '面试官', '候选人', '应聘者', '追问', '反问', '候选人反问', '面试官回答']
const name = '([QＱ](?:uestion)?|[AＡ](?:nswer)?|Interviewer|Candidate|' +
  chineseLabels.map(label => [...label].join(pad)).join('|') + ')'
const number = '[0-9０-９一二三四五六七八九十]+'
const time = '(?:\\[?\\d{1,2}:\\d{2}(?::\\d{2})?\\]?' + pad + ')?'
const turnLabel = time + name + pad + '(?:(?:' + number + pad + ')?[:：]|' + number + '[.．、])' + pad
const labelAtStart = new RegExp('^' + turnLabel, 'iu')
const listStart = /^(?:[•▪●◦‣]\s*|[-*]\s+|[（(]?[\d一二三四五六七八九十]+[.)）、．]\s*(?!\d)|第[一二三四五六七八九十]+[，、是个步：]|(?:首先|其次|最后)[，、：])/u

function endsSentence(text: string) {
  return /[。！？!?：:；;.][）)」』”’"']*$/u.test(text)
}

function wordGap(left: string, right: string) {
  // At a wrap in Chinese prose, punctuation and numerals flow with their
  // neighbours. Separate Latin words and retain explicit compound hyphens.
  if (/[-‐‑（(“‘「『，、。；：！？]$/u.test(left) || /^[,.!?;:%，。；：！？、）)」』”’]/u.test(right)) return ''
  if (/\p{Script=Han}$/u.test(left) || /^\p{Script=Han}/u.test(right)) return ''
  return ' '
}

function formatTranscript(value: string, omitLabel: boolean): string {
  let text = value.replace(/\r\n?/g, '\n').replace(/\u2028/g, '\n').replace(/\u2029/g, '\n\n')
    .replace(/[\u0000-\u0008\u000b\u000e-\u001f\u007f\u200b\u2060\ufeff]/g, '')
    .replace(/[\u2f00-\u2fd5\uf900-\ufaff]/gu, glyph => glyph.normalize('NFKC'))
    .replace(/\u00ad[\t\p{Zs}]*\n[\t\p{Zs}]*/gu, '').replace(/\u00ad/g, '')
    .replace(/[\p{Zs}\t]+/gu, ' ')
    .replace(/(?<=\p{Script=Han}) +(?=\p{Script=Han})/gu, '')
    .replace(/ +([，。；：！？、）)」』”’%％,;:!?])/gu, '$1')
    .replace(/([（(「『“‘，。；：！？、]) +/gu, '$1')
    .replace(/(\d) +([.,]) *(?=\d)/gu, '$1$2')
    .replace(/([。！？；：.!?;:]) *([•▪●◦‣])(?=\s|$)/gu, '$1\n$2')
    .replace(/^[ \t]*[•▪●◦‣][ \t]*(?:\n[ \t]*)+(?=\S)/gmu, '• ')
    .replace(/^[ \t]*[•▪●◦‣][ \t]*/gmu, '• ')
    .trim()
  if (omitLabel) {
    // Some legacy model extractions copied both the speaker and a Q/A label.
    while (labelAtStart.test(text)) text = text.replace(labelAtStart, '').trimStart()
  }
  // A bullet at EOF has no list item. Keep real bullet items and their text.
  text = text.replace(/(?:^|\n)•\s*$/u, '').trim()
  const parts = text.split(/(\s*[\n\f]\s*)/u)
  let result = parts[0]
  for (let i = 1; i < parts.length; i += 2) {
    const left = parts[i - 1].trimEnd(), right = parts[i + 1].trimStart()
    if (!right) continue
    const gap = parts[i]
    const page = gap.includes('\f')
    const newlineCount = (gap.match(/\n/g) ?? []).length
    const decimal = /\d\.$/u.test(left) && /^\d/u.test(right) &&
      (/^\d+(?:\s*[%％]|\p{Script=Han})/u.test(right) || /\b(?:from|to|of|at|was|is) +\d+\.$/iu.test(left))
    const paragraph = !page && newlineCount >= 2 && (endsSentence(left) || newlineCount === 2)
    let separator = wordGap(left, right)
    if (decimal) separator = ''
    else if (paragraph) separator = '\n\n'
    else if (listStart.test(right) || labelAtStart.test(right) || endsSentence(left)) separator = '\n'
    result += separator + right
  }
  return result
}

/** Format an imported turn or an older saved excerpt without changing its source. */
export function displayTranscript(value: string): string {
  return formatTranscript(value, true)
}

function extractedTurn(question: string, answers: string[], followUp: boolean): ParsedQuestion {
  return { question: displayTranscript(question), answer: answers.map(displayTranscript).join('\n\n'), speaker: '',
    followUp, evidence: [question, ...answers] }
}

export function splitLabelledTranscript(text: string): ParsedQuestion[] | undefined {
  const labels = new RegExp('(?:^|(?<=[。！？!?]))' + pad + turnLabel, 'gimu')
  const marks = [...text.matchAll(labels)]
  // A roster can use the same speaker labels as a turn, followed by a round
  // or role field. Detect these headers only before the conversation starts.
  const metadata = /[\t\p{Zs}|｜](?:面试方|轮次|面试时间|目标岗位|round|role|interview date)\s*[:：]/iu
  while (marks.length) {
    const line = text.slice(marks[0].index!).split(/[\n\r\f]/u, 1)[0]
    if (!metadata.test(line) || /[?？]/u.test(line)) break
    marks.shift()
  }
  if (!marks.length || marks.length > 200) return
  const result: ParsedQuestion[] = []
  const nameOf = (mark: RegExpMatchArray) => mark[1].replace(/[\s\u200b\ufeff]/gu, '').normalize('NFKC').toLowerCase()
  const turns = marks.map((mark, i) => {
    const body = text.slice(mark.index! + mark[0].length, marks[i + 1]?.index ?? text.length)
    const raw = body.split(/\r?\n[ \t\p{Zs}\u200b]*(?:复盘备忘|复盘笔记|收尾互动|面试复盘|Debrief notes|Interview debrief)(?=[ \t\u200b]*[:：\r\n]|[ \t\u200b]*$)/iu)[0].trim()
    return { speaker: nameOf(mark), raw }
  })
  const candidate = (label: string) => /^(?:candidate|候选人|候选人反问|应聘者|反问)$/.test(label)
  const interviewer = (label: string) => /^(?:interviewer|面试官|面试官回答)$/.test(label)
  for (let i = 0; i < turns.length;) {
    const q = turns[i], a = turns[i + 1], next = turns[i + 2]
    if (!q.raw) return
    if (candidate(q.speaker) && (/[?？]/u.test(q.raw) || q.speaker.includes('反问'))) {
      const reply = a && interviewer(a.speaker) ? a : undefined
      if (a && !reply) return
      result.push({ ...extractedTurn(q.raw, reply?.raw ? [reply.raw] : [], false), direction: 'candidate' })
      i += reply ? 2 : 1
      continue
    }
    if (!/^(q|问|面试官|interviewer|追问)/.test(q.speaker) || !a?.raw || !/^(a|回|答|候选人|应聘者|candidate)/.test(a.speaker)) return
    // After a closing invitation the employer can reply to the candidate. In a continuing
    // Q/A sequence a declarative interviewer prompt still has its own candidate response.
    if (candidate(a.speaker) && /[?？]/u.test(a.raw) && next && interviewer(next.speaker) && !/[?？]/u.test(next.raw)
      && (a.speaker.includes('反问') || next.speaker === '面试官回答' || !turns[i + 3] || !candidate(turns[i + 3].speaker) || turns[i + 3].speaker.includes('反问'))) {
      result.push({ ...extractedTurn(a.raw, [next.raw], false), direction: 'candidate', evidence: [q.raw, a.raw, next.raw] })
      i += 3
    } else {
      const item = extractedTurn(q.raw, [a.raw], q.speaker === '追问' && result.length > 0)
      result.push(interviewer(q.speaker) ? { ...item, speaker: q.speaker } : item)
      i += 2
    }
  }
  return result.length ? result : undefined
}

type PdfFragment = { str: string; hasEOL: boolean; transform?: number[]; width?: number }

function resumeFragmentText(item: PdfFragment) {
  // Some PDFs insert spaces between individually positioned Chinese glyphs.
  // Only remove them when the measured run has room for the glyphs alone.
  if (item.width && item.transform && /^(?:\p{Script=Han}[ \u00a0]+){2,}\p{Script=Han}$/u.test(item.str)) {
    const glyphs = item.str.replace(/[ \u00a0]+/gu, '')
    const em = Math.hypot(item.transform[0], item.transform[1])
    if (item.width <= (Array.from(glyphs).length + .25) * em) return glyphs
  }
  return item.str
}

export function pdfPageText(fragments: Array<PdfFragment | { type: string }>, preserveSpacing = false) {
  let text = ''
  let last: PdfFragment | undefined
  for (const item of fragments) {
    if (!('str' in item)) continue
    if (last && !last.hasEOL && item.str && !/\s$/u.test(text) && !/^\s/u.test(item.str)) {
      const gap = item.transform && last.transform && last.width !== undefined
        ? item.transform[4] - last.transform[4] - last.width : undefined
      const em = Math.abs(item.transform?.[3] ?? 0)
      const newLine = !preserveSpacing && item.transform && last.transform &&
        Math.abs(item.transform[5] - last.transform[5]) > Math.max(em * .65, 3)
      if (newLine) text += '\n'
      else if (!preserveSpacing && gap !== undefined && gap > Math.max(em * 1.7,12)) text += '\t'
      else if (!/\p{Script=Han}$/u.test(text) && !/^\p{Script=Han}/u.test(item.str)
        && (gap === undefined || gap > Math.max(em * .14, .7))) text += ' '
    }
    text += (preserveSpacing ? item.str : resumeFragmentText(item)) + (item.hasEOL ? '\n' : '')
    last = item
  }
  return text
}

export type TurnSlice = { start: number; end: number; kind: 'question' | 'followUp' | 'answer' | 'candidateQuestion' | 'interviewerAnswer' }
type Segment = { start: number; end: number; text: string; readable: string }

// Keep UTF-16 offsets into the original file, including material split across model windows.
export function transcriptPages(source: string) {
  const segments: Segment[] = []
  for (const run of source.matchAll(/[^\r\n。！？!?]+[。！？!?]*|[。！？!?]+/gu)) {
    for (const part of run[0].matchAll(/[\s\S]{1,850}/gu)) {
      const text = part[0].trim()
      const readable = formatTranscript(text, false)
      if (!readable) continue
      const start = run.index! + part.index! + part[0].length - part[0].trimStart().length
      segments.push({ start, end: start + text.length, text, readable })
    }
  }
  const pages: { offset: number; segments: string[]; before: string; after: string }[] = []
  for (let begin = 0; begin < segments.length;) {
    let end = begin, size = 0
    while (end < segments.length && size < 6200 && end - begin < 100) size += segments[end++].text.length
    pages.push({ offset: begin, segments: segments.slice(begin, end).map(row => row.readable),
      before: begin ? source.slice(Math.max(0, segments[begin].start - 650), segments[begin].start) : '',
      after: end < segments.length ? source.slice(segments[end].start, segments[end].start + 650) : '' })
    begin = end
  }
  return { segments, pages }
}

export function joinTranscriptTurns(source: string, segments: Segment[], windows: { offset: number; turns: TurnSlice[] }[]): ParsedQuestion[] {
  const utterances: { kind: TurnSlice['kind']; text: string; end: number }[] = []
  for (const { offset, turns } of windows) {
    for (const turn of turns) {
      const start = offset + turn.start, end = offset + turn.end
      const body = source.slice(segments[start].start, segments[end].end)
      const last = utterances.at(-1)
      // Adjacent answer spans can also occur within a page when a speaker pauses between paragraphs.
      if (last && last.kind === turn.kind && last.end === start - 1 && (turn.kind === 'answer' || turn.kind === 'interviewerAnswer' || (start === offset && !/[?？]$/u.test(last.text.trim())))) {
        last.text += source.slice(segments[last.end].end, segments[end].end)
        last.end = end
      } else utterances.push({ kind: turn.kind, text: body, end })
    }
  }
  const items: ParsedQuestion[] = []
  let question: string | undefined, answers: string[] = [], followUp = false, reverse = false
  const finish = () => { if (question) items.push({ ...extractedTurn(question, answers, followUp), ...(reverse ? { direction: 'candidate' as const } : {}) }) }
  for (const row of utterances) {
    if (row.kind === 'answer' || row.kind === 'interviewerAnswer') {
      if (question && reverse === (row.kind === 'interviewerAnswer')) answers.push(row.text)
    } else {
      finish()
      reverse = row.kind === 'candidateQuestion'
      question = row.text
      answers = []
      followUp = row.kind === 'followUp' && items.length > 0
    }
  }
  finish()
  return items
}
