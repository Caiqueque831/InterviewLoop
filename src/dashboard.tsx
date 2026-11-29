import { routeHref } from './site'
import { interviewName } from './sample-identity'
import { isRetiredSampleInterview, projectCasesAnchor } from './workspace-navigation'
import { useSampleMode } from './material-settings'
import { carryPreparedStudies, isBundledSampleInterviewId, sampleInterviewId, storiesForRole, targetRole } from './profile-role'
import { StudioGuide } from './studio-guide'
import { ArrowRight, ArrowUpRight, CalendarDays, CircleCheck, Clock3, NotebookPen, Pause, Play, Plus } from 'lucide-react'
import { CompanionPortrait } from './companion'
import { DashboardRadar } from './skill-radar'
import { PauseButton } from './pause-button'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { dashboardCopy as copy } from './copy'
import { InterviewFields, readInterviewFields } from './interview-fields'
import { statusLabels } from './labels'
import { useTranslation } from './locale'
import { calendarDateKey, id, type Interview, type LocalData } from './model'
import type { Save } from './prepare'
import { Button } from './ui'
import './dashboard.css'

function localDateKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

function interviewDate(value: string, locale: string) {
  if (!calendarDateKey(value)) return value
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value))
}

function interviewRoute(item: Interview) {
  if (item.simulation) return '/mock?report=' + encodeURIComponent(item.id)
  const review = item.status === 'reviewPending' || item.status === 'reviewed'
  return '/interviews/' + item.id + (review ? '/review' : '/prepare')
}

const encouragements = [
  'I want it, I got it',
  'Your next answer starts here.',
  'You have a story worth telling.',
  'Take a breath. You’re ready.',
]

function StudioEncouragement() {
  const t = useTranslation()
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(() =>
    typeof window === 'undefined' || !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const onPreference = () => { if (motion?.matches) setPlaying(false) }
    motion?.addEventListener('change', onPreference)
    return () => motion?.removeEventListener('change', onPreference)
  }, [])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(current => (current + 1) % encouragements.length)
    }, 10000)
    return () => window.clearInterval(timer)
  }, [playing])

  const control = playing ? t('暂停激励语轮换 / Pause rotating quotes') : t('播放激励语 / Play rotating quotes')
  const ControlIcon = playing ? Pause : Play
  return <div className="studio-encouragement">
    <span className="studio-quote-mark" aria-hidden="true">“</span>
    <p lang="en">{encouragements[index]}</p>
    <button type="button" aria-label={control} title={control} onClick={() => setPlaying(!playing)}>
      <ControlIcon size={14} aria-hidden="true" />
    </button>
  </div>
}

export function Dashboard({ data, save, navigate, onCreated }: {
  data: LocalData; save: Save; navigate: (path: string) => void; onCreated: () => void
}) {
  const t = useTranslation()
  const language = data.settings.reportLanguage
  const locale = language === 'zh' ? 'zh-CN' : 'en'
  const [form, setForm] = useState(false)
  const [fromStories, setFromStories] = useState(false)
  const [formDate, setFormDate] = useState('')
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const openLinkedForm = () => {
      if (window.location?.hash === '#create-interview') {
        setForm(true)
        setFromStories(new URLSearchParams(window.location.search).get('from') === 'stories')
        formRef.current?.querySelector('input')?.focus()
      }
    }
    openLinkedForm()
    window.addEventListener('hashchange', openLinkedForm)
    return () => window.removeEventListener('hashchange', openLinkedForm)
  }, [])
  useEffect(() => {
    if (form) formRef.current?.querySelector('input')?.focus()
  }, [form])
  const sampleMode = useSampleMode()
  const interviews = sampleMode ? data.interviews.filter(item => isBundledSampleInterviewId(item.id) && !item.simulation)
    : data.interviews.filter(item => !isRetiredSampleInterview(item))
  const selectedSample = sampleMode ? interviews.find(item => item.id === data.profile.targetInterviewId)
    ?? interviews.find(item => item.id === sampleInterviewId) ?? interviews[0] : undefined
  const newestFirst = [...interviews].reverse()
  const now = new Date()
  const today = localDateKey(now)
  const active = newestFirst.filter(item => item.status === 'pending' || item.status === 'preparing')
  const scheduled = active.filter(item => item.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0]
  const focus = selectedSample ?? scheduled ?? newestFirst.find(item => item.status === 'reviewPending') ?? active.find(item => !item.date)
  const savedTarget = fromStories ? targetRole(data) : undefined
  function openForm(date: string) {
    setFromStories(false)
    setFormDate(date)
    setForm(true)
  }

  function closeForm() {
    setForm(false)
    setFromStories(false)
    setFormDate('')
    setFormError('')
    if (window.location?.hash === '#create-interview') {
      const search = new URLSearchParams(window.location.search)
      if (search.get('from') === 'stories') search.delete('from')
      window.history.replaceState(window.history.state, '', window.location.pathname + (search.size ? '?' + search : ''))
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const interview: Interview = {
      id: id(), ...readInterviewFields(event.currentTarget),
      status: 'pending', sourceIds: [], prep: [], checklist: [], review: [],
    }
    if (!interview.company || !interview.role || !interview.jd) {
      setFormError('请填写公司、岗位和职位描述。 / Enter a company, role and job description.')
      return
    }
    setSubmitting(true)
    let destination = '/profile#resume'
    const saved = await save(current => {
      const next = savedTarget ? carryPreparedStudies(current, interview) : current
      if (savedTarget && interview.role === savedTarget.role && interview.jd === savedTarget.jd
        && (!savedTarget.company || interview.company === savedTarget.company) && storiesForRole(next, interview, sampleMode).length) {
        destination = '/interviews/' + encodeURIComponent(interview.id) + '/prepare#' + projectCasesAnchor
      } else if (next.sources.some(source => source.id === next.profile.sourceId && source.text.trim())) {
        destination = '/profile#experiences'
      }
      return { ...next, profile: { ...next.profile, targetInterviewId: interview.id }, interviews: [...next.interviews, interview] }
    }, 'wait')
    setSubmitting(false)
    if (saved) {
      onCreated()
      navigate(destination)
    }
  }

  const createButton = <Button id="create-interview" variant="primary" type="button" className="studio-create" icon={Plus}
    aria-controls="new-interview" aria-expanded={form} onClick={() => openForm('')}>{t(copy.create)}</Button>

  return <div className="dashboard">
    <header className="journal-heading">
      <div className="studio-heading-title">
        <h1>{t(copy.title)}</h1>
        <time dateTime={today}>{new Intl.DateTimeFormat(locale, {weekday: 'long', month: 'long', day: 'numeric'}).format(now)}</time>
      </div>
      <StudioEncouragement />
      <div className="actions studio-entry-actions">
        {!form && createButton}</div>
    </header>
    <StudioGuide data={data} save={save} />
    {form && <form key={formDate + (savedTarget ? '-stories' : '')} ref={formRef} id="new-interview" className="card form dashboard-form" onSubmit={create}>
      <h2 id="create-interview" tabIndex={-1}>{t(copy.create)}</h2>
      <InterviewFields date={formDate} exampleTarget={selectedSample} savedTarget={savedTarget}/>
      {formError && <p className="notice error" role="alert">{t(formError)}</p>}
      <div className="actions"><Button variant="primary" loading={submitting}>
        {submitting ? t('正在保存 / Saving') : t('保存并准备 / Save and prepare')}</Button>
        <Button type="button" onClick={closeForm}>{t('取消 / Cancel')}</Button></div>
    </form>}
    <div className="studio-opening">
      <section className="studio-scene" aria-labelledby="focus-title">
        <div className="studio-art">
          <CompanionPortrait gender={data.settings.companionGender} />
        </div>
        <div className="studio-scene-body">
          <div className="studio-context">{focus ? <CalendarDays aria-hidden="true" /> : <NotebookPen aria-hidden="true" />}
            <span>{focus ? (focus === scheduled ? t(copy.next) : t(statusLabels[focus.status])) : t('面试准备 / Interview prep')}</span>
          </div>
          <h2 id="focus-title">{focus ? interviewName(focus, 'role', t) : (interviews.length ? t('准备下一场面试 / Plan your next interview') : t(copy.noInterviews))}</h2>
          {focus ? <>
            <p className="studio-company">{[interviewName(focus, 'company', t), focus.round].filter(Boolean).join(' · ')}</p>
            <p className="studio-meta">{[interviewDate(focus.date, locale) || t(copy.undated), focus.interviewerRole].filter(Boolean).join(' · ')}</p>
          </> : <p className="studio-intro">{t(copy.emptyHelp)}</p>}
          <div className="studio-actions">
            {focus ? <button className="studio-main-action" type="button" onClick={() => navigate(interviewRoute(focus))}>
              {focus.status === 'reviewPending' ? t(copy.review) : focus.status === 'reviewed' ? t('查看复盘 / View review') : t('继续准备 / Continue preparation')} <ArrowRight aria-hidden="true" />
            </button> : null}
            <PauseButton />
          </div>
        </div>
        {focus && focus.prep.length > 0 && <div className="studio-checklist">
          <CircleCheck aria-hidden="true" />
          <span>{t('已整理的准备题 / Practice questions saved')} · {focus.prep.length}</span>
        </div>}
      </section>
      <div className="studio-radar"><DashboardRadar data={{ ...data, interviews: selectedSample ? [selectedSample] : interviews }} /></div>
    </div>
    <div className="studio-planner">
      <WeekSchedule now={now} active={active} locale={locale} navigate={navigate} openForm={form ? undefined : openForm} />
      <InterviewHistory interviews={newestFirst} locale={locale} navigate={navigate} />
    </div>
  </div>
}

function WeekSchedule({ now, active, locale, navigate, openForm }: {
  now: Date; active: Interview[]; locale: string; navigate: (route: string) => void; openForm?: (date: string) => void
}) {
  const t = useTranslation()
  const [selectedKey, setSelectedKey] = useState('')
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  const shortDate = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' })
  const days = Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
    const key = localDateKey(date)
    return { key, date, items: active.filter(item => item.date === key) }
  })
  const maximum = Math.max(1, ...days.map(day => day.items.length))
  const selected = days.find(day => day.key === selectedKey)
  const total = days.reduce((sum, day) => sum + day.items.length, 0)
  return <section className="week-schedule" aria-labelledby="week-title">
    <header className="week-heading">
      <div className="studio-section-title"><span className="studio-section-icon violet"><CalendarDays aria-hidden="true" /></span>
        <div><h2 id="week-title">{t('近七天排期 / Next seven days')}</h2>
          <p>{shortDate.format(days[0].date)} – {shortDate.format(days[6].date)}</p></div>
      </div>
      <span className="week-total"><strong>{total}</strong> {t('场面试 / scheduled')}</span>
    </header>
    <div className="week-days" role="group" aria-labelledby="week-title">
      {days.map(({ key, date, items }, index) => {
        const count = items.length
        return <button key={key} className="week-day" type="button" aria-pressed={key === selectedKey} aria-controls="week-detail"
          aria-label={interviewDate(key, locale) + ' · ' + count + ' ' + t('场面试 / scheduled')}
          onClick={() => setSelectedKey(selectedKey === key ? '' : key)}>
          <span className="week-weekday">{index === 0 ? t('今天 / Today') : weekday.format(date)}</span>
          <time dateTime={key}>{date.getDate()}</time>
          <span className="week-plot" aria-hidden="true">
            <span className="week-count">{count}</span>
            <span className="week-bar" style={{height: (count / maximum * 27) + 'px'}} />
          </span>
        </button>
      })}
    </div>
    <div id="week-detail" className="week-detail" aria-live="polite">
      {selected ? <>
        <p>{shortDate.format(selected.date)} · {selected.items.length
          ? t('面试安排 / Interviews') : t('尚无面试安排 / No interviews scheduled')}</p>
        {selected.items.length > 0 && <ul>{selected.items.map(item => <li key={item.id}>
          <button className="journal-action" type="button" onClick={() => navigate(interviewRoute(item))}>
            {[interviewName(item, 'company', t), interviewName(item, 'role', t), item.round].filter(Boolean).join(' · ')}
          </button>
        </li>)}</ul>}
        {openForm && <button type="button" className="journal-action week-add" onClick={() => openForm(selected.key)}>
          {t('在这天新建面试 / Add interview on this date')}
        </button>}
      </> : <p>{total || !openForm ? t('选择日期，查看当天的面试。 / Select a date to see its interviews.')
        : t('未来七天暂无排期，可选择日期安排面试。 / Select a date to schedule an interview.')}</p>}
    </div>
  </section>
}

function InterviewHistory({ interviews, locale, navigate }: {
  interviews: Interview[]; locale: string; navigate: (path: string) => void
}) {
  const t = useTranslation()
  const [expanded, setExpanded] = useState(false)
  return <section className="journal-history" aria-labelledby="history-title">
    <div className="studio-section-title">
      <span className="studio-section-icon peach"><Clock3 aria-hidden="true" /></span>
      <h2 id="history-title">{t(copy.recent)}</h2>
    </div>
    {interviews.length ? <ul id="history-records">
      {(expanded ? interviews : interviews.slice(0, 4)).map(item => {
        const path = interviewRoute(item)
        return <li key={item.id}>
          <a className="interview-line" href={routeHref(path)} onClick={event => {
            if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return
            event.preventDefault()
            navigate(path)
          }}>
            <strong className="entry-role">{interviewName(item, 'role', t)}</strong>
            <span className={'entry-state state-' + item.status}>{t(statusLabels[item.status])}</span>
            <span className="entry-company">{[interviewName(item, 'company', t), item.round].filter(Boolean).join(' · ')}</span>
            <span className="entry-date">{interviewDate(item.date, locale) || t(copy.undated)} <ArrowUpRight aria-hidden="true" /></span>
          </a>
        </li>
      })}
    </ul> : <p className="history-empty">{t('新建的面试和已完成的模拟面试会出现在这里。 / Your interviews and completed practice sessions will appear here.')}</p>}
    {interviews.length > 4 && <button className="journal-action" type="button" aria-controls="history-records"
      aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? t('收起记录 / Show fewer records') : t(['查看全部 ' + interviews.length + ' 场', 'View all ' + interviews.length + ' interviews'])}
    </button>}
  </section>
}
