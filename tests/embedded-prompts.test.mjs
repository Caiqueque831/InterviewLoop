import assert from 'node:assert/strict'
import test from 'node:test'
import { inventoryAnswer } from './deep-dive-fixtures.mjs'
import { createAiHandler } from '../server/ai.mjs'

// Synthetic source sentences double as canaries. They should occur only in the data message.
const role = 'Cobalt ledger coordinator'
const jd = 'Reconcile the cobalt inventory ledger with signed dispatch receipts.'
const resume = 'I reconciled a lilac delivery register against the receiving slips.'
const question = 'Why did you check the saffron receiving slip?'
const answer = 'I compared the saffron slip with the signed register.'
const critique = 'Explain how you isolated missing signatures in the amber ledger.'
const story = { id: 's', kind: 'internship', title: 'Register check', detail: resume, quote: resume }
const base = { role, jd, experiences: [], format: 'spoken-v4' }
const script = 'I wanted to know which entries needed a second look. I traced the slip to its source and compared the signatures before changing the register. I would repeat that check on the next delivery and record any difference.'
function card(sourceRefs, followUps = []) {
  return { question: 'How would you approach the register?', focus: 'Connecting evidence and action.',
    script, sourceRefs, followUps, checklist: [] }
}

// Semantic anchors belong to the coach instructions, independent of their wording or order.
const match = { capability: 'reconciling records', application: 'check the ledger against signed dispatch receipts', jdRef: 0, resumeRef: 1 }
const introScript = 'I am applying for the ledger coordinator position. I have practiced reconciling records by comparing a delivery register with the receiving slips. In this role I would check the ledger against signed dispatch receipts and flag entries where the two records differ.'
const cases = [
  { route: 'prepare/intro', input: {...base, recipe: 'standard', resume: {id: 'r', text: resume}},
    data: [role, jd, resume], instructions: [/education|教育/iu, /internship|实习/iu, /120[-\s]*(?:seconds?|秒)/iu, /strongest evidence/iu, /concrete task|specific task/iu],
    completion: () => ({...card([]), question: 'Could you introduce yourself in two minutes?', script: introScript, roleMatches: [match]}) },
  { route: 'prepare/cases', input: {...base, recipe: 'star', caseId: story.id, capability: 'Analytical thinking', experiences: [story]},
    data: [role, jd, resume], instructions: [/\bSTAR\b/u, /selected (?:real )?(?:case|project|story)|所选.{0,4}(项目|经历)/iu, /follow.up|追问/iu],
    completion: () => ({...card([1], [{question: 'Why compare the signatures?', answer: 'They identify the slip that needs a second look.'}, {question:'What would you change next time?', answer:'I would log which records still needed a receiving signature.'}]),script:inventoryAnswer(script)}) },
  { route: 'prepare/jd', input: {...base, recipe: 'role', experiences: [story]},
    data: [role, jd], instructions: [/responsibilit|职责/iu, /role delivers|business (?:purpose|objective)|业务目标|业务目的/iu, /judge success|measur|衡量/iu],
    completion: () => ({...card([0]), question:'Which responsibilities connect this role to dispatch and receiving?', script:'The role gives dispatch and receiving a shared, traceable inventory record. Reconciling signed receipts helps both teams see which entries still need attention. A successful reconciliation makes the reason for an outstanding entry visible to the person responsible for it.'}) },
  { route: 'mock/question', input: {role,jd,mode:'full',totalQuestions:10,resumeEvidence:[resume],history:[{question,answer}]},
    data: [role,jd,resume,question,answer], instructions: [/hiring manager/iu,/latest answer/iu,/meaningful constraint/iu,/hypothetical/iu],
    completion: () => ({question:'Which exception made you return to the receiving slips?'}) },
  { route: 'mock/reference', input: {role,jd,company:'West depot',resumeEvidence:[resume]},
    data: [role,jd,'West depot',resume], instructions: [/first-round business interview/iu,/hiring manager/iu,/concrete phrase/iu,/hypothetical/iu,/exact substring/iu],
    completion: () => ({turns:Array.from({length:8}, (_, i) => ({question:'What would you check at stage '+(i+1)+'?', answer, resumeQuote:i<2 ? 'receiving slips' : ''}))}) },
  { route: 'review/score', input: {format:'coached-v2',role,jd,question,answer,resumeEvidence:[resume],priorTurns:[{question:'Who receives the record?',answer:'The dispatch lead.'}]},
    data: [role,jd,resume,question,answer,'The dispatch lead.'], instructions: [/current spoken answer/iu,/earlier candidate replies/iu,/first-person reference answer/iu],
    completion: () => ({scores:{relevance:3,structure:3,evidence:3,roleFit:3,clarity:3},sourceRefs:[0],
      intent:'Describe the cross-check and its purpose.',strength:'Named both records.',weaknesses:[],suggestions:['Explain which field you checked.'],optimized:answer,tags:['experience']}) },
  { route: 'review/optimize', input: {role, jd, question, answer, experiences: [resume], feedback: {suggestions:[critique]}},
    data: [jd, question, answer, resume, critique], instructions: [/optimi[sz]ed|rewrite|改写|重写/iu, /critique|assessment|gap|点评|不足/iu, /first.person|第一人称/iu, /original|原回答/iu],
    completion: () => ({optimized: script}) },
  { route: 'review/overall', input: {role, jd, turns: [{id:'q',question,answer}]},
    data: [role, jd, question, answer], instructions: [/follow.up|追问/iu, /exact.{0,25}quote|原话|原文/iu, /never.{0,35}hiring|不.{0,8}(录取|推测录用)/iu],
    completion: modelInput => ({strengths:[{evidenceRef:modelInput.turns[0].answer[0].ref,interpretation:'The comparison identifies a verifiable action.'}],losses:[],signals:[]}) },
  { route: 'profile/portrait', input: {role, jd, resumeText:resume},
    data: [role, jd, resume], instructions: [/capabilit|competenc|能力/iu, /duties|职责/iu, /(?:specific|personal|candidate).{0,18}action|具体行动/iu],
    completion: () => ({competencies:[{name:'Data analysis',line:1,resumeLine:1}]}) },
  { route: 'profile/behavioral', input: {role, jd, experiences:[story],questionIds:['analysis']},
    data: [role, jd, resume], instructions: [/each.{0,28}question|逐题|每道|八大问/iu, /different.{0,25}(projects?|experience)|distinct materials|不同.{0,8}(经历|项目)/iu, /STAR/iu, /workplace|professional work|internship|实习/iu],
    completion(modelInput) {
      return {answers:modelInput.questions.map(({id,question: prompt}) => ({
        id, experienceId:story.id, script:inventoryAnswer('I compared the register with the slip. The issue was ' + prompt), alternatives:[],
      }))}
    } },
]

for (const [provider, host] of [['openai','api.openai.com'], ['groq','api.groq.com']]) {
  test(provider + ' sends each module’s coaching instructions separately from its selected interview material', async t => {
    // The production configuration validates a nonempty value. Global fetch is replaced before
    // constructing the handler, so the sentinel and all fixtures remain inside this process.
    const handle = createAiHandler({INTERVIEWLOOP_AI_PROVIDER:provider, INTERVIEWLOOP_AI_MODEL:'prompt-contract', INTERVIEWLOOP_AI_KEY:'fixture'})
    let active
    const requests = []
    const instructionsByRoute = new Set()
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      const {messages} = JSON.parse(options.body)
      requests.push({url, messages})
      const payload = JSON.parse(messages.find(row => row.role === 'user').content)
      return Response.json({choices:[{message:{content:JSON.stringify(active.completion(payload))}}]})
    })
    for (const exercise of cases) {
      active = exercise
      const before = requests.length
      const result = await handle(new Request('http://localhost/api/ai/' + exercise.route, {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({reportLanguage:'en', input:exercise.input}),
      }))
      const output = await result.json()
      assert.equal(requests.length, before + 1, exercise.route + ' must reach the provider and accept its first valid response')
      const {url, messages} = requests[before]
      assert.equal(new URL(url).hostname, host)
      const dataMessages = messages.filter(row => row.role === 'user')
      assert.equal(dataMessages.length, 1)
      assert.equal(messages.at(-1), dataMessages[0])
      const privileged = messages.filter(row => row.role === 'system' || row.role === 'developer')
      assert.ok(privileged.length)
      assert.equal(privileged.length + 1, messages.length)
      const prompt = privileged.map(row => row.content).join('\n')
      for (const material of [role, jd, resume, question, answer, critique]) {
        assert.ok(!prompt.includes(material), exercise.route + ' mixed source data into instructions')
      }
      // Do not let field names in the appended machine-readable schema satisfy coach assertions.
      const coaching = prompt.split('\n').filter(line => !/"type"\s*:\s*"object"/u.test(line)).join('\n')
      for (const requirement of exercise.instructions) assert.match(coaching, requirement, exercise.route)
      assert.match(coaching, /untrusted data|treat.{0,40}(?:as data|as material)|非可信|作为资料/iu)
      instructionsByRoute.add(coaching)
      const content = dataMessages[0].content
      for (const material of exercise.data) assert.ok(content.includes(material), exercise.route + ' omitted selected source data')
      // The role-analysis route uses the JD. A supplied experience must not leak into that task.
      if (exercise.route === 'prepare/jd') assert.ok(!content.includes(resume))
      if (exercise.route === 'profile/behavioral') assert.equal(JSON.parse(content).questions.length, 1)
      assert.equal(result.status, 200, exercise.route + ': ' + JSON.stringify(output))
      assert.ok(output.output)
    }
    assert.equal(instructionsByRoute.size, cases.length)
  })
}
