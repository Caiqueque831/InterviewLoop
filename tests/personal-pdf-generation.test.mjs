import assert from 'node:assert/strict'
import test from 'node:test'
import {act, createElement} from 'react'
import {create} from 'react-test-renderer'
import {createServer,runnerImport} from 'vite'
import {emptyData} from '../src/model.ts'
import {portraitVersion,resumeRevision} from '../src/profile-role.ts'
import {resumePointQuote,resumePoints} from '../src/resume-points.mjs'
import {viteOptions} from './load-ui.mjs'
import {sampleModeForTest} from './sample-mode.mjs'

// Small, text-bearing Chinese PDF with explicit Unicode mapping. Build it at runtime
// so no applicant document, external fonts or PDF-generation dependency is needed.
function unicodePdf(pages) {
  const objects=[]
  function object(value) {objects.push(value);return objects.length}
  function stream(value) {return '<< /Length '+value.length+' >>\nstream\n'+value+'\nendstream'}
  const charset=[...new Set(pages.flat().join(''))]
  const code=new Map(charset.map((ch,i)=>[ch,(i+33).toString(16).padStart(2,'0')]))
  const chars=text=>Array.from(text,c=>code.get(c)).join('')
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object('')
  const font=object('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /ToUnicode 4 0 R >>')
  const pairs=charset.map(c=>'<'+code.get(c)+'> <'+c.charCodeAt(0).toString(16).padStart(4,'0')+'>')
  const sections=[]
  for(let i=0;i<pairs.length;i+=100) {
    const group=pairs.slice(i,i+100)
    sections.push(group.length+' beginbfchar\n'+group.join('\n')+'\nendbfchar')
  }
  object(stream('/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /TestMap def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n'+sections.join('\n')+'\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend'))
  const pageIds=pages.map(lines=>{
    const commands=lines.map((line,i)=>'1 0 0 1 20 '+(800-i*20)+' Tm <'+chars(line)+'> Tj').join('\n')
    const content=object(stream('BT /F1 10 Tf\n'+commands+'\nET'))
    return object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 650 850] /Resources << /Font << /F1 '+font+' 0 R >> >> /Contents '+content+' 0 R >>')
  })
  objects[1]='<< /Type /Pages /Count '+pageIds.length+' /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] >>'
  let text='%PDF-1.4\n'
  const offsets=[]
  objects.forEach((value,i)=>{offsets.push(text.length);text+=(i+1)+' 0 obj\n'+value+'\nendobj\n'})
  const xref=text.length
  text+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')
  return text+'trailer << /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF'
}

test('whitespace folding keeps the original quotation and refuses ambiguous or changed facts',()=>{
  const point={start:30,text:'我整理商\n品记录，又检查 sample\n code 和案号。'}
  const quote='整理商品记录，又检查 sample code'
  const match=resumePointQuote(point,quote)
  assert.equal(match.quote,point.text.slice(match.start-point.start,match.end-point.start))
  assert.match(match.quote,/\n/u)
  assert.equal(resumePointQuote({...point,text:point.text+point.text},quote),undefined)
  assert.equal(resumePointQuote(point,quote.replace('记录','销售')),undefined)
  assert.equal(resumePointQuote(point,'samplecode'),undefined)
})

test('a partial AI result can be retried with exactly the same selected passages',async t=>{
  t.after(sampleModeForTest(false))
  localStorage.setItem('interviewloop.ai.permission.v1.server','allowed')
  const {module:{aiRequest}}=await runnerImport('./src/ai.ts',viteOptions)
  let calls=0
  t.mock.method(globalThis,'fetch',async()=>Response.json({output:{experiences:[],omitted:++calls===1 ? 1 : 0}}))
  const generate=()=>aiRequest('profile/extract','zh',{text:'整理服务问卷并分析未回复项目。',format:'star',pointStories:true})
  assert.equal((await generate()).omitted,1)
  assert.equal((await generate()).omitted,0)
  assert.equal((await generate()).omitted,0)
  assert.equal(calls,2)
})

async function pdfServer(t) {
  const oldDoc=Object.getOwnPropertyDescriptor(globalThis,'document')
  const oldWorker=Object.getOwnPropertyDescriptor(globalThis,'pdfjsWorker')
  Object.defineProperty(globalThis,'document',{value:{baseURI:'file:///'},configurable:true})
  Object.defineProperty(globalThis,'pdfjsWorker',{value:await import('pdfjs-dist/legacy/build/pdf.worker.mjs'),configurable:true})
  t.after(()=>{for(const [key,descriptor] of [['document',oldDoc],['pdfjsWorker',oldWorker]]){
    if(descriptor)Object.defineProperty(globalThis,key,descriptor)
    else delete globalThis[key]
  }})
  const server=await createServer({...viteOptions,server:{middlewareMode:true},optimizeDeps:{noDiscovery:true,include:[]},logLevel:'silent'})
  t.after(()=>server.close())
  return server
}

test('PDF import preserves dates, role fields, numbered sub-items and an empty physical page',async t=>{
  const server=await pdfServer(t)
  const {importResume}=await server.ssrLoadModule('./src/import.ts')
  const pages=[
    ['研究项目','研究工作室 | 调研组 组长 2023.03 - 2024.04','➢ 调研成果包括','1) 设计问卷','2) 整理访谈'],
    [],
    ['工程项目 | 算法组 成员','2024.05 - 至今','\uf09f 训练预测模型。'],
  ]
  const source=await importResume(new File([unicodePdf(pages)],'research.pdf'))
  assert.deepEqual(source.text.split('\f').map(page=>page.trim().split('\n').filter(Boolean)), pages)
  assert.ok(source.originalBase64)
  await assert.rejects(importResume(new File([unicodePdf([[],[]])],'scanned.pdf')), {reason:'pdf-text'})
})

test('personal PDF import → 24 selected points → grounded stories, resumable behavioral answers and résumé switching',async t=>{
  globalThis.IS_REACT_ACT_ENVIRONMENT=true
  t.after(sampleModeForTest(false))
  localStorage.setItem('interviewloop.ai.permission.v1.server','allowed')
  const server=await pdfServer(t)
  const {importResume}=await server.ssrLoadModule('./src/import.ts')
  const {selectResume}=await server.ssrLoadModule('./src/resume-input.tsx')
  const {RolePractice}=await server.ssrLoadModule('./src/role-practice.tsx')
  const tasks=Array.from({length:23},(_,i)=>'• 我整理第'+(i+2)+'组试验记录，核查样品登记与交接日期，并把差异提交项目组复核。')
  const source=await importResume(new File([unicodePdf([
    ['实习经历','山原工作室｜项目管理实习生','•','我核对工单里的商品批'],
    ['次与登记表，把差异列入复核清单。',...tasks]
  ])],'workflow-test.pdf'))
  assert.ok(source.originalBase64)
  const points=resumePoints(source.text)
  assert.equal(points.length,24,JSON.stringify(source.text.slice(0,220)))
  const wrapped=points[0]
  assert.match(wrapped.text,/批\s*\f\s*次/u)
  const target={role:'项目运营',jd:'核查项目记录，跟进数据差异并形成交接报告。'}
  const study={...target,id:'study',language:'zh',portraitVersion,portraitSourceRevision:resumeRevision(source.text),
    portraitSourceId:source.id,competencies:[{name:'数据分析',quote:target.jd}],storyIds:[],behavioral:[]}
  const other={id:'other',kind:'paste',name:'other',text:'我负责安排新品试验。'}
  let data=selectResume(selectResume(emptyData(),other,false),source,false)
  data={...data,profile:{...data.profile,target,targetInterviewId:'custom',studies:[study]}}
  let tree,extractCalls=0,sourceCalls=0,cancelled=false
  const sentPoints=[]
  const asked=[]
  const ok=output=>Response.json({output})
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const {input}=JSON.parse(init.body)
    if(url.endsWith('/portrait')) return ok({competencies:study.competencies})
    if(url.endsWith('/extract')){
      extractCalls++
      assert.equal(input.text,source.text)
      assert.equal(input.coverSelectedPoints,undefined)
      if(extractCalls===1){
        assert.deepEqual(input.selectedPoints,points.map(({start,end})=>({start,end})))
        assert.equal(input.jd,target.jd)
        assert.deepEqual(input.competencies,['数据分析'])
        sentPoints.push(...input.selectedPoints.map(span=>span.start))
        // The model ranked three projects using the full 24-point pool.
        return ok({experiences:[wrapped,points[23],points[9]].map(point=>({
          kind:'internship',title:'核对项目记录 '+point.start,detail:'我逐条核对了登记表。',tags:['数据分析'],
          quote:point===wrapped ? wrapped.text.replace(/\s+/gu,'') : point.text,sourceStart:point.start,sourceEnd:point.end,
        }))})
      }
      assert.deepEqual(input.selectedPoints,[{start:points[23].start,end:points[23].end}])
      return new Promise((_,reject)=>init.signal.addEventListener('abort',()=>{cancelled=true;reject(init.signal.reason)},{once:true}))
    }
    if(url.endsWith('/behavioral-sources')) {sourceCalls++;return ok({sources:[]})}
    assert.ok(url.endsWith('/behavioral'))
    assert.equal(input.experiences[0].quote,wrapped.text)
    asked.push(...input.questionIds)
    const ids=asked.length===2?input.questionIds.slice(0,1):input.questionIds
    return ok({answers:ids.map(id=>({id,question:'谈谈这个案例。',experienceId:input.experiences[0].id,script:'我核对批次后交付了清单。',alternatives:[{experienceId:input.experiences[1].id,reason:'另一段',script:'我检查了另一组记录。'}]})),omitted:input.questionIds.length-ids.length})
  })
  const save=async fn=>{data=fn(data);tree.update(page());return true}
  const page=()=>createElement(RolePractice,{key:data.profile.sourceId,data,target,source:data.sources.find(s=>s.id===data.profile.sourceId),available:true,save})
  await act(()=>{tree=create(page())})
  t.after(()=>act(()=>tree.unmount()))
  const button=label=>tree.root.find(node=>node.type==='button'&&node.children.includes(label))
  const wait=async predicate=>{
    for(let i=0;i<150&&!predicate();i++)await act(()=>new Promise(resolve=>setTimeout(resolve,5)))
    assert.ok(predicate())
  }
  assert.ok(tree.root.findAllByProps({type:'checkbox'}).every(row=>row.props.checked))
  const primary='生成岗位匹配经历与宝洁八大问', resume='继续生成剩余素材'
  await act(()=>button(primary).props.onClick())
  await wait(()=>data.profile.studies[0].behavioral.length===7 && tree.root.findAllByType('button').some(node=>node.children.includes(resume) && !node.props.disabled))
  assert.equal(asked.length,8)
  assert.equal(extractCalls,1)
  assert.equal(new Set(sentPoints).size,24)
  assert.deepEqual(data.profile.experiences.map(row=>row.evidence.start),[wrapped.start,points[23].start,points[9].start])
  assert.equal(data.profile.studies[0].storyIds.length,3)
  const saved=data.profile.experiences[0]
  assert.deepEqual(saved.evidence,{sourceId:source.id,quote:wrapped.text,start:wrapped.start,end:wrapped.end})
  assert.equal(data.profile.studies[0].behavioral.length,7)
  const finishedAnswers=data.profile.studies[0].behavioral
  // Reload without the in-memory response cache to exercise the persisted partial result.
  const {clearAiCache}=await server.ssrLoadModule('./src/ai.ts')
  clearAiCache()
  await act(()=>tree.unmount())
  await act(()=>{tree=create(page())})
  await act(()=>button(resume).props.onClick())
  await wait(()=>data.profile.studies[0].behavioral.length===8)
  assert.equal(extractCalls,1)
  assert.equal(sourceCalls,1)
  for (const answer of finishedAnswers) assert.deepEqual(data.profile.studies[0].behavioral.find(row=>row.id===answer.id),answer)
  assert.deepEqual(asked.slice(8),['leadership'])
  assert.deepEqual(data.profile.studies[0].behavioral.map(answer=>answer.id),asked.slice(0,8))
  await wait(()=>!button('清空选择').props.disabled)
  assert.equal(button('素材已生成').props.disabled,true)
  await act(()=>button('清空选择').props.onClick())
  await act(()=>tree.root.findAllByProps({type:'checkbox'})[23].props.onChange())
  await act(()=>{button(primary).props.onClick()})
  await wait(()=>extractCalls===2)
  await act(()=>{data=selectResume(data,other,false);tree.update(page())})
  await wait(()=>cancelled)
  assert.equal(data.profile.sourceId,other.id)
  assert.equal(data.profile.experiences.length,3)
  assert.equal(data.profile.experiences[0].evidence.sourceId,source.id)
})
