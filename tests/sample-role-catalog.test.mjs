import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { runnerImport } from 'vite'
import { integratedInterviewId, previousSampleInterviewId, sampleInterviewId, targetRole } from '../src/profile-role.ts'
import { viteOptions } from './load-ui.mjs'

const {module: {sampleTarget, integratedTarget, integratedDuties, sampleRoleIdForTarget, isRetiredSampleRole}} =
  await runnerImport('./src/sample-roles.ts', viteOptions)
const {module: {interviewName, integratedNames}} = await runnerImport('./src/sample-identity.ts', viteOptions)

test('published role descriptions identify the two cases and supply the exact overseas-role evidence', async () => {
  for (const [target, filename, id] of [[sampleTarget, 'job-description.txt', sampleInterviewId],
    [integratedTarget, 'job-description-integrated.txt', integratedInterviewId]]) {
    const published = await readFile(new URL('../public/demo-materials/' + filename, import.meta.url), 'utf8')
    assert.equal(target.jd, published.trim())
    assert.equal(sampleRoleIdForTarget({...target, jd: published.replaceAll('\n', '\r\n')}), id)
    assert.equal(sampleRoleIdForTarget({...target, company:undefined}), id)
    assert.equal(sampleRoleIdForTarget({...target, company:'自建企业'}), undefined)
    assert.equal(sampleRoleIdForTarget({...target, jd: target.jd + '校招轮岗期限一年。'}), undefined)
  }
  assert.deepEqual(integratedTarget.jd.split('岗位职责\n')[1].split('\n\n')[0].split('\n'), integratedDuties.map(([quote])=>quote))
  const toEnglish = pair => pair[1]
  assert.equal(interviewName({...integratedTarget,id:integratedInterviewId},'role',toEnglish),integratedNames.role[1])
  assert.equal(interviewName({...integratedTarget,id:'user-copy'},'role',toEnglish),integratedTarget.role)
  assert.equal(interviewName({...integratedTarget,id:integratedInterviewId,company:'用户改名'},'company',toEnglish),'用户改名')
})

test('retirement recognizes historical factory copies and preserves a distinct position with a similar name', async () => {
  const jd = await readFile(new URL('../src/legacy-samples/job-description-v3.txt', import.meta.url), 'utf8')
  const legacy = {id:'migrated-id',role:'区域运营培训生',company:'雾桥邻里商业',jd}
  assert.equal(isRetiredSampleRole({id:previousSampleInterviewId}), true)
  assert.equal(isRetiredSampleRole(legacy), true)
  assert.equal(isRetiredSampleRole({role:legacy.role,jd}), true)
  assert.equal(isRetiredSampleRole({...legacy,company:' '}), true)
  assert.equal(isRetiredSampleRole({...legacy,company:'其他公司'}), false)
  assert.equal(isRetiredSampleRole({...legacy,jd:jd.replaceAll('\n','\r\n')}), true)
  assert.equal(isRetiredSampleRole({...legacy,jd:'这是我自己保存的职位描述'}), false)
  assert.equal(isRetiredSampleRole(integratedTarget), false)
  const personal = {id:'personal-interview',role:'市场实习',jd:'研究消费者购买场景。'}
  assert.equal(targetRole({interviews:[personal, legacy],profile:{targetInterviewId:legacy.id}}), personal)
  assert.equal(targetRole({interviews:[legacy],profile:{targetInterviewId:'custom',target:legacy}}), undefined)
})
