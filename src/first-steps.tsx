import { routeHref } from './site'
import { interviewName } from './sample-identity'
import { useLayoutEffect, useRef, useState } from 'react'
import { BookOpen, BriefcaseBusiness, FileText, Mic, Pencil, Plus, Settings2 } from 'lucide-react'
import { findRoleStudy, isBundledSampleInterviewId, otherRoleTargets, sameRole, targetRole } from './profile-role'
import { profileAddress } from './profile-shortcuts'
export { targetRole } from './profile-role'
import { id, type LocalData, type RoleTarget } from './model'
import { sampleTarget, isRetiredSampleRole, sampleRoleIdForTarget } from './sample-roles'
import { ensureSampleInterview } from './sample-workspace'
import { resumeCatalog, sampleRoleIdForSource, selectSampleRole } from './resume-catalog'
import { useSampleMode } from './material-settings'
import type { Save } from './prepare'
import { useTranslation } from './locale'

export function hasResume(data: LocalData) {
  return data.sources.some(source => source.id === data.profile.sourceId && source.text.trim()) || data.profile.experiences.length > 0
}

export function FirstSteps({ data, available }: { data: LocalData; available: boolean }) {
  const t = useTranslation()
  const target = targetRole(data)
  const steps = [
    { title: t('填写简历或经历 / Add a résumé or experience'), detail: t('上传 PDF、Word，粘贴文字，或先记一段项目经历。 / Upload a PDF or Word file, paste text, or add a project.'), done: hasResume(data), href: '/profile?from=guide#resume' },
    { title: t('添加目标岗位 / Add a target role'), detail: target?.jd?.trim() ? interviewName(target, 'role', t) : t('填写岗位名称，粘贴招聘信息中的职责和要求。 / Enter the role and paste its responsibilities and requirements.'), done: Boolean(target?.jd?.trim()), href: '/profile?from=guide' + (target && !target.jd?.trim() ? '#edit-target-role' : '#target-role') },
    { title: t('配置 API / Connect your API'), detail: t('选择服务商和模型，填写 API Key，保存并测试连接。 / Choose a provider and model, enter your API key, save and test the connection.'), done: available, href: '/settings?from=guide#ai-connection' },
    { title: t('开始第一场练习 / Start your first practice'), detail: t('用目标岗位练 5 道题，回看每道题的反馈。 / Practise five questions for your role, then review each answer.'), done: data.interviews.some(i => i.simulation), href: '/mock?from=guide' },
  ]
  return <div className="setup-steps">{steps.map((step,index)=>
    <a href={routeHref(step.href)} key={step.href} className={step.done ? 'step-complete' : ''}>
      <span aria-hidden="true">{step.done ? '✓' : index+1}</span>
      <div><strong>{step.title}</strong><small>{step.detail}</small></div>
      <em>{step.done ? t('已完成 / Done') : '↗'}</em>
    </a>)}</div>
}

type RoleEditor = { interviewId?: string; editingCustom?: boolean; initial: RoleTarget }

export function TargetRoleForm({ data, save, available, fragment, newRoleRequest, onFinish }: {
  data: LocalData; save: Save; available: boolean; fragment?: string; newRoleRequest?: number; onFinish?: () => void
}) {
  const t = useTranslation()
  const sample = useSampleMode()
  const interviews = data.interviews.filter(item => !item.simulation && item.role.trim() && !isRetiredSampleRole(item))
  const options = sample ? resumeCatalog.flatMap(entry => {
    const room = interviews.find(item => item.id === entry.interviewId && sampleRoleIdForTarget(item) === item.id)
    return room ? [{ room, label: interviewName(room, 'role', t) + ' · ' + t(entry.name) }] : []
  }) : interviews.map(room => ({room, label:[interviewName(room, 'company', t), interviewName(room, 'role', t), room.round].filter(Boolean).join(' · ')}))
  const active = targetRole(data)
  const pairedRoleId = sample && !active && sampleRoleIdForSource(data.sources.find(row => row.id === data.profile.sourceId))
  const target = sample && !active
    ? options.find(({room}) => room.id === pairedRoleId)?.room ?? options[0]?.room : active
  const chosen = interviews.find(item => item === target)
  const hasJD = Boolean(target?.jd?.trim())
  const factory = sample && isBundledSampleInterviewId(chosen?.id)
  const custom = !sample && data.profile.target && !isRetiredSampleRole(data.profile.target) ? data.profile.target : undefined
  const otherTargets = sample ? [] : otherRoleTargets(custom, data.profile.savedTargets ?? [])
  const needsStories = Boolean(target && hasJD && data.sources.some(source => source.id === data.profile.sourceId)
    && !findRoleStudy(data, target)?.storyIds.length)
  const [editor, setEditor] = useState<RoleEditor>()
  const [draft, setDraft] = useState<RoleTarget>()
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const roleInput = useRef<HTMLInputElement>(null)
  const jdInput = useRef<HTMLTextAreaElement>(null)
  const fields = draft ?? editor?.initial ?? (sample ? sampleTarget : { role:'', jd:'' })
  const selectedOption = sample ? options.find(({room}) => room === chosen)?.room.id : chosen?.id ?? 'custom'
  function openEditor(next: RoleEditor) { setFailed(false); setDraft(undefined); setEditor(next) }
  function close() { setFailed(false); setDraft(undefined); setEditor(undefined); onFinish?.() }
  function newTarget() { openEditor({ initial:sample && target ? target : { role:'', jd:'' } }) }
  function editTarget() {
    if (target) openEditor({ initial:target, interviewId:chosen?.id, editingCustom:!chosen })
  }
  useLayoutEffect(() => {
    if (fragment === '#new-target-role') openEditor({ initial:{ role:'', jd:'' } })
    if (fragment === '#edit-target-role') {
      if (target && (!factory || !hasJD)) editTarget()
      else if (!target) jdInput.current?.focus({ preventScroll:true })
    }
  }, [fragment, newRoleRequest])
  useLayoutEffect(() => {
    if (editor) {
      const focus = fragment === '#edit-target-role' || (editor.initial.role && !editor.initial.jd?.trim()) ? jdInput : roleInput
      focus.current?.focus({preventScroll:true})
    }
  }, [editor])
  function change(name: keyof RoleTarget, value: string) { setFailed(false); setDraft({ ...fields, [name]: value }) }
  async function saveTarget() {
    const company = fields.company?.trim()
    const next = { ...(company && {company}), role: fields.role.trim(), jd: fields.jd?.trim() ?? '' }
    if (!next.role || !next.jd || saving) return
    setSaving(true)
    try {
      const saved = await save(current => {
        if (editor?.interviewId) {
          const room = current.interviews.find(item => item.id === editor.interviewId)
          if (!room) throw new Error('interview_removed')
          return { ...current, interviews:current.interviews.map(item => item.id === room.id
            ? { ...item, ...next, company:company ?? '' } : item), profile:{ ...current.profile, targetInterviewId:room.id } }
        }
        const present = current.interviews.find(row => !row.simulation && !isRetiredSampleRole(row) && sameRole(row, next))
        if (!sample) {
          if (present && !editor?.editingCustom) return { ...current, profile:{ ...current.profile, targetInterviewId:present.id } }
          const savedTargets = otherRoleTargets(next, [...(current.profile.savedTargets ?? []),
            editor?.editingCustom ? undefined : current.profile.target])
          return { ...current, profile:{ ...current.profile, target:next, targetInterviewId:'custom', savedTargets } }
        }
        const caseId = sampleRoleIdForTarget(next)
        if (caseId) return selectSampleRole(ensureSampleInterview(current), caseId)
        if (present) return { ...current, profile: { ...current.profile, targetInterviewId: present.id } }
        const record = { id:id(), ...next, company:company ?? '', round:'1面', interviewerRole:'业务面', date:'', status:'pending' as const,
          prep:[], checklist:[], review:[], sourceIds:[] }
        return { ...current, interviews:[...current.interviews, record], profile:{ ...current.profile, targetInterviewId:record.id } }
      }, 'wait')
      if (saved) close()
      else setFailed(true)
    } catch { setFailed(true) }
    finally { setSaving(false) }
  }
  return <section id="target-role" className="card form profile-target profile-section" tabIndex={-1} aria-labelledby="edit-target-role">
    <div id="new-target-role" className="target-heading"><h2 id="edit-target-role">{t('我的目标岗位 / My target role')}</h2>
      {target && !editor && !sample && <button type="button" onClick={newTarget}><Plus size={16} aria-hidden="true"/>{t('添加目标岗位 / Add target role')}</button>}</div>
    {(options.length > 0 || otherTargets.length > 0) && <label>{t(sample ? '示例岗位 / Sample role' : '选择已保存的岗位 / Select a saved role')}
      <select value={editor ? '' : selectedOption ?? ''} disabled={saving} onChange={async event => {
        const selected = event.currentTarget.value
        if (!selected) return
        const remembered = selected.startsWith('saved:') && !options.some(({room}) => room.id === selected)
          ? otherTargets[Number(selected.slice(6))] : undefined
        if (await save(current => {
          if (sample) return selectSampleRole(current, selected)
          if (!remembered) return { ...current, profile:{ ...current.profile, targetInterviewId:selected } }
          const savedTargets = otherRoleTargets(remembered, [...(current.profile.savedTargets ?? []), current.profile.target])
          return { ...current, profile:{ ...current.profile, targetInterviewId:'custom', target:remembered, savedTargets } }
        }, 'wait')) close()
      }}>
        {editor && <option value="" disabled hidden>{t('正在填写岗位信息 / Editing a role')}</option>}
        {sample && !editor && !selectedOption && <option value="" disabled hidden>{target
          ? t('当前岗位 / Current role') + ' · ' + interviewName(target, 'role', t)
          : t('选择示例岗位 / Choose a sample role')}</option>}
        {options.map(({room, label}) => <option key={room.id} value={room.id}>{label}</option>)}
        {custom && <option value="custom">{[custom.company, custom.role].filter(Boolean).join(' · ')}</option>}
        {otherTargets.map((row,index)=><option key={'saved:'+index} value={'saved:'+index}>{[row.company,row.role].filter(Boolean).join(' · ')}</option>)}
      </select></label>}
    {target && !editor ? <>
      <div className="target-summary"><BriefcaseBusiness aria-hidden="true" size={23}/><div>
        {target.company && <small>{interviewName(target, 'company', t)}</small>}<strong>{interviewName(target, 'role', t)}</strong></div>
        {(!factory || !hasJD) && <button type="button" className={hasJD ? undefined : 'primary'} onClick={editTarget}><Pencil size={15} aria-hidden="true"/>{t(hasJD ? '编辑目标岗位 / Edit target role' : '补充职位描述 / Add job description')}</button>}</div>
      {hasJD ? <details className="role-jd"><summary>{t('查看职位描述 / View job description')}</summary><p className="preserve">{target.jd}</p></details>
        : <p className="meta">{t('这个岗位还缺职位描述。粘贴招聘信息中的职责和要求后，就能按岗位准备经历。 / This role needs a job description. Add its responsibilities and requirements to prepare matching stories.')}</p>}
      {hasJD && <div className="actions target-role-actions">
        {needsStories && <a className="target-prepare" href={profileAddress('#experiences')}><BookOpen size={18} aria-hidden="true"/>{t('整理岗位匹配经历 / Prepare stories for this role')}</a>}
        {chosen && <a className={needsStories ? undefined : 'target-prepare'} href={routeHref('/interviews/' + chosen.id + '/prepare')}><FileText size={18} aria-hidden="true"/>{t('准备这场面试 / Prepare for this interview')}</a>}
        <a href={routeHref(available || sample ? chosen ? '/mock?interview='+encodeURIComponent(chosen.id) : '/mock?from=guide' : '/settings?from=guide#ai-connection')}>
          {available || sample ? <Mic size={18} aria-hidden="true"/> : <Settings2 size={18} aria-hidden="true"/>}
          {t(available || sample ? '用此岗位模拟面试 / Start a mock interview for this role' : '设置 AI 连接 / Set up AI connection')}</a>
        {sample && chosen && <button type="button" onClick={newTarget}>{t('另设目标岗位 / Set another target role')}</button>}
      </div>}</> : <form className="form" onSubmit={async event => { event.preventDefault(); await saveTarget() }}>
      {(sample || editor?.interviewId || editor?.initial.company) && <label>{t('公司（可选） / Company (optional)')}<input disabled={saving} maxLength={200} value={fields.company ?? ''} onChange={event => change('company', event.target.value)}/></label>}
      <label>{t('想申请什么岗位？ / Which role are you aiming for?')}<input ref={roleInput} name="role" required disabled={saving} maxLength={200} value={fields.role} onChange={event => change('role', event.target.value)}/></label>
      <label>{t('职位描述（必填） / Job description (required)')}<textarea name="jd" ref={jdInput} required rows={4} disabled={saving} maxLength={100000} value={fields.jd ?? ''}
        placeholder={t('粘贴招聘信息中的岗位职责和任职要求 / Paste the responsibilities and requirements from the job posting')}
        onChange={event => change('jd', event.target.value)}/></label>
      {failed && <p className="error" role="alert">{t('岗位保存失败，请重试。 / Could not save this role. Try again.')}</p>}
      <div className="actions"><button className="primary" disabled={saving || !fields.role.trim() || !fields.jd?.trim()}>{t('保存目标岗位 / Save target role')}</button>
        {editor && target && <button type="button" disabled={saving} onClick={close}>{t('取消 / Cancel')}</button>}</div>
    </form>}
  </section>
}
