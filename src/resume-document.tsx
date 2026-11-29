import { useMemo, type RefObject } from 'react'
import { useTranslation } from './locale'
import { resumeSectionHeading } from './resume-points.mjs'
import './resume-reader.css'

const isSectionHeading = (line:string) => Boolean(resumeSectionHeading(line)) ||
  /^(?:个人总结|技能与证书|获奖情况|实践活动|leadership(?: & activities)?|activities|awards & achievements|certification|internship)\s*[:：]?$/iu.test(line)
const entryHeading = /^(?:项目[一二三四五六七八九十\d]+(?:[　\s：:、]|$)|[^。；;！？!?]{1,55}[｜|][^。；;！？!?]{1,75}$)/u
const documentLines = (text:string) => text.split(/\r\n|[\r\n\f]/u)

export function ResumeJump({text, pane, beforeJump}: {
  text:string; pane:RefObject<HTMLDivElement | null>; beforeJump?:()=>void
}) {
  const t = useTranslation()
  const stops = useMemo(() => documentLines(text).flatMap((line,index) =>
    isSectionHeading(line) || index > 0 && entryHeading.test(line) ? [{line,index}] : []), [text])
  if (stops.length < 2) return null
  const label = t('跳至简历段落 / Jump to a résumé section')
  return <select className="resume-jump" aria-label={label} defaultValue="" onChange={event => {
    const index = Number(event.currentTarget.value)
    event.currentTarget.value = ''
    beforeJump?.()
    requestAnimationFrame(() => {
      const view = pane.current
      const heading = view?.querySelector<HTMLElement>('[data-resume-line="' + index + '"]')
      if (view && heading) {
        view.scrollTop += heading.getBoundingClientRect().top - view.getBoundingClientRect().top - 10
        heading.focus({preventScroll:true})
      }
    })
  }}>
    <option value="" disabled>{label}</option>
    {stops.map(({line,index}) => <option key={index} value={index}>{line}</option>)}
  </select>
}

export function ResumeDocument({text}: {text:string}) {
  const t = useTranslation()
  const lines = useMemo(() => documentLines(text), [text])
  return <article className="resume-plain-text" aria-label={t('简历正文 / Résumé document')}>
    {lines.map((line,index) => <div key={index} data-resume-line={index} tabIndex={-1}>
      {line || <br/>}</div>)}
  </article>
}
