import assert from 'node:assert/strict'
import test from 'node:test'
import mammoth from 'mammoth'
import { runnerImport } from 'vite'
import { viteOptions } from './load-ui.mjs'

const { module: { sampleInterviewId } } = await runnerImport('./src/profile-role.ts', viteOptions)
const { module: { profileWord, profileFilename } } = await runnerImport('./src/profile-word.ts', viteOptions)
const { module: { sampleAiResponse } } = await runnerImport('./src/demo-ai.ts', viteOptions)
const { module: { sampleTarget, sampleResumeText } } = await runnerImport('./src/demo-data.ts', viteOptions)
const textOf = async blob => {
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  return (await mammoth.extractRawText({ buffer: Buffer.from(await blob.arrayBuffer()) })).value
}

test('profile Word contains saved edits, probes, linked passages, alternate and personal P&G manuscripts', async () => {
  const target = { company:'A&B', role:'运营/管培', jd:'分析数据' }
  const story = {id:'e', title:'当前项目', detail:'第一段。\n\n第二段（已编辑）。', tags:['数据分析'], question:'为什么选这家门店？',
    missing:['试点结束日期'], followUps:[{question:'你实际看了几周？', answer:'连续三个完整周。'}], evidence:{sourceId:'r',quote:'原文里的依据'}}
  const sources = [{id:'extra',title:'仓配交接', detail:'独立实践', tags:[], evidence:{sourceId:'r',quote:'仓库退回过两张表。'}}]
  const study = {behavioral:[{id:'goal',question:'目标是什么？',experienceId:'e',script:'被替换的旧回答',
    alternatives:[{experienceId:'extra',script:'备选回答'}],
    materials:[{id:'story-e',title:'自定标题',experienceId:'e',script:'修改后的八问回答'},
      {id:'free',title:'自己的志愿项目',script:'我排了志愿者的班次。'}]}]}
  const result = await textOf(await profileWord(target,[story],study,sources,'zh'))
  for(const expected of ['A&B','运营/管培','岗位匹配经历','当前项目','第二段（已编辑）。','为什么选这家门店？',
    '你实际看了几周？','连续三个完整周。','试点结束日期','原文里的依据','宝洁八大问','目标是什么？',
    '自定标题','修改后的八问回答','仓配交接','备选回答','仓库退回过两张表。','自己的志愿项目','我排了志愿者的班次。']) {
    assert.ok(result.includes(expected),expected)
  }
  assert.ok(!result.includes('被替换的旧回答'))
  assert.ok(profileFilename(target,'zh').endsWith('个人档案.docx'))
  assert.ok(!profileFilename(target,'zh').includes('/'))
})

test('Chinese and English sample Word include the market project, its follow-ups and the eight questions with their alternatives', async () => {
  const generated = sampleAiResponse('profile/extract',{format:'star',text:sampleResumeText}).experiences
  const stories = generated.map((row,index)=>({...row,id:'story'+index,evidence:{sourceId:'r',quote:row.quote}}))
  assert.equal(stories.length, 4)
  const market = stories.find(story => story.tags.includes('市场分析'))
  assert.ok(market && sampleResumeText.includes(market.evidence.quote))
  const {answers:behavioral} = sampleAiResponse('profile/behavioral',{...sampleTarget,experiences:stories})
  const study = {behavioral:behavioral.map(answer=>({...answer,sample:true}))}
  const target = {...sampleTarget,id:sampleInterviewId}
  for (const language of ['zh','en']) {
    const {answers} = sampleAiResponse('profile/behavioral',{...sampleTarget,experiences:stories},language)
    assert.equal(answers.length,8)
    const text = await textOf(await profileWord(target,stories,study,[],language))
    assert.ok(text.includes(language === 'zh' ? '宝洁八大问' : 'P&G eight behavioral questions'))
    assert.ok(text.includes(language === 'zh' ? '市场营销与运营培训生' : 'Marketing and Operations Trainee'))
    for (const story of stories) {
      const words = language === 'zh' ? story : story.translations.en
      assert.ok(text.includes(words.title))
      assert.ok(text.includes(words.followUps[0].question))
      assert.ok(text.includes(story.evidence.quote))
    }
    for (const answer of answers) for (const option of [answer,...answer.alternatives]) {
      assert.ok(text.includes(option.script.split('\n')[0]),answer.id)
    }
  }
})
