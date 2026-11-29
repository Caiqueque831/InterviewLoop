import { answerSkill } from './answer-skill.mjs'
import { sourceFactList, narrationWire, procedureDescription, renderNarration, retrospectiveIssue } from './story-narration.mjs'
import { competencyOptions, generalCompetency } from '../src/competencies.mjs'
import { hasResumeAction, professionalProjectName, reflowResumePoint, resumePointQuote, selectedResumePoints } from '../src/resume-points.mjs'
import { array, choice, object, short, text } from './ai-schema.mjs'
import { claimedNumbers, deepDiveIssue, deepDiveWorkflow, draftCommentary, personalRemitIssue, progressiveProbes, spokenParagraphs, stripDraftNotes, unsupportedOutcomeClaim } from './experience-deep-dive.mjs'

const clean = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'')
// A named portfolio project can also be described as a bullet under an internship.
// A long, verbatim run of its actual title is stronger evidence of identity than
// the general skill, which many independent projects can legitimately share.
function repeatsProject(title, work) {
  const name=clean(title), source=clean(work)
  const width=/\p{Script=Han}/u.test(title) ? 14 : 32
  for (let i=0;i+width<=name.length;i++) if (source.includes(name.slice(i,i+width))) return true
  return false
}
// Keep the byte-for-byte source slice: regenerated notes, card evidence and PDF
// offsets must all describe the same action, even when the PDF soft-wraps a word.
function episodes(point) {
  const parts=point.text.split(/(?<=[；;])(?=\s*\S)|(?<=[。，.!?！？,])(?=\s*(?:另外|另行|此外|同时(?:负责|承接|主导)|同步(?:负责|拆解|开展)|Separately\b|In addition\b))/iu)
  if (parts.length < 2) return []
  const list=[]
  let offset=point.start
  for (const part of parts) {
    const continuation = /^\s*(?:最终|结果|从而|因此|使得|实现|达到|产出|交付|推动.{0,12}(?:率|比)|as a result|resulting in|achieving|yielding|this (?:led|resulted))/iu.test(part)
    if (list.length && (continuation || !hasResumeAction(part))) list.at(-1).quote+=part
    else list.push({start:offset,quote:part})
    offset+=part.length
  }
  return list.length > 1 ? list : []
}

function isolateEpisode(match) {
  const {point,start,quote}=match
  const parts=episodes(point)
  if (!parts.length) return match
  // A model's genuine narrow nomination can choose any of the clauses. For
  // whole-bullet nominations and explicit rewrites default to the leading task.
  const part=parts.find(part=>part.start <= start && start < part.start+part.quote.length) ?? parts[0]
  const end=start+quote.length
  const segmentEnd=part.start+part.quote.length
  const clipped = Math.min(end,segmentEnd)
  const unquotedTail = point.text.slice(clipped-point.start,segmentEnd-point.start)
  const retainOutcome = /^[，,。;；\s]*(?:实现|最终|推动|提升|提高|降低|完成|交付|形成|产出|覆盖率|达到|resulting|achieving|yielding)/iu.test(unquotedTail)
  const evidence = point.text.slice(start-point.start,(retainOutcome ? segmentEnd : clipped)-point.start)
  const sameContext = match.contextQuote && part.quote.includes(match.contextQuote) ? match.contextQuote : undefined
  return {...match,start,quote:evidence,contextQuote:sameContext,isolated:true}
}

function interviewerQuestion(value) {
  if (typeof value !== 'string') return value
  return value.trim().replace(/^我(?=(?:是|会|当时|具体)?(?:如何|怎么|怎样))/u,'你')
    .replace(/^(How (?:did|do|would|can)) I\b/i,'$1 you')
}

function storyWriter({point, quote:focus, skill, start, contextQuote, skillOptions}, input, language, foreignOrganizations, projectContext) {
  const {organization}=point
  const sourceStart=start
  const candidateFacts=input.rewriteSelectedPoint === true ? input.candidateFacts?.trim() : undefined
  const personalEvidence=candidateFacts ? focus+'\n'+candidateFacts : focus
  const chooseSkill = !skill && skillOptions?.length
  const schema=object({title:short,question:short,situation:short,action:text,result:short,
    ...(chooseSkill ? {skill:choice(...skillOptions,'')} : {}),
    followUps:array(object({question:short,answer:text}),4,1),missing:array(short,2)})
  const sourceFacts=sourceFactList(focus,candidateFacts)
  const wireSchema=narrationWire(schema.properties,sourceFacts)
  const rejected=new WeakMap(), fromFacts=new WeakSet()
  const adapt = raw => {
    if (!raw || typeof raw !== 'object') return raw
    const structured=raw.situation && typeof raw.situation==='object' || raw.result && typeof raw.result==='object'
    const rendered=structured && renderNarration(raw,sourceFacts,language)
    const value=structured ? rendered || {...raw,situation:'',action:'',result:'',followUps:[{question:'',answer:''}]} : raw
    let action = value.action ?? value.actions
    if (action && typeof action === 'object' && !Array.isArray(action) &&
        ['diagnosis','intervention','verification'].every(key=>typeof action[key]==='string' && action[key].trim()))
      action = [action.diagnosis,action.intervention,action.verification]
    if (Array.isArray(action) && [3,4].includes(action.length) && action.every(step=>typeof step==='string' && step.trim())) {
      const labels = language==='en' ? ['First, ','Second, ','Third, ','Fourth, '] : ['第一步，','第二步，','第三步，','第四步，']
      action = action.map((step,i)=>{
        const trimmed=step.trim()
        if (/^(?:第[一二三四1234](?:步|点|项)|(?:first|second|third|fourth)\b|(?:首先|其次|最后)[、，,：:]|\(?[1234][.)、])/iu.test(trimmed)) return step
        const body=language==='en' ? trimmed.replace(/^(?:If|When|Unless|Otherwise)\b/u,word=>word.toLowerCase()) : step
        return labels[i]+body
      }).join('\n\n')
    }
    const row={...(chooseSkill ? {skill:value.skill==='' || value.skill===undefined ? '' : generalCompetency(value.skill,language) || value.skill} : {}),
      title:value.title,question:interviewerQuestion(value.question),situation:stripDraftNotes(value.situation),action:typeof action==='string'?spokenParagraphs(stripDraftNotes(action)):action,
      result:stripDraftNotes(value.result),followUps:Array.isArray(value.followUps) ? value.followUps.map(probe=>probe && typeof probe==='object' ? {...probe,question:interviewerQuestion(probe.question),answer:stripDraftNotes(probe.answer)} : probe) : value.followUps,missing:value.missing ?? []}
    if (rendered) fromFacts.add(row)
    else if (structured) rejected.set(row,raw)
    return row
  }
  function objection(row, recovery = false) {
    if (rejected.has(row)) return 'Select valid source fact IDs. Fill each procedural field with a single practical method or test, in conditional voice, and give at least one well-developed follow-up. A worked example cannot describe a past finding or delivery outside the source. Return the full wire schema.'
    const detail=[row.situation,row.action,row.result].filter(Boolean).join('\n\n')
    const questions=[row.question,...row.followUps.map(f=>f.question)]
    if (questions.some(q=>!q.trim() || (q.match(/[?？]/gu)?.length ?? 0)>1) || new Set(questions.map(clean)).size!==questions.length)
      return 'Give one driving question with one focus and distinct, single-focus follow-up questions.'
    if (!row.title.trim() || !row.situation.trim() || !row.result.trim() || !row.action.trim() || row.followUps.some(f=>!f.answer.trim()))
      return 'Provide a short task title, a spoken account of the decision, and a grounded answer to every probe.'
    if (/(?:你(?:是)?(?:怎么|如何).{5,}[，,]\s*(?:并|从而)?(?:确保|保证|实现|最终达成)|how did you .+, (?:thereby )?(?:ensuring|guaranteeing))/iu.test(row.question))
      return 'Start with a short interviewer question about just the decision: what did you compare, change or check? Omit the second clause which credits the candidate for the project result. Ask a separate probe about the result if useful.'
    if (draftCommentary.test(questions.join(' ')+' '+row.followUps.map(probe=>probe.answer).join(' ')))
      return 'Ask and answer the next practical decision. Put questions about a factual gap in missing only.'
    const fullIssue = deepDiveIssue(detail, focus, language, row.action)
    if (fullIssue) {
      // The targeted material is used for a complete interview rehearsal, including on retry.
      if (input.role) return fullIssue
      const issue = deepDiveIssue(detail, focus, language, row.action, recovery ? 'spoken' : 'compact')
      if (issue) return issue
    }
    if (row.followUps.some(f=>clean(f.answer).length<(language==='zh'?8:16)
        || clean(f.answer)===clean(focus) || clean(f.answer)===clean(row.action))
      || new Set(row.followUps.map(f=>clean(f.answer))).size!==row.followUps.length)
      return 'Explain how the candidate made the decision and why the method fits. Expand each follow-up with a concrete reasoning step tied to the source.'
    const original=clean(focus)
    if (original.includes(clean(row.action).replace(/^(?:我|i)/u,'')) || clean(detail)===original)
      return 'Explain the reasoning in natural speech rather than copying the source.'
    const answerText=[row.title,...questions,detail,...row.followUps.map(f=>f.answer),...row.missing].join('\n')
    if (foreignOrganizations.some(org=>org!==organization && !focus.includes(org) && org.length>=2 && answerText.includes(org))
      || /【(?:请|待)补|\[(?:please |insert |fill in|placeholder|待补)/iu.test(answerText))
      return 'Only discuss the supplied point. Name an employer only if given in its heading. Put factual gaps in missing.'
    const spoken=[detail,...row.followUps.map(f=>f.answer)].join('\n')
    if (input.role && clean(input.role).length >= 4 && !clean(point.role ?? '').includes(clean(input.role))
        && !clean(focus).includes(clean(input.role)) && clean(spoken).includes(clean(input.role)))
      return 'The targetRole is the prospective job, not the candidate’s previous role. Open with the verified pastRole, company or work setting. Omit the target title from this past project account.'
    const unsupported=personalRemitIssue(spoken,personalEvidence) || unsupportedOutcomeClaim(spoken,personalEvidence)
    if (unsupported) return unsupported
    const legacyProse=fromFacts.has(row) ? [] : [row.situation,row.action,row.result,...row.followUps.map(q=>q.answer)].filter(part=>retrospectiveIssue(part,personalEvidence))
    if (legacyProse.length>=2) return retrospectiveIssue(legacyProse[0],personalEvidence)
    const allowed=new Set(claimedNumbers(personalEvidence))
    if (claimedNumbers([row.title,detail,...questions,...row.followUps.map(f=>f.answer)].join('\n')).some(n=>!allowed.has(n)))
      return 'Use only these documented quantities: '+([...allowed].join(', ') || '(none)')+'. Remove invented historical figures in all fields, including probes. Explain the measurement using a unit and comparison without other numbers.'
    return ''
  }
  function project(row) {
    const tag = skill || (chooseSkill ? row.skill : '')
    let title=row.title.trim()
    if (organization && title.toLowerCase().startsWith(organization.toLowerCase()))
      title=title.slice(organization.length).replace(/^[\s·|｜:：—-]+/u,'') || title
    return {kind:point.setting==='work'?'internship':'project',title:organization?organization+' · '+title:title,
      quote:focus,sourceStart,sourceEnd:sourceStart+focus.length,question:row.question.trim(),detail:[row.situation,row.action,row.result].map(s=>s.trim()).join('\n\n'),
      tags:tag?[tag]:[],tagEvidence:tag?[{tag,quote:focus}]:[],followUps:row.followUps,missing:row.missing.filter(s=>s.trim())}
  }
  return {schema,wireSchema,modelInput:{targetRole:input.role,jd:input.jd,competency:skill,organization,pastRole:point.role,point:reflowResumePoint(focus),sourceFacts,
    ...(candidateFacts && {candidateFacts}),
    ...(chooseSkill ? {capabilities:skillOptions} : {}),
    ...(point.project && {project:point.project}),
    ...(contextQuote && {sameBulletContext:reflowResumePoint(contextQuote)}),
    ...(projectContext.length && {sameProjectContext:projectContext})},
    instructions:[deepDiveWorkflow, progressiveProbes,
      'pastRole and organization identify the source job. targetRole and jd identify the job APPLIED FOR, and only guide the angle. Never describe the target role or its scope as part of the applicant’s past. Open in plain first person. Use one project question under 35 Chinese characters or 19 English words where possible.',
      chooseSkill && 'The candidate specifically selected this point. Give them a focused rehearsal story even if it is not a top recommendation for the JD. Choose a transferable general skill from capabilities if supported by this decision, otherwise return an empty skill. Never change what the person did to make it fit the target.',
      'Write one card about point. First decide the narrow question: for a business diagnosis ask how the candidate separated external conditions from a fixable operating problem; for process automation pick one manual step and ask how its output was checked. Use an equally specific question for any other discipline. Do not repeat those illustrations unless they fit the supplied point.',
      'Title the specific task in a short noun phrase; the app supplies the organization. Treat sameBulletContext and sameProjectContext as setting only. Keep questions for the candidate to confirm before practice in missing. Limit the question itself to a single decision without presuming its result.',
      procedureDescription,
    ].filter(Boolean).join(' '),
    adapt,check:row=>!objection(row),correction:objection,project,
    // The provider receives the rejected wording as untrusted draft data, once.
    // Keep the original isolated point and job in the request during repair.
    repairInput:row=>rejected.get(row) || ({question:row.question,situation:row.situation,action:row.action.slice(0,2200),result:row.result,
      followUps:row.followUps.map(probe=>({question:probe.question,answer:probe.answer.slice(0,400)}))}),
    failureCode:row=>/quantities|supplied point/u.test(objection(row)) ? 'source_mismatch' : 'output_format',
    // Recovery runs after schema validation, and still enforces evidence, attribution and metrics.
    recoverValid:row=>{
      if (!objection(row,true)) return project(row)
      // An otherwise complete structured manuscript may have one optional
      // probe with a bad measurement. Preserve a verified subset after repair.
      if (input.role && fromFacts.has(row) && row.followUps.length>1) {
        for (let skip=0;skip<row.followUps.length;skip++) {
          const trial={...row,followUps:row.followUps.filter((_,i)=>i!==skip)}
          fromFacts.add(trial)
          if (!objection(trial,true)) return project(trial)
        }
      }
    },
  }
}

export function pointStories(input, language) {
  const singleRewrite = input.rewriteSelectedPoint === true
  if (singleRewrite && (!Array.isArray(input.selectedPoints) || input.selectedPoints.length !== 1)) return
  if (input.rewriteFocus !== undefined && (!singleRewrite || typeof input.rewriteFocus!=='string' || !input.rewriteFocus.trim())) return
  if (input.candidateFacts !== undefined && (!singleRewrite || typeof input.candidateFacts !== 'string' || input.candidateFacts.length > 2400)) return
  const coverSelection = !input.role && input.coverSelectedPoints === true
  if (coverSelection && (!Array.isArray(input.selectedPoints) || input.selectedPoints.length > 3)) return
  const points=selectedResumePoints(input.text,input.selectedPoints)
  if (!points) return
  if (!points.length) return {immediate:{experiences:[]}}
  const rewriteSpan=input.rewriteFocus && resumePointQuote(points[0],input.rewriteFocus)
  if (input.rewriteFocus && !rewriteSpan) return
  const skills=[...new Set((Array.isArray(input.competencies)?input.competencies:[]).map(s=>generalCompetency(s,language)).filter(Boolean))]
  const allowed=skills.length?skills:competencyOptions(language)
  const verifiedProofs = []
  for (const proof of Array.isArray(input.competencyEvidence) ? input.competencyEvidence : []) {
    if (!proof || typeof proof.quote !== 'string' || !proof.quote.trim()) continue
    const skill = generalCompetency(proof.skill,language)
    if (!allowed.includes(skill)) continue
    const matches = points.flatMap(point => {
      if (point.setting !== 'work' && !professionalProjectName(point) || proof.organization && proof.organization !== point.organization) return []
      let span
      if (proof.start === undefined && proof.end === undefined) span = resumePointQuote(point,proof.quote)
      else if (Number.isInteger(proof.start) && Number.isInteger(proof.end) && point.start <= proof.start && proof.start < proof.end && proof.end <= point.end) {
        // Known offsets can disambiguate repeated text, but the quote must cover exactly this span.
        const source = input.text.slice(proof.start,proof.end)
        const candidate = resumePointQuote({start:proof.start,text:source},proof.quote)
        if (candidate?.start === proof.start && candidate.end === proof.end) span = candidate
      }
      return span && hasResumeAction(span.quote) ? [{point,skill,...span}] : []
    })
    if (matches.length === 1) verifiedProofs.push(matches[0])
  }
  if (input.remainingStoryLimit !== undefined && (!input.role || !Number.isInteger(input.remainingStoryLimit)
    || input.remainingStoryLimit < 1 || input.remainingStoryLimit > 3)) return
  const max=input.role ? input.remainingStoryLimit ?? 3 : 4
  const row=object({point:{type:'integer',minimum:1,maximum:points.length},focusQuote:text,contextQuote:text,skill:choice(...allowed)})
  function chosen(rows) {
    const seen=new Set(), matched=[]
    for (const row of rows) {
      if (!Number.isInteger(row?.point) || !allowed.includes(row.skill) || typeof row.focusQuote !== 'string') continue
      const point=points[row.point-1]
      if (!point || seen.has(row.point)) continue
      const span = resumePointQuote(point,row.focusQuote === '' ? point.text : row.focusQuote)
      if (!span || !hasResumeAction(span.quote)) continue
      const cited = verifiedProofs.find(proof => proof.point === point && proof.skill === row.skill && proof.start >= span.start && proof.end <= span.end)
      const context = row.contextQuote && resumePointQuote(point,row.contextQuote)
      if (row.contextQuote && !context) continue
      seen.add(row.point)
      const focus = cited ?? {point,...span,skill:row.skill}
      matched.push({...focus, ...(context && context.quote !== focus.quote && {contextQuote:context.quote})})
    }
    // The model ranks direct matches by relevance. Work takes precedence only within this matched set.
    return matched.sort((a,b)=>Number(b.point.setting==='work')-Number(a.point.setting==='work'))
  }
  const explicitPoint = points.length === 1 && Array.isArray(input.selectedPoints) && input.selectedPoints.length === 1
  function directMatch(point) {
    return verifiedProofs.find(match=>match.point===point)
      ?? {point,quote:point.text,start:point.start,...(input.role && {skillOptions:allowed})}
  }
  function rank(matches) {
    const ranked=chosen(matches)
    if (input.role && explicitPoint && !ranked.length) return [directMatch(points[0])]
    if (!input.role && !ranked.length && !matches.length) {
      return points.slice().sort((a,b)=>Number(b.setting==='work')-Number(a.setting==='work')).slice(0,max)
        .map(point=>({point,quote:point.text,start:point.start}))
    }
    const professional = ranked.filter(match=>match.point.setting==='work')
    const technical = ranked.filter(({point})=>point.setting!=='work' && professionalProjectName(point))
    for (const proof of verifiedProofs) {
      const pool=proof.point.setting==='work' ? professional : technical
      if (!pool.some(match=>match.point===proof.point)) pool.push(proof)
    }
    const covered = new Set([...professional,...technical].map(match=>match.skill))
    const fallback = ranked.filter(match=>match.point.setting!=='work' && !professionalProjectName(match.point) && (!input.role || !covered.has(match.skill)))
    const projects = new Set()
    return [...professional,...technical,...fallback].filter(({point})=>{
      // Separate named projects under the same employer are valid; two bullets under
      // the same explicit project heading can supply just one recommended story.
      const name=professionalProjectName(point)
      if (name && point.setting!=='work' && professional.some(entry=>repeatsProject(name,entry.point.text))) return false
      const key = point.project ? JSON.stringify([point.organization,point.role,point.project])
        : name ? JSON.stringify([point.organization,clean(name)]) : point.start
      if (projects.has(key)) return false
      projects.add(key)
      return true
    }).slice(0,input.role ? max+2 : max)
  }
  const organizations=[...new Set(points.map(p=>p.organization).filter(Boolean))]
  const writers=matches=>matches.map(selection=>{
    const match=isolateEpisode(selection),p=match.point
    const context=p.project && !match.isolated ? points.filter(other=>other!==p && other.project===p.project && other.organization===p.organization && other.role===p.role)
      .sort((a,b)=>Math.abs(a.start-p.start)-Math.abs(b.start-p.start)).slice(0,2).map(other=>reflowResumePoint(other.text)) : []
    return storyWriter(match,input,language,organizations,context)
  })
  if (singleRewrite || coverSelection || explicitPoint && input.role && episodes(points[0]).length) {
    const selections = points.map(point=>({
      point, quote:point.text, start:point.start, ...(rewriteSpan || {}), skill:verifiedProofs.find(match=>match.point === point)?.skill,
      ...(input.role && {skillOptions:allowed}),
    }))
    return {batches:writers(selections), writers}
  }
  const canonicalSkills=[...competencyOptions('zh'),...competencyOptions('en')]
  return {
    // The candidate already made this selection. Without a target there is nothing to rank.
    batches:!input.role && Array.isArray(input.selectedPoints) && points.length===1 ? writers(rank([])) : undefined,
    storyLimit:input.role ? max : undefined,
    schema:object({matches:array(row,Math.min(12,points.length))}),
    modelInput:{role:input.role,jd:input.jd,capabilities:allowed,points:points.map((p,i)=>({id:i+1,organization:p.organization,setting:p.setting,project:p.project,text:reflowResumePoint(p.text),matchedSkills:verifiedProofs.filter(match=>match.point===p).map(match=>match.skill)}))},
    instructions:[
      input.role && answerSkill('selection'),
      input.role ? 'Rank the whole selected résumé pool against the JD and the general capabilities. Return one promising bullet from every distinct directly relevant project, including up to two credible reserve projects beyond the best three; the candidate receives UP TO THREE distinct role stories. Prioritize relevant internships. Then consider named industrial collaborations, research and applied technical projects: one may directly match an exact responsibility (forecasting, evaluation, integration, etc.) even if an internship demonstrates the same generic competency. Propose these independent work products to fill any available slots. A student society or extracurricular activity is a fallback for an otherwise unrepresented ability. A different facet of the same named project is not an additional project. Return [] if no point matches.'
        : 'There is no target job yet. Rank the selected résumé actions by how well they can support a standalone interview story: what the candidate did, a choice they made, and an observed deliverable. Select up to four. A role match is not required.',
      'Each ID identifies one real bullet; use it once and select one supplied competency. Pick a single decision or procedure, not the whole internship. For a compound bullet copy one continuous action and its directly related result into focusQuote. Only leave focusQuote empty when the whole bullet describes one task. If a separate clause of that same bullet explains the context for this decision, provide its exact wording in contextQuote; otherwise use an empty string. Do not mix an unrelated achievement into either field.',
    ].filter(Boolean).join(' '),
    adapt:output=>{
      if (!Array.isArray(output?.matches)) return output
      return {matches:output.matches.map(row=>{
        if (!row || typeof row!=='object') return row
        const label=typeof row.skill==='string' && canonicalSkills.find(skill=>skill.toLowerCase()===row.skill.trim().toLowerCase())
        return {
          point:typeof row.point==='string' && /^[1-9]\d*$/u.test(row.point.trim()) ? Number(row.point) : row.point,
          focusQuote:row.focusQuote===undefined ? '' : row.focusQuote,
          contextQuote:row.contextQuote ?? '',
          skill:label ? generalCompetency(label,language) : row.skill,
        }
      })}
    },
    check:({matches})=>chosen(matches).length===matches.length,
    correction:()=> 'Select only distinct point IDs and copy a continuous verbatim action from that ID. Do not stitch quotations together or cite a heading, different bullet, employer or unrelated theme.',
    project:({matches})=>rank(matches),
    recover:output=>{
      const matches = Array.isArray(output?.matches) ? output.matches : []
      const usable = rank(matches)
      return usable.length && (explicitPoint || matches.length || verifiedProofs.length) ? usable : undefined
    },
    writers,
  }
}
