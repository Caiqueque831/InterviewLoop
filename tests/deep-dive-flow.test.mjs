import assert from 'node:assert/strict'
import test from 'node:test'
import { createAiHandler } from '../server/ai.mjs'

// An invented exhibition task with a tangible result and no numerical business outcome.
const role = '展陈编辑'
const bullet = '我校对展览语音导览，把试录音与定稿逐段核对，区分转写错误和讲述顺序变化，将存在疑问的片段标给录制同事，交付修改清单，并在重录后按清单复听。'
const excluded = '我设计了纸雕作品的陈列架，并与布展同事核对安装位置。'
const resume = ['实习经历', '叠声展览工作室｜编辑实习生', '• ' + bullet, '• ' + excluded].join('\n')
const evidenceStart = resume.indexOf(bullet)
const skill = '问题解决'
const edits = {
  title: '校对展览语音导览',
  question: '你怎样从试录音里找出需要请录制同事确认的片段？',
  situation: '在展览语音导览交付前，我负责把讲解定稿和试录音校到一致。读稿的人能回头看上一句，听的人却只能顺着录音走。难点是文字看起来对不上，原因可能完全不同。只把不一样的词圈出来，录制同事接到清单还得重新判断究竟改字还是改录音。',
  action: [
    '第一步，我以听众实际听到的顺序逐段听，再回到定稿定位相同的一段。我先确认讲的是不是同一个内容，才比较字词。否则前后句只要调换了顺序，后面本来正确的字幕也容易被一路标错。',
    '第二步，我看这处分歧能用哪份材料说清楚。录音与定稿的意思一致、只是转写有误的，可以直接指出要改的文字；如果听到的顺序和定稿不同，单凭字幕无法决定最终采用哪个版本，我就标出这段交给录制同事确认。',
    '第三步，我把判断落实在修改清单上，让同事回到对应片段就知道要核实什么。重录回来，我按照同一份清单复听，特别留意改动前后能不能连起来。这样复查时还有一个明确的起点，不用从头猜上次为什么标了它。',
  ].join('\n\n'),
  result: '最后交付的是能指到录音片段的修改清单，重录后的复听也有了依据。以后再遇到版本差异，我会先对齐内容，再判断该改哪个版本，最后沿原来的问题逐项回查。',
  followUps: [
    {question:'听到顺序变化时，你为什么没有直接按定稿改字幕？', answer:'字幕要跟着观众实际听到的内容走。顺序变化可能来自录制环节，我会先请能确认最终录音的人判断采用哪个版本。'},
    {question:'复听时，你怎样知道清单上的问题已经处理？', answer:'我会回到清单指向的片段，再听前后两句是否顺畅，并核对字幕与最终录音是否表达同一个意思。'},
  ],
  missing: [],
}
const analysisLead = '我遇过一个靠来回比对才能弄清的问题。展览导览有文字定稿，也有试录音。我的任务是交付能让录制同事直接处理的清单。困难在于，听到的内容跟稿子错开时，表面一样的差异，背后却可能是转写和实际讲述顺序两件事。'
const story = [edits.situation, edits.action, edits.result].join('\n\n')
const analysis = [analysisLead, edits.action, '这次我交付了有片段定位的修改清单，也在重录后照着复听。以后我会先问哪些差异能从已有材料判断，哪些要找有决定权的人确认；把判断路径留下来，后一次复核才接得上。'].join('\n\n')

test('one selected bullet yields a repaired spoken story and then supports a behavioral answer through the personal API route', async t => {
  const handler = createAiHandler({}, {publicDeployment:true, allowRequest: async () => true})
  const calls = []
  t.mock.method(globalThis, 'fetch', async (endpoint, options) => {
    assert.equal(new URL(endpoint).hostname, 'api.openai.com')
    const {messages} = JSON.parse(options.body)
    const system = messages.find(message => message.role === 'system').content
    const data = JSON.parse(messages.find(message => message.role === 'user').content)
    calls.push({system, data})
    let output
    if (data.points) {
      assert.deepEqual(data.points.map(row => row.text), [bullet])
      output = {matches:[{point:1, focusQuote:bullet, skill}]}
    } else if (data.questions) {
      assert.deepEqual(data.questions.map(question => question.id), ['analysis'])
      assert.equal(data.experiences[0].detail, story)
      const attempted = calls.length === 4 ? analysis + '最终导览的满意度提升了42%。' : analysis
      output = { answers:[{id:'analysis', experienceId:'audio-guide', alternatives:[], script:attempted}] }
    } else {
      assert.equal(data.point, bullet)
      // A plausible but shallow response omits the decisions and their consequences.
      const summary = '我把定稿和录音逐段核对，区分原因，做成清单交给录制同事。对已经能够从现有材料定位的差异，我会指出具体的用词；录制时调整过讲述顺序的，就要查回同一段的前后文，让接手修改的人能找到原来的位置。'
      output = calls.length === 2 ? {...edits, action:summary} : edits
    }
    return Response.json({choices:[{message:{content:JSON.stringify(output)}}]})
  })
  function post(path, input) {
    return handler(new Request('https://example.test/api/ai/profile/' + path, {
      method:'POST', headers:{
        origin:'https://example.test', 'content-type':'application/json',
        'x-interviewloop-provider':'openai', 'x-interviewloop-model':'fixture', authorization:'Bearer synthetic',
      }, body:JSON.stringify({reportLanguage:'zh', input}),
    }))
  }
  const response = await post('extract', {
    format:'star', text:resume, selectedPoints:[{start:evidenceStart, end:evidenceStart + bullet.length}],
    role, jd:'校对文本与音频版本，交付可复核的修改记录。', competencies:[skill],
  })
  assert.equal(response.status, 200)
  const {output:{experiences:[result]}} = await response.json()
  assert.equal(result.detail, story)
  assert.equal(resume.slice(result.sourceStart, result.sourceEnd), bullet)
  assert.equal(result.followUps.length, 2)
  assert.equal(calls.length, 3)
  assert.match(calls[2].system, /Correct the previous attempt/)
  const behavior = await post('behavioral', {role, questionIds:['analysis'], experiences:[{...result, id:'audio-guide'}]})
  assert.equal(behavior.status, 200)
  const {output:{answers:[answer]}} = await behavior.json()
  assert.equal(answer.script, analysis)
  assert.equal(calls.length, 5)
  assert.match(calls[4].system, /Correct the previous attempt:.*numerical/iu)
  for (const script of [result.detail, answer.script]) {
    const length = script.replace(/\s/gu, '').length
    assert.ok(length >= 400 && length <= 500, 'spoken manuscript character count: ' + length)
    assert.match(script, /第一步[\s\S]+第二步[\s\S]+第三步/u)
    assert.doesNotMatch(script, /\d+%/u)
  }
  for (const {system, data} of calls) {
    assert.ok(!system.includes(bullet) && !system.includes('叠声展览工作室'))
    assert.ok(!JSON.stringify(data).includes(excluded))
  }
  for (const call of [calls[1], calls[3]]) assert.match(call.system, /400\s*[-–—~至到]\s*500/u)
})
