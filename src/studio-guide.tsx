import { routeHref } from './site'
import { BookOpen, ChevronDown, ClipboardCheck, Compass, FileText, Mic } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from './locale'
import { useSampleMode } from './material-settings'
import type { LocalData } from './model'
import type { Save } from './prepare'
import { isBundledSampleInterviewId } from './profile-role'
import { isRetiredSampleInterview, resumeDestination } from './workspace-navigation'
import { PracticePaths } from './practice-paths'

const goals = {
  profile: { label: '编辑档案 / Edit profile', hint: '先整理经历，再准备面试。 / Build your stories first.', icon: FileText },
  prepare: { label: '准备面试 / Prepare', hint: '用经历练习岗位追问。 / Practise role questions.', icon: BookOpen },
  mock: { label: '模拟面试 / Mock', hint: '开口练一场模拟面试。 / Rehearse out loud.', icon: Mic },
  review: { label: '复盘面试 / Review', hint: '回看问答，改进下一次回答。 / Revisit your answers.', icon: ClipboardCheck },
} as const
type Goal = keyof typeof goals

export function StudioGuide({ data, save }: { data: LocalData; save: Save }) {
  const t = useTranslation()
  const sampleMode = useSampleMode()
  const [open, setOpen] = useState(!data.settings.guideDismissed)
  const [goal, setGoal] = useState<Goal>('profile')
  const interviews = data.interviews.filter(item => !item.simulation && !isBundledSampleInterviewId(item.id) && !isRetiredSampleInterview(item))
  const interview = interviews.find(item => item.id === data.profile.targetInterviewId) ?? interviews.at(-1)

  function destination(key: Goal) {
    if (key === 'profile' || key === 'mock') return '/' + key + '?from=guide'
    const remembered = resumeDestination(sampleMode, key, interviews, data.profile.targetInterviewId)
    if (remembered.startsWith('/interviews/')) return remembered
    return interview ? '/interviews/' + encodeURIComponent(interview.id) + '/' + key : '/#create-interview'
  }

  function toggleGuide() {
    setOpen(!open)
    void save(current => ({ ...current, settings: { ...current.settings, guideDismissed: open } }))
  }

  return <section className="home-onboarding" aria-label={t('新手引导 / Getting started')}>
    <div className="studio-guide">
      <button className="guide-toggle" type="button" aria-expanded={open} aria-controls="studio-guide-options studio-guide-materials"
        aria-label={t(open ? '收起新手引导 / Collapse getting started' : '展开新手引导 / Expand getting started')} onClick={toggleGuide}>
        <Compass size={18} aria-hidden="true"/>{t('新手引导 / Getting started')}<ChevronDown size={14} aria-hidden="true"/>
      </button>
      {open && <div id="studio-guide-options">
        <nav className="guide-shortcuts" aria-label={t('新手引导 / Getting started')} onMouseLeave={() => setGoal('profile')}>
          {(Object.keys(goals) as Goal[]).map(key => {
            const { icon: Icon, label } = goals[key]
            return <a key={key} href={routeHref(destination(key))} data-preview={goal === key || undefined}
              onMouseEnter={() => setGoal(key)} onFocus={() => setGoal(key)} onBlur={() => setGoal('profile')}>
              <Icon size={15} strokeWidth={1.7} aria-hidden="true"/>{t(label)}
            </a>
          })}
        </nav>
        <p className="guide-caption">{t(goals[goal].hint)}</p>
      </div>}
    </div>
    {open && <div id="studio-guide-materials"><PracticePaths/></div>}
  </section>
}
