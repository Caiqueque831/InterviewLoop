import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ExperienceContent, Language } from './model'
import { useTranslation } from './locale'
import { ReportText } from './report-text'

export function StoryContent({ story, display = text => text, showQuestion = true, language }: {
  story: ExperienceContent; display?: (text: string) => string; showQuestion?: boolean; language?: Language
}) {
  const t = useTranslation()
  return <>
    {showQuestion && story.question && <h4 className="story-question">{display(story.question)}</h4>}
    {story.detail && <ReportText text={display(story.detail)} language={language}/>}
    {!!story.followUps?.length && <details className="story-follow-ups">
      <summary>{t('面试官可能追问 / Possible follow-up questions')} · {story.followUps.length}</summary>
      {story.followUps.map((probe, index) => <div key={index}>
        <h5>{display(probe.question)}</h5><ReportText text={display(probe.answer)} language={language}/></div>)}
    </details>}
    {!!story.missing?.length && <details><summary>{t('练习前待补充的事实 / Facts to confirm before practice')}</summary>
      <ul>{story.missing.map((fact, index) => <li key={index}>{display(fact)}</li>)}</ul>
    </details>}
  </>
}

export function ProfileStoryCard({ id, story, metadata, competencies, children }: {
  id: string; story: ExperienceContent; metadata: string; competencies: ReactNode; children: ReactNode
}) {
  const t = useTranslation()
  const excerpt = story.detail.trim().split(/\r?\n/u)[0]
  const preview = story.question || (excerpt.length > 100 ? excerpt.slice(0, 100) + '…' : excerpt)
  return <details className="profile-story-card" id={'experience-' + id}>
    <summary className="profile-story-summary">
      <span className="profile-story-copy">
        <span className="profile-story-meta">{metadata}</span>
        <strong className="profile-story-title">{story.title}</strong>
        {preview && <span className="profile-story-preview">{preview}</span>}
        {competencies}
      </span>
      <span className="profile-story-toggle">
        <span className="when-closed">{t('展开 / Expand')}</span><span className="when-open">{t('收起 / Collapse')}</span>
        <ChevronDown size={17} aria-hidden="true"/>
      </span>
    </summary>
    <div className="profile-story-body">{children}</div>
  </details>
}
