import { createElement, type ReactNode } from 'react'
import './report-text.css'

// This reader only decorates text. Copies, editors, history and exports keep the source string.
function inline(text: string): ReactNode {
  const tokens = /\\([*_\\`])|`([^`\n]+)`|(\*\*\*|\*\*|\*)(?!\s)([^*\n]*?[^*\s])\3|(?<![\p{L}\p{N}_])(___|__|_)(?!\s)([^_\n]*?[^_\s])\5(?![\p{L}\p{N}_])/gu
  const children: ReactNode[] = []
  let end = 0
  for (const token of text.matchAll(tokens)) {
    children.push(text.slice(end, token.index))
    const delimiter = token[3] || token[5]
    const value = token[4] || token[6]
    if (token[1]) children.push(token[1])
    else if (token[2]) children.push(<code key={token.index}>{token[2]}</code>)
    else if (delimiter.length === 3) children.push(<strong key={token.index}><em>{value}</em></strong>)
    else children.push(createElement(delimiter.length === 2 ? 'strong' : 'em', { key: token.index }, value))
    end = token.index + token[0].length
  }
  return end ? [...children, text.slice(end)] : text
}

const heading = /^ {0,3}(#{1,6})(?:[ \t]+(.*)|$)/
const listItem = /^( {0,3})([-+*]|\d{1,9}[.)])([ \t]+)(.*)$/
const fence = /^ {0,3}(`{3,}|~{3,})/
const listStyle = (marker: string) => marker.slice(-1)

function renderBlocks(lines: string[], depth = 0): ReactNode[] {
  const blocks: ReactNode[] = []
  let position = 0
  while (position < lines.length) {
    const start = position
    const line = lines[position++]
    if (!line.trim()) continue
    const codeFence = line.match(fence)
    if (codeFence) {
      const closing = new RegExp('^ {0,3}' + codeFence[1][0] + '{' + codeFence[1].length + ',}[ \\t]*$')
      while (position < lines.length && !closing.test(lines[position])) position++
      if (position < lines.length) position++
      blocks.push(<p key={start}>{lines.slice(start, position).join('\n')}</p>)
      continue
    }
    const title = line.match(heading)
    if (title) {
      // Scripts are sections within an existing report, below its page and section titles.
      const level = Math.min(6, title[1].length + 3)
      blocks.push(createElement('h' + level, { key: start, className: 'report-heading' },
        inline((title[2] || '').replace(/(?:^|[ \t]+)#+[ \t]*$/, ''))))
      continue
    }
    const first = line.match(listItem)
    if (first && depth < 12) {
      const ordered = /^\d/.test(first[2])
      const items: ReactNode[] = []
      let match = first
      while (true) {
        const label = match[2]
        const itemStart = position - 1
        const indent = match[1].length + label.length + match[3].length
        const itemLines = [match[4]]
        while (position < lines.length && lines[position].startsWith(' '.repeat(indent))) {
          itemLines.push(lines[position++].slice(indent))
        }
        items.push(<li key={itemStart}>{renderBlocks(itemLines, depth + 1)}</li>)
        const next = lines[position]?.match(listItem)
        if (!next || next[1] !== first[1] || listStyle(next[2]) !== listStyle(first[2])) break
        match = next
        position++
      }
      blocks.push(ordered ? <ol key={start} start={parseInt(first[2], 10)}>{items}</ol> : <ul key={start}>{items}</ul>)
      continue
    }
    while (position < lines.length && lines[position].trim() &&
      !heading.test(lines[position]) && !listItem.test(lines[position]) && !fence.test(lines[position])) position++
    blocks.push(<p key={start}>{inline(lines.slice(start, position).join('\n'))}</p>)
  }
  return blocks
}

export function ReportText({ text, language }: { text: string; language?: string }) {
  return <div className="report-text" lang={language}>{renderBlocks(text.split(/\r\n?|\n/))}</div>
}
