import { useTranslation, type Message } from './locale'
import { maxText } from './import'
import type { Interview, RoleTarget } from './model'
import { useState } from 'react'
import { sampleTarget } from './sample-roles'
import { useSampleMode } from './material-settings'
import { TextInput } from './ui'

const rounds = ['1面', '2面', '3面', '4面']
const panels = ['业务面', 'HR面']
const mapRound = (value: string) => {
  const match = /^(?:第\s*)?([1-4一二三四])\s*(?:轮|面)(?:面试)?$/u.exec(value.trim())
  if (match) return (/\d/.test(match[1]) ? match[1] : '一二三四'.indexOf(match[1]) + 1) + '面'
  const en = /^round ([1-4])$/i.exec(value.trim())
  return en ? en[1] + '面' : value
}
const mapPanel = (value: string) => /^(业务|业务面试|business interview)$/i.test(value.trim()) ? '业务面'
  : /^(hr|hr 面|hr面试|hr interview)$/i.test(value.trim()) ? 'HR面' : value
export function interviewFieldLabel(value: string, field: 'round' | 'interviewerRole', t: (s: Message) => string) {
  if (field === 'round') {
    const n = rounds.indexOf(mapRound(value)) + 1
    return n ? t([n + ' 面', 'Round ' + n]) : value
  }
  return mapPanel(value) === '业务面' ? t('业务面 / Business interview') : mapPanel(value) === 'HR面' ? t('HR 面 / HR interview') : value
}

export function readInterviewFields(form: HTMLFormElement) {
  const fields = new FormData(form)
  const field = (name: string) => String(fields.get(name) ?? '').trim()
  return { company: field('company'), role: field('role'), jd: field('jd'), round: field('round'),
    interviewerRole: field('interviewerRole'), date: field('date') }
}

export function InterviewFields({ initial, date, exampleTarget, savedTarget }: { initial?: Interview; date?: string; exampleTarget?: RoleTarget; savedTarget?: RoleTarget }) {
  const t = useTranslation()
  const sample = useSampleMode()
  const [input, change] = useState(() => {
    const record = initial ?? savedTarget ?? (sample ? exampleTarget ?? sampleTarget : undefined)
    return { company: record?.company ?? '', role: record?.role ?? '', jd: record?.jd ?? '' }
  })
  function update(field: 'company' | 'role' | 'jd', value: string) {
    change(previous => ({ ...previous, [field]: value }))
  }
  return <>
    <div className="grid">
      <label>{t('公司 / Company')}<TextInput name="company" maxLength={200} required value={input.company} onChange={e => update('company', e.target.value)} /></label>
      <label>{t('岗位 / Role')}<TextInput name="role" maxLength={200} required value={input.role} onChange={e => update('role', e.target.value)} /></label>
      {(['round','interviewerRole'] as const).map(field => {
        const list = field === 'round' ? rounds : panels
        const defaultValue = !initial && sample ? (field === 'round' ? '1面' : '业务面') : ''
        const existing = (field === 'round' ? mapRound : mapPanel)(initial?.[field] ?? defaultValue)
        return <label key={field}>{field === 'round' ? t('轮次（选填） / Round (optional)') : t('面试官角色（选填） / Interviewer role (optional)')}
          <select name={field} defaultValue={existing}><option value="">{t('暂未确定 / Not set')}</option>
            {(existing && !list.includes(existing) ? [...list, existing] : list).map(value =>
              <option key={value} value={value}>{interviewFieldLabel(value, field, t)}</option>)}
          </select></label>
      })}
      <label>{t('日期（选填） / Date (optional)')}<TextInput name="date" type="date" defaultValue={initial?.date ?? date} /></label>
    </div>
    <label>{t('职位描述（JD，必填） / Job description (required)')}<textarea name="jd" required maxLength={maxText} rows={4} value={input.jd} onChange={e => {
      const value = e.currentTarget.value
      e.currentTarget.setCustomValidity(value.length && !value.trim() ? t('请填写职位描述。 / Enter a job description.') : '')
      update('jd', value)
    }}/></label>
  </>
}
