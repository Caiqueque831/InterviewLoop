import JSZip from 'jszip'
import { translate } from './locale'
import type { Language } from './model'

export interface WordSection { title: string; level: 1 | 2; body: string }
const schema = 'http://schemas.openxmlformats.org'
const word = schema + '/wordprocessingml/2006/main'
const rel = schema + '/officeDocument/2006/relationships'
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

function escape(value: string) {
  return value.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function run(text: string, properties = '') {
  const lines = escape(text).replace(/\r\n?/g, '\n').split('\n')
  return '<w:r>' + properties + lines.map(line => line.split('\t').map(part =>
    '<w:t xml:space="preserve">' + part + '</w:t>').join('<w:tab/>')).join('<w:br/>') + '</w:r>'
}

export function paragraph(style: string, contents: string) {
  return '<w:p><w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' + contents + '</w:p>'
}

export const line = (style: string, value: string) => paragraph(style, run(value))
const field = (kind: 'begin' | 'separate' | 'end') => '<w:r><w:fldChar w:fldCharType="' + kind + '"/></w:r>'
const link = (anchor: string, text: string) => '<w:hyperlink w:anchor="' + anchor + '" w:history="1">' +
  run(text, '<w:rPr><w:rStyle w:val="Hyperlink"/></w:rPr>') + '</w:hyperlink>'

const font = '<w:rFonts w:ascii="Noto Sans CJK SC" w:hAnsi="Noto Sans CJK SC" w:eastAsia="Noto Sans CJK SC"/>'
function style(id: string, name: string, size: number, before = 0, after = 60, options: { bold?: boolean; level?: number; left?: number; keep?: boolean } = {}) {
  const heading = options.level !== undefined
  const props = ((heading || options.keep) ? '<w:keepNext/><w:keepLines/>' : '') +
    '<w:spacing w:before="' + before + '" w:after="' + after + '" w:line="276" w:lineRule="auto"/>' +
    (options.left ? '<w:ind w:left="' + options.left + '"/>' : '') +
    (heading ? '<w:outlineLvl w:val="' + options.level + '"/>' : '')
  return '<w:style w:type="paragraph" w:styleId="' + id + '"' + (id === 'Normal' ? ' w:default="1"' : '') +
    '><w:name w:val="' + name + '"/>' + (id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>') +
    '<w:qFormat/><w:pPr>' + props + '</w:pPr><w:rPr>' + font + (options.bold ? '<w:b/><w:bCs/>' : '') +
    '<w:color w:val="171717"/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:style>'
}

const styles = xml + '<w:styles xmlns:w="' + word + '">' + [
  style('Normal', 'Normal', 22), style('Title', 'Title', 40, 0, 95, { bold: true, keep: true }),
  style('Meta', 'Interview details', 20, 0, 110),
  style('ContentsTitle', 'Contents title', 28, 135, 75, { bold: true, keep: true }),
  style('TOC1', 'toc 1', 21, 55, 18, { bold: true }),
  style('TOC2', 'toc 2', 20, 0, 14, { left: 260 }),
  style('Heading1', 'heading 1', 31, 260, 65, { bold: true, level: 0 }),
  style('Heading2', 'heading 2', 25, 135, 60, { bold: true, level: 1 }),
  style('Label', 'Answer label', 21, 75, 25, { bold: true, keep: true }),
  style('Point', 'Answer point', 22, 0, 35, { left: 220 }),
  style('FooterText', 'Page footer', 18),
  '<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="295C66"/><w:u w:val="single"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr></w:style>',
].join('') + '</w:styles>'

function documentXml(title: string, details: string, outline: WordSection[], language: Language) {
  // Cache every field entry so the TOC is immediately readable and each target works offline.
  // Word can also regenerate it from the two semantic heading levels after the reader edits the file.
  const tocStart = field('begin') + '<w:r><w:instrText xml:space="preserve"> TOC \\o "1-2" \\h \\n </w:instrText></w:r>' + field('separate')
  const toc = outline.map(({ level, title }, index) => paragraph('TOC' + level,
    (index === 0 ? tocStart : '') + link('Bank_' + index, title) +
    (index === outline.length - 1 ? field('end') : ''))).join('')
  const body = outline.map(({ level, title, body }, index) => paragraph('Heading' + level,
    '<w:bookmarkStart w:id="' + index + '" w:name="Bank_' + index + '"/>' + run(title) +
    '<w:bookmarkEnd w:id="' + index + '"/>') + body).join('')
  return xml + '<w:document xmlns:w="' + word + '" xmlns:r="' + rel + '"><w:body>' +
    line('Title', title) + line('Meta', details) +
    (outline.length ? line('ContentsTitle', translate(language, '目录 / Contents')) + toc : '') + body +
    '<w:sectPr><w:footerReference w:type="default" r:id="footer"/><w:pgSz w:w="11906" w:h="16838"/>' +
    '<w:pgMar w:top="1020" w:right="1134" w:bottom="1020" w:left="1134" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>'
}

function relationships(rows: [string, string, string][]) {
  return xml + '<Relationships xmlns="' + schema + '/package/2006/relationships">' +
    rows.map(([id, type, target]) => '<Relationship Id="' + id + '" Type="' + rel + '/' + type + '" Target="' + target + '"/>').join('') + '</Relationships>'
}

export async function wordDocument(title: string, details: string, outline: WordSection[], language: Language) {
  const zip = new JSZip()
  const overrides = [['document', 'document.main'], ['styles', 'styles'], ['footer1', 'footer']]
  zip.file('[Content_Types].xml', xml + '<Types xmlns="' + schema + '/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    overrides.map(([file, type]) => '<Override PartName="/word/' + file + '.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.' + type + '+xml"/>').join('') + '</Types>')
  zip.file('_rels/.rels', relationships([['document', 'officeDocument', 'word/document.xml']]))
  zip.file('word/document.xml', documentXml(title, details, outline, language))
  zip.file('word/styles.xml', styles)
  zip.file('word/_rels/document.xml.rels', relationships([['styles', 'styles', 'styles.xml'], ['footer', 'footer', 'footer1.xml']]))
  zip.file('word/footer1.xml', xml + '<w:ftr xmlns:w="' + word + '">' +
    '<w:p><w:pPr><w:pStyle w:val="FooterText"/><w:jc w:val="right"/></w:pPr>' + run('InterviewLoop   ·   ') +
    '<w:fldSimple w:instr="PAGE">' + run('1') + '</w:fldSimple></w:p></w:ftr>')
  return zip.generateAsync({ type: 'blob', mimeType: mime, compression: 'DEFLATE' })
}

export function wordFilename(name: string) {
  return Array.from(name.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')).slice(0, 110).join('').trim().replace(/[. ]+$/, '') + '.docx'
}
