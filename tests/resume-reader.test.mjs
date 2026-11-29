import assert from 'node:assert/strict'
import test from 'node:test'
import {act,createElement} from 'react'
import {create} from 'react-test-renderer'
import {createServer,runnerImport} from 'vite'
import {viteOptions} from './load-ui.mjs'
import {emptyData} from '../src/model.ts'
import {recoverMissingPdfPages} from '../src/resume-pages.ts'

const load = async file => (await runnerImport(file,viteOptions)).module
const {ResumeDocument,ResumeJump} = await load('./src/resume-document.tsx')
const {selectResume} = await load('./src/resume-input.tsx')
globalThis.IS_REACT_ACT_ENVIRONMENT = true

function properties(t, values) {
  for (const [key,value] of Object.entries(values)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})
    t.after(() => previous ? Object.defineProperty(globalThis,key,previous) : delete globalThis[key])
  }
}

test('plain text preserves source lines and jumps to an employer', async t => {
  const text = '候选人｜营销\r\n教育背景\r\n专业 A\n实习经历\n公司甲｜内容运营\n• 我写的原文\n奥美｜品牌实习生\nHandled <main> copy safely.'
  let focused = false, selector = '', tree
  const pane = {current:{scrollTop:80,getBoundingClientRect:()=>({top:30}),querySelector:query => {
    selector=query
    return {getBoundingClientRect:()=>({top:170}),focus:({preventScroll})=>{focused=preventScroll}}
  }}}
  properties(t,{requestAnimationFrame:callback=>callback()})
  await act(() => { tree=create(createElement('div',{},createElement(ResumeJump,{text,pane}),createElement(ResumeDocument,{text}))) })
  t.after(() => act(()=>tree.unmount()))
  const paper = tree.root.findByType('article')
  assert.deepEqual(paper.children.map(node=>node.children.join('')), text.split(/\r?\n/u))
  const jump = tree.root.findByType('select')
  const firm = jump.findAllByType('option').find(option=>option.children[0]==='奥美｜品牌实习生')
  await act(()=>jump.props.onChange({currentTarget:{value:String(firm.props.value)}}))
  assert.equal(selector,'[data-resume-line="6"]')
  assert.equal(pane.current.scrollTop,210)
  assert.equal(focused,true)
  await act(()=>tree.update(createElement(ResumeJump,{text:'An unstructured personal note.',pane})))
  assert.equal(tree.root.findAllByType('select').length,0)
})

test('reimport restores original bytes under the legacy source ID and keeps distinct PDFs with the same extracted text', () => {
  const old = {id:'legacy',kind:'pdf',name:'resume.pdf',text:'Same text'}
  const original = {...old,id:'new',originalBase64:'YWJj'}
  let data = {...emptyData(),sources:[old]}
  data = selectResume(data, original, false)
  assert.deepEqual(data.sources,[{...old,originalBase64:'YWJj'}])
  assert.equal(data.profile.sourceId,old.id)
  data = selectResume(data,{...original,id:'reimport'},false)
  assert.equal(data.sources.length,1)
  data = selectResume(data,{...original,id:'different-layout',originalBase64:'ZGVm'},false)
  assert.equal(data.profile.sourceId,'different-layout')
  assert.equal(data.sources.length,2)
  const older={...old,text:'page one\n\npage two'}
  const pageAware={...original,text:'page one\fpage two'}
  const upgraded=selectResume({...emptyData(),sources:[older]},pageAware,false)
  assert.equal(upgraded.sources.length,1)
  assert.deepEqual(upgraded.sources[0],{...older,originalBase64:original.originalBase64})
  assert.equal(selectResume(upgraded,pageAware,false).profile.sourceId,older.id)
})

test('only complete opening pages of the same original can be appended to stored evidence', () => {
  const pages=['first page','second page','third page']
  for (const partial of ['first page\nthird page','first pagesecond','my handwritten note','first page + note']) {
    assert.equal(recoverMissingPdfPages(partial,pages),partial)
  }
  assert.equal(recoverMissingPdfPages('first  page',pages),'first  page\fsecond page\fthird page')
  assert.equal(recoverMissingPdfPages('first page\nsecond page',pages),'first page\nsecond page\fthird page')
  const imported={id:'full',kind:'pdf',name:'cv.pdf',originalBase64:'MQ==',text:pages.join('\f')}
  const old={...imported,id:'old',text:'first page + note'}
  const archive={ ...emptyData(),sources:[old],profile:{sourceId:old.id,experiences:[{id:'handwritten'}]}}
  const refreshed=selectResume(archive,imported,false)
  assert.deepEqual(refreshed.sources,[old,imported])
  assert.equal(refreshed.profile.sourceId,'full')
  assert.deepEqual(refreshed.profile.experiences,archive.profile.experiences)
  assert.equal(selectResume(refreshed,{...imported,id:'second-import'},false).sources.length,2)
  const legacy={...old,id:'without-original',text:imported.text,originalBase64:undefined}
  assert.equal(selectResume({...archive,sources:[legacy, imported]}, {...imported,id:'again'}, false).profile.sourceId,'full')
})

function twoPagePdf() {
  const content = (color, label) => {
    const commands = color + ' rg 0 0 200 100 re f\n0 0 0 rg BT /F1 12 Tf 20 42 Td (' + label + ') Tj ET'
    return '<< /Length ' + commands.length + ' >>\nstream\n' + commands + '\nendstream'
  }
  const page = stream => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Resources << /Font << /F1 5 0 R >> >> /Contents ' + stream + ' 0 R >>'
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 2 /Kids [3 0 R 4 0 R] >>',
    page(6),page(7),'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',content('1 0 0','First resume page'),content('0 1 0','Second resume page')]
  let body='%PDF-1.4\n'
  const offsets=[0]
  objects.forEach((object,i)=>{offsets.push(body.length);body+=(i+1)+' 0 obj\n'+object+'\nendobj\n'})
  const xref=body.length
  body+='xref\n0 8\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')
  return body+'trailer << /Size 8 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF'
}

test('PDF import reads every page as one copyable plain text résumé and repairs incomplete legacy records', async t => {
  // The app uses Mammoth's browser File API. Vite SSR otherwise selects its Node filesystem adapter.
  const browserDocx = {name:'browser-docx', resolveId(id){if(id==='virtual:browser-docx') return '\0browser-docx'},
    load(id){if(id==='\0browser-docx') return "export {default} from 'mammoth/mammoth.browser.js'"}}
  const server = await createServer({...viteOptions,plugins:[...viteOptions.plugins,browserDocx],
    resolve:{alias:[{find:/^mammoth$/,replacement:'virtual:browser-docx'}]}, server:{middlewareMode:true},
    optimizeDeps:{noDiscovery:true,include:[]},logLevel:'silent'})
  const worker=await import('pdfjs-dist/legacy/build/pdf.worker.mjs')
  let copied
  properties(t,{navigator:{language:'en-US',userAgent:'Node',clipboard:{writeText:async value=>{copied=value}}},document:{baseURI:'file:///'},pdfjsWorker:worker,window:{devicePixelRatio:1,requestAnimationFrame:callback=>setTimeout(callback,0),cancelAnimationFrame:clearTimeout}})
  let tree
  t.after(async()=>{if(tree) await act(()=>tree.unmount()); await server.close()})
  const {importResume}=await server.ssrLoadModule('./src/import.ts')
  const bytes=twoPagePdf()
  const source=await importResume(new File([bytes],'graduate.pdf'))
  assert.equal(Buffer.from(source.originalBase64,'base64').toString(),bytes)
  assert.ok(source.text.includes('First resume page') && source.text.includes('Second resume page'))
  const {ResumeReader}=await server.ssrLoadModule('./src/resume-reader.tsx')
  const getButton = label => tree.root.findAllByType('button').find(node=>node.children.includes(label))
  const renderedText = () => tree.root.findByType('article').children.map(line=>line.children.join('')).join('\n')
  await act(()=>{tree=create(createElement(ResumeReader,{source}))})
  assert.equal(source.pdfPageCount,2)
  assert.equal(tree.root.findAllByType('canvas').length,0)
  assert.equal(renderedText(),'First resume page\nSecond resume page')
  await act(()=>getButton('复制全文').props.onClick())
  assert.equal(copied,renderedText())
  await act(()=>getButton('展开全文').props.onClick())
  assert.equal(getButton('收起全文').props['aria-expanded'],true)

  let restored
  const legacy={...source,id:'legacy-source',pdfPageCount:undefined,text:'First resume page'}
  await act(()=>tree.update(createElement(ResumeReader,{source:legacy,onRestore:async (snapshot,text)=>{
    assert.equal(snapshot,legacy); restored=text; return true
  }})))
  for(let tries=0;!restored && tries<250;tries++) await act(()=>new Promise(resolve=>setTimeout(resolve,10)))
  assert.equal(restored,source.text)

  const txt=await importResume(new File(['Education\nMy university'],'resume.txt'))
  assert.equal(txt.text,'Education\nMy university')
  assert.equal(txt.originalBase64,undefined)
  const {default:JSZip}=await import('jszip')
  const docx=new JSZip()
  docx.file('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  docx.file('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  docx.file('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Professional Experience</w:t></w:r></w:p><w:p><w:r><w:t>My original role</w:t></w:r></w:p></w:body></w:document>')
  const imported=await importResume(new File([await docx.generateAsync({type:'uint8array'})],'professional.docx'))
  await act(()=>tree.update(createElement(ResumeReader,{key:'docx',source:imported})))
  assert.match(renderedText(),/Professional Experience/u)
  assert.equal(tree.root.findAllByType('canvas').length,0)
  await act(()=>tree.update(createElement(ResumeReader,{key:'broken',source:{...source,originalBase64:'!'}})))
  assert.equal(renderedText(),'First resume page\nSecond resume page')
  await act(()=>tree.update(createElement(ResumeReader,{key:'paste',source:{id:'paste',kind:'paste',text:'My first line.\n\nMy second line.'}})))
  await act(()=>getButton('复制全文').props.onClick())
  assert.equal(copied,'My first line.\n\nMy second line.')
})
