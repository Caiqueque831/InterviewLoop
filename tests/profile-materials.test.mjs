import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { act, createElement } from 'react'
import { create } from 'react-test-renderer'
import { runnerImport } from 'vite'
import { emptyData } from '../src/model.ts'
import { viteOptions } from './load-ui.mjs'
import { sampleModeForTest } from './sample-mode.mjs'

const { module: { ResumeInput } } = await runnerImport('./src/resume-input.tsx', viteOptions)
const { module: { TargetRoleForm } } = await runnerImport('./src/first-steps.tsx', viteOptions)
const { module: { InterviewFields } } = await runnerImport('./src/interview-fields.tsx', viteOptions)
const { module: { sampleTarget, sampleResumeText } } = await runnerImport('./src/demo-data.ts', viteOptions)
const { module: { resumeCatalog, savedResumeSources } } = await runnerImport('./src/resume-catalog.ts', viteOptions)
const { module: { sampleInterviewId } } = await runnerImport('./src/sample-workspace.ts', viteOptions)
const { module: { integratedInterviewId, previousSampleInterviewId } } = await runnerImport('./src/profile-role.ts', viteOptions)
const { module: { integratedTarget } } = await runnerImport('./src/sample-roles.ts', viteOptions)
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const button = (root, text) => root.find(node => node.type === 'button' && node.children.includes(text))
const click = node => act(async () => { await node.props.onClick() })
const change = (node, value) => act(() => node.props.onChange({ target: { value }, currentTarget: { value } }))
const submit = tree => act(async () => { await tree.root.findByType('form').props.onSubmit({ preventDefault(){} }) })
const start = () => {
  const data = emptyData()
  data.profile = { sourceId: 'personal-resume', target: { role: '采购', jd: '管理供应商' }, targetInterviewId: 'custom', experiences: [] }
  data.sources = [{ id: 'personal-resume', name: '个人简历', kind: 'paste', text: '个人经历原文' }]
  return data
}
async function mount(t, form, initial = emptyData()) {
  let data = initial, tree
  const save = async transform => { data = transform(data); tree.update(view()); return true }
  const view = () => form(data, save)
  await act(() => { tree = create(view()) })
  t.after(() => act(() => tree.unmount()))
  return { tree, data: () => data }
}

function résuméView(sample = true, onDelete = () => {}) {
  return (data, save) => createElement(ResumeInput, { source: data.sources.find(row => row.id === data.profile.sourceId),
    sources: savedResumeSources(data, sample), save, onDelete })
}
const catalogData = () => {
  const data = emptyData()
  data.sources = resumeCatalog.map(({id, name, text}) => ({id, kind:'paste', name:name[0], text}))
  data.profile.sourceId = data.sources[0].id
  return data
}

test('the résumé picker keeps personal TXT résumés and omits archived notes retained as evidence', async () => {
  const data = catalogData()
  const text = await readFile(new URL('../src/legacy-samples/interview-v3.txt', import.meta.url), 'utf8')
  const archive = {id:'restored-copy', kind:'paste', name:'还原的资料', text:text.trim().replaceAll('\n', '\r\n')}
  const current = {id:'my-current', kind:'txt', name:'面试记录.txt', text:'市场营销专业，负责用户调研和问卷分析。'}
  const uploaded = {id:'my-other-cv', kind:'txt', name:'林禾的面试记录.txt', text:'在活动中担任面试官，负责候选人访谈。'}
  const notes = {id:'actual-notes', kind:'txt', name:'会议纪要', text:'面试官：介绍一下你的工作。\n候选人：我负责用户调研。'}
  data.sources.push(archive, current, uploaded, notes)
  data.profile.sourceId = current.id
  data.profile.experiences = [{id:'my-story', evidence:{sourceId:archive.id, quote:'面试官'}}]
  data.interviews = [{id:'my-interview', reviewSourceIds:[current.id], review:[{notesSourceId:notes.id}]}]
  for (const sample of [false, true]) {
    assert.deepEqual(savedResumeSources(data, sample).map(source => source.id),
      [...resumeCatalog.map(row => row.id), current.id, uploaded.id])
  }
  assert.equal(data.sources.find(source => source.id === archive.id), archive)
})

test('editing a built-in résumé saves a personal copy and retains the two original choices', async t => {
  const resetMode = sampleModeForTest()
  const { tree, data } = await mount(t, résuméView(), catalogData())
  t.after(resetMode)
  const root = tree.root
  assert.equal(root.findByType('textarea').props.value, sampleResumeText)
  assert.deepEqual(root.findByProps({className:'resume-switcher'}).findAllByType('option').map(node => node.children.join('')), resumeCatalog.map(row => row.name[0]))
  assert.equal(button(root, '另存为我的版本').props.disabled, true)
  assert.equal(root.findAll(node => node.type === 'button' && node.children.includes('删除原文')).length, 0)
  await change(root.findByType('textarea'), '我的修改内容')
  await click(button(root, '另存为我的版本'))
  assert.equal(data().sources.length, 3)
  assert.equal(data().sources.at(-1).text, '我的修改内容')
  assert.equal(data().sources.at(-1).id, data().profile.sourceId)
  assert.equal(data().sources[0].text, sampleResumeText)
  assert.ok(button(root, '删除原文'))
  assert.equal(button(root, '另存为我的版本').props.disabled, true)
})

test('a target role uses the global setting; saving its edited example leaves the canonical job available', async t => {
  const resetMode = sampleModeForTest()
  const { tree, data } = await mount(t, (current, save) => createElement(TargetRoleForm, { data: current, save, available: false }))
  t.after(resetMode)
  const root = tree.root
  assert.equal(root.findByType('textarea').props.value, sampleTarget.jd)
  assert.equal(data().interviews.length, 0)
  await submit(tree)
  assert.equal(data().profile.targetInterviewId, sampleInterviewId)
  assert.deepEqual(root.findAllByType('a').map(node=>node.props.href),['#experiences','/interviews/'+sampleInterviewId+'/prepare','/mock?interview='+sampleInterviewId])
  assert.equal(root.findAll(node=>node.type==='button' && node.children.includes('编辑目标岗位')).length,0)
  await click(button(root, '另设目标岗位'))
  await submit(tree)
  assert.deepEqual(data().interviews.map(room => room.id), [sampleInterviewId, integratedInterviewId])
  await click(button(root, '另设目标岗位'))
  await change(root.findByType('textarea'), '教师修改后的样例职责')
  await submit(tree)
  assert.equal(data().interviews.length, 3)
  assert.equal(data().interviews[0].jd, sampleTarget.jd)
  assert.equal(data().interviews.at(-1).jd, '教师修改后的样例职责')
  await click(button(root, '另设目标岗位'))
  await submit(tree)
  assert.equal(data().interviews.length, 3)
  assert.deepEqual(root.findAllByType('option').filter(row => !row.props.hidden).map(row => row.props.value), [sampleInterviewId, integratedInterviewId])
})

test('the two sample role and résumé selectors stay paired, even with a saved legacy interview and an alternate source ID', async t => {
  t.after(sampleModeForTest())
  const seed = catalogData()
  const [first, second] = seed.sources
  second.id = 'preserved-source-with-saved-evidence'
  const room = (id, target) => ({ id, ...target, date:'', round:'1面', interviewerRole:'业务面', status:'pending', sourceIds:[], prep:[], checklist:[], review:[] })
  const archived = room(previousSampleInterviewId, { role:'区域运营培训生', company:'雾桥邻里商业', jd:'过去的职位描述' })
  const custom = room('my-saved-room', { role:'我自建的岗位', company:'我的公司', jd:'我保存的岗位职责' })
  seed.interviews = [archived, room(integratedInterviewId, integratedTarget), custom, room(sampleInterviewId, sampleTarget)]
  seed.profile.targetInterviewId = sampleInterviewId
  const {tree, data} = await mount(t, (current, save) => createElement('main', null,
    createElement(TargetRoleForm,{data:current,save,available:false}),
    résuméView()(current, save)), seed)
  const [role, resume] = tree.root.findAllByType('select')
  assert.deepEqual(role.findAllByType('option').map(node => node.props.value), [sampleInterviewId, integratedInterviewId])
  await change(role, integratedInterviewId)
  assert.equal(resume.props.value, second.id)
  assert.equal(tree.root.findByType('textarea').props.value, second.text)
  assert.equal(tree.root.findByProps({className:'role-jd'}).findByType('p').children.join(''), integratedTarget.jd)
  assert.deepEqual(tree.root.findAllByType('a').map(node => node.props.href),
    ['#experiences','/interviews/'+integratedInterviewId+'/prepare', '/mock?interview='+integratedInterviewId])
  await change(resume, first.id)
  assert.equal(role.props.value, sampleInterviewId)
  assert.equal(tree.root.findByProps({className:'role-jd'}).findByType('p').children.join(''), sampleTarget.jd)
  assert.deepEqual(tree.root.findAllByType('a').map(node => node.props.href),
    ['#experiences','/interviews/'+sampleInterviewId+'/prepare', '/mock?interview='+sampleInterviewId])
  assert.ok(data().interviews.includes(archived) && data().interviews.includes(custom))
})

test('new interviews in example mode use editable sample fields; existing interview values take priority', async t => {
  const resetMode = sampleModeForTest()
  const { tree } = await mount(t, () => createElement(InterviewFields))
  t.after(resetMode)
  const role = () => tree.root.findByProps({ name: 'role' })
  assert.equal(role().props.value, sampleTarget.role)
  assert.equal(tree.root.findByProps({ name: 'round' }).props.defaultValue, '1面')
  await change(role(), '试点负责人')
  assert.equal(role().props.value, '试点负责人')
  await act(() => tree.update(createElement(InterviewFields, { key: 'saved', initial: { role:'已保存的岗位', company:'示例商店', jd:'已修改职责', round:'', interviewerRole:'' } })))
  assert.equal(role().props.value, '已保存的岗位')
  assert.equal(tree.root.findByProps({ name: 'round' }).props.defaultValue, '')
})

test('personal mode starts new fields empty and keeps the saved custom role and résumé', async t => {
  const resetMode = sampleModeForTest(false)
  const { tree, data } = await mount(t, résuméView(false), start())
  t.after(resetMode)
  assert.equal(tree.root.findByType('textarea').props.value, '')
  assert.equal(tree.root.findByProps({ type:'file' }).props.accept, '.pdf,.docx,.txt')
  assert.equal(data().sources[0].text, '个人经历原文')
  await act(() => tree.update(createElement(TargetRoleForm, { data:data(), save:async () => true, available:false })))
  assert.equal(tree.root.findAllByType('form').length,0)
  await click(button(tree.root,'编辑目标岗位'))
  assert.equal(tree.root.findByType('textarea').props.value, '管理供应商')
  await act(() => tree.update(createElement(InterviewFields)))
  assert.equal(tree.root.findByProps({ name:'jd' }).props.value, '')
  assert.equal(tree.root.findAll(node => node.type === 'button' && node.children.includes('使用示例材料')).length, 0)
})

test('a personal workspace with an imported old teaching target offers the genuine job with the same title', async t => {
  t.after(sampleModeForTest(false))
  const seed = emptyData()
  const legacyJd = (await readFile(new URL('../src/legacy-samples/job-description-v3.txt', import.meta.url), 'utf8')).trim()
  const archived = { id:previousSampleInterviewId, company:'雾桥邻里商业', role:'区域运营培训生', jd:legacyJd,
    date:'', round:'1面', interviewerRole:'业务面', status:'reviewed', sourceIds:[], prep:[], review:[], checklist:[] }
  const copy = { ...archived, id:'old-import' }
  const retained = { ...archived, id:'own-interview', jd:'我的职位描述和业务范围。' }
  seed.interviews = [retained, archived, copy]
  seed.profile.targetInterviewId = copy.id
  const {tree, data} = await mount(t, (current, save) => createElement(TargetRoleForm,{data:current,save,available:false}), seed)
  const select = tree.root.findByType('select')
  assert.deepEqual(select.findAllByType('option').map(node=>node.props.value), [retained.id])
  assert.equal(select.props.value, retained.id)
  assert.equal(tree.root.findByProps({className:'role-jd'}).findByType('p').children.join(''), retained.jd)
  assert.deepEqual(data().interviews, [retained, archived, copy])
})


test('choosing a saved résumé activates it immediately, updates the editor and keeps unfinished edits on switchback', async t => {
  const resetMode = sampleModeForTest()
  t.after(resetMode)
  const {tree, data} = await mount(t, résuméView(), catalogData())
  const root = tree.root
  const [first, second] = resumeCatalog
  await change(root.findByType('textarea'), '尚未保存的修改')
  await change(root.findByProps({className:'resume-switcher'}).findByType('select'), second.id)
  assert.equal(data().profile.sourceId, second.id)
  assert.equal(root.findByType('textarea').props.value, second.text)
  assert.equal(root.findByProps({className:'resume-switcher'}).findByType('select').props.value, second.id)
  await change(root.findByProps({className:'resume-switcher'}).findByType('select'), first.id)
  assert.equal(root.findByType('textarea').props.value, '尚未保存的修改')
  assert.equal(data().sources.length, 2)
  assert.equal(data().sources[0].text, first.text)
})

test('saving, editing and cancelling a personal target keeps the summary and a separate history of new targets', async t => {
  t.after(sampleModeForTest(false))
  const {tree,data} = await mount(t,(current,save)=>createElement(TargetRoleForm,{data:current,save,available:false}))
  const root=tree.root
  const role=()=>root.findByProps({name:'role'}), jd=()=>root.findByProps({name:'jd'})
  await change(role(),'产品运营')
  await change(jd(),'制定新品运营计划')
  await submit(tree)
  assert.equal(root.findAllByType('form').length,0)
  assert.equal(root.findByType('details').findByType('p').children[0],'制定新品运营计划')
  await click(button(root,'编辑目标岗位'))
  assert.equal(jd().props.value,'制定新品运营计划')
  await change(jd(),'未提交的修改')
  await click(button(root,'取消'))
  assert.equal(data().profile.target.jd,'制定新品运营计划')
  await click(button(root,'添加目标岗位'))
  assert.equal(role().props.value,'')
  assert.equal(jd().props.value,'')
  await change(role(),'物流专员')
  await change(jd(),'评估配送时效')
  await submit(tree)
  assert.deepEqual(data().profile.savedTargets,[{role:'产品运营',jd:'制定新品运营计划'}])
  assert.equal(data().interviews.length,0)
  await change(root.findByType('select'),'saved:0')
  assert.deepEqual(data().profile.target,{role:'产品运营',jd:'制定新品运营计划'})
  assert.deepEqual(data().profile.savedTargets,[{role:'物流专员',jd:'评估配送时效'}])
  const {module:{exportRecords,parseRecords,importRecords}}=await runnerImport('./src/record-transfer.ts',viteOptions)
  const disk=importRecords(emptyData(),parseRecords(exportRecords(data())))
  assert.deepEqual(disk.profile.savedTargets,data().profile.savedTargets)
})

test('editing an interview target keeps its room and records, retains an unsaved draft on failure, and retries in place', async t=>{
  t.after(sampleModeForTest(false))
  const room={id:'active-room',company:'城市物流',role:'区域运营',jd:'原岗位描述',checklist:[{id:'existing-task'}],prep:[{id:'existing-card'}],review:[]}
  let data={...emptyData(),interviews:[room]}, tree, allow=false
  data.profile.targetInterviewId=room.id
  const save=async update=>{if(!allow)return false; data=update(data);tree.update(view());return true}
  const view=()=>createElement(TargetRoleForm,{data,save,available:true})
  await act(()=>{tree=create(view())})
  t.after(()=>act(()=>tree.unmount()))
  const root=tree.root
  await click(button(root,'编辑目标岗位'))
  await change(root.findByProps({name:'jd'}),'协调门店与配送团队')
  await submit(tree)
  assert.ok(root.findByProps({role:'alert'}))
  assert.equal(root.findByProps({name:'jd'}).props.value,'协调门店与配送团队')
  assert.equal(room.jd,'原岗位描述')
  allow=true
  await submit(tree)
  assert.deepEqual(data.interviews,[{...room,jd:'协调门店与配送团队'}])
  assert.equal(data.profile.targetInterviewId,room.id)
  assert.equal(root.findAllByType('form').length,0)
  assert.ok(root.findAllByType('a').some(a=>a.props.href==='/interviews/active-room/prepare'))
})

test('an old target with a blank description opens its own JD for repair and keeps the existing interview', async t => {
  t.after(sampleModeForTest(false))
  const room={id:'legacy-no-description',company:'城市物流',role:'配送专员',jd:'  ',prep:[{id:'saved-card'}],review:[],checklist:[]}
  const seed={...emptyData(),interviews:[room]}
  seed.profile.targetInterviewId=room.id
  let fragment=''
  const view=(current,save)=>createElement(TargetRoleForm,{data:current,save,available:true,fragment})
  const {tree,data}=await mount(t,view,seed)
  const root=tree.root
  assert.equal(root.findAllByType('details').length,0)
  assert.equal(root.findAllByType('a').length,0)
  await click(button(root,'补充职位描述'))
  assert.equal(root.findByProps({name:'role'}).props.value,room.role)
  assert.equal(button(root,'保存目标岗位').props.disabled,true)
  await submit(tree)
  await click(button(root,'取消'))
  assert.deepEqual(data().interviews,[room])
  // The résumé and stories sections also deep-link into this editor.
  fragment='#edit-target-role'
  await act(()=>tree.update(view(data(),root.props.save)))
  await change(root.findByProps({name:'jd'}),' 安排每日线路并追踪到货情况 ')
  await submit(tree)
  assert.deepEqual(data().interviews,[{...room,jd:'安排每日线路并追踪到货情况'}])
  assert.equal(data().profile.targetInterviewId,room.id)
  assert.equal(root.findAllByType('form').length,0)
})
