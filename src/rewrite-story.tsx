import { routeHref } from './site'
import { useEffect, useRef, useState } from 'react'
import { aiError, aiRequest, type ExtractedExperience } from './ai'
import { useTranslation } from './locale'
import { id, type Experience, type Language, type RoleStudy, type RoleTarget, type SourceDocument } from './model'
import type { Save } from './prepare'
import { findRoleStudy, replaceStudy, resumeRevision, sameRole, targetRole } from './profile-role'
import { projectWriterVersion, verifiedRecommendations } from './selected-story-generation'
import { reflowResumePoint, resumePointQuote, type ResumePoint } from './resume-points.mjs'

type Props = {
  original:Experience; point:ResumePoint; target:RoleTarget; source:SourceDocument; study?:RoleStudy
  language:Language; available:boolean; save:Save; onSaved:(id:string) => void
}

export function RewriteStory({original,point,target,source,study,language,available,save,onSaved}:Props) {
  const t = useTranslation()
  const [facts,setFacts] = useState(original.candidateFacts ?? '')
  const [running,setRunning] = useState(false)
  const [message,setMessage] = useState('')
  const request = useRef<AbortController | null>(null)
  const latestSave = useRef(save)
  latestSave.current = save
  useEffect(() => () => { request.current?.abort() }, [])
  async function rewrite() {
    if (!available || request.current) return
    const controller = new AbortController()
    request.current = controller
    setRunning(true)
    setMessage('')
    try {
      const candidateFacts = facts.trim()
      const focus = original.evidence && resumePointQuote(point, original.evidence.quote)
      const result = await aiRequest<{experiences:ExtractedExperience[]}>('profile/extract',language,{
        company:target.company, role:target.role, jd:target.jd, text:source.text, format:'star', rewriteSelectedPoint:true,
        competencies:study?.competencies.map(row=>row.name) ?? [], selectedPoints:[{start:point.start,end:point.end}],
        ...(focus && {rewriteFocus:focus.quote}),
        ...(candidateFacts && {candidateFacts}),
      }, true, controller.signal)
      controller.signal.throwIfAborted()
      const [written] = verifiedRecommendations(result.experiences,[point])
      if (!written) throw new Error('source_mismatch')
      const {quote,sourceStart:start,sourceEnd:end,...content} = written
      const newId = id()
      let attached = false
      const saved = await latestSave.current(current => {
        const active = targetRole(current)
        if (controller.signal.aborted || current.settings.reportLanguage !== language || !active || !sameRole(active,target) ||
          current.profile.sourceId !== source.id || !current.sources.some(row => row.id === source.id && row.text === source.text) ||
          !current.profile.experiences.some(row => row.id === original.id && row.evidence?.sourceId === source.id)) return current
        const savedStudy = findRoleStudy(current,target,language) ?? {
          ...target, id:id(), language, portraitSourceId:source.id, portraitSourceRevision:resumeRevision(source.text),
          competencies:[], storyIds:[], behavioral:[],
        }
        const copy:Experience = {...content,id:newId,roleStudyId:savedStudy.id,generatedLanguage:language,
          writerVersion:projectWriterVersion,rewrittenFromId:original.id,...(candidateFacts && {candidateFacts}),
          evidence:{sourceId:source.id,quote,start,end}}
        // Editing a single archive item must not replace the other ranked projects.
        // Saved preparation and behavioral answers still reference the original record.
        const updated = replaceStudy(current,{...savedStudy, storyIds:savedStudy.storyIds.map(key=>key===original.id ? newId : key)})
        attached = true
        return {...updated,profile:{...updated.profile,experiences:[...updated.profile.experiences,copy]}}
      }, 'wait')
      controller.signal.throwIfAborted()
      if (!saved || !attached) throw new Error('save_failed')
      onSaved(newId)
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error && error.message === 'save_failed'
        ? '未保存新稿，请重试。 / Could not save the new draft. Try again.' : aiError(error))
    } finally {
      if (!controller.signal.aborted) setRunning(false)
      request.current = null
    }
  }
  if (!available) return <a className="button" href={routeHref('/settings#ai-connection')}>{t('连接 AI，重写这条经历 / Connect AI to rewrite this story')}</a>
  return <details className="form">
    <summary>{t('从这条简历要点重新深挖 / Rewrite from this résumé point')}</summary>
    <blockquote>{reflowResumePoint(point.text)}</blockquote>
    <label>{t('补充你记得的细节（选填） / Details you remember (optional)')}
      <textarea rows={2} maxLength={2400} disabled={running} value={facts} onChange={event=>setFacts(event.target.value)}/>
    </label>
    <div className="actions"><button type="button" disabled={running} onClick={()=>void rewrite()}>
      {t(running ? '正在撰写… / Writing…' : '生成新稿，保留原稿 / Generate and keep the original')}</button></div>
    {message && <p className="notice error" role="alert">{t(message)}</p>}
  </details>
}
