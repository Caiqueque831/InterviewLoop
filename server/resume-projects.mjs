import { answerSkill } from './answer-skill.mjs'
import { reflowResumePoint, selectedResumePoints } from '../src/resume-points.mjs'
import { array, object, short } from './ai-schema.mjs'


export function behavioralSources(input) {
  if (typeof input.text !== 'string' || !input.text.trim()) return
  const points=selectedResumePoints(input.text,input.selectedPoints)
  if (!points) return
  if (!points.length) return {immediate:{sources:[]}}
  const draft=object({point:{type:'integer',minimum:1,maximum:points.length},title:short})
  return {
    schema:object({sources:array(draft,Math.min(20,points.length))}),
    modelInput:{points:points.map((p,i)=>({id:i+1,organization:p.organization,setting:p.setting,project:p.project,text:reflowResumePoint(p.text)}))},
    instructions:answerSkill('behavioral',{sourcePool:true})+' Build a pool of up to twenty distinct interview episodes for the eight behavioral questions. Select substantive internships and professional decisions first; include strong campus or research projects that supply another choice, such as leading peers or learning a method. Each source must anchor one real decision, what the candidate handled and what it produced. Give it a short project title with its concrete object and action, without the company or a generic competency heading. Keep independent tasks under one employer separate; avoid duplicate angles about the same task, degrees, skills lists and generic duties.',
    check:({sources})=>sources.every(row=>row.title.trim()) && new Set(sources.map(row=>row.point)).size===sources.length,
    correction:()=> 'Return each real point ID at most once, with one short action title.',
    project:({sources})=>({sources:sources.map(row=>{
      const p=points[row.point-1], title=row.title.trim().split(/\s+[·|｜]\s+/u).at(-1)
      return {id:'passage-'+p.start+'-'+p.end,kind:p.setting==='work'?'internship':'project',
        title:p.organization?p.organization+' · '+title:title,quote:p.text,sourceStart:p.start,sourceEnd:p.end}
    })}),
  }
}
