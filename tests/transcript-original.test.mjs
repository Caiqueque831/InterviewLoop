import assert from 'node:assert/strict'
import test from 'node:test'
import {runnerImport} from 'vite'
import {emptyData} from '../src/model.ts'
const load = async file => (await runnerImport(file, {configFile:false})).module
const {importDocument} = await load('./src/import.ts')
const {validOriginal, encodeOriginal, originalFile, maxFileBytes} = await load('./src/original-file.ts')
const {exportRecords, parseRecords, importRecords} = await load('./src/record-transfer.ts')

test('uploaded notes reopen as their original bytes, survive JSON restoration and can restore a missing attachment on an existing matching record', async () => {
  const bytes = Buffer.concat([Buffer.from([255,254]), Buffer.from('Q: Which metric?\r\nA: Weekly sales.','utf16le')])
  const source = await importDocument(new File([bytes], 'notes.TXT'), true)
  assert.equal(source.text, 'Q: Which metric?\r\nA: Weekly sales.')
  assert.deepEqual(Buffer.from(await originalFile(source).arrayBuffer()), bytes)
  assert.equal(originalFile(source).type, 'text/plain;charset=utf-16le')
  const archive = parseRecords(exportRecords({...emptyData(), sources:[source]}))
  let restored = importRecords({...emptyData(),sources:[{...source,originalBase64:undefined}]},archive)
  assert.deepEqual(Buffer.from(await originalFile(restored.sources[0]).arrayBuffer()), bytes)
  restored = importRecords({...emptyData(),sources:[{...source,text:'Different original',originalBase64:undefined}]},archive)
  assert.equal(restored.sources[0].originalBase64, undefined)
  const pasted = {id:'paste',kind:'paste',name:'notes.html',text:'<b>Interview notes</b>'}
  assert.equal(originalFile(pasted).type,'text/plain;charset=utf-8')
  assert.equal(await originalFile(pasted).text(),pasted.text)
})

test('the upload and archive limits permit ten MiB, reject larger or malformed attachments, and encode across chunk boundaries', async () => {
  const bytes = new Uint8Array(maxFileBytes)
  bytes.fill(128)
  bytes[24576]=255
  const base64 = encodeOriginal(bytes.buffer)
  assert.equal(validOriginal(base64),true)
  assert.deepEqual(Buffer.from(base64,'base64'),Buffer.from(bytes))
  for (const invalid of [base64 + 'AAAA', base64.replace(/==$/u,'AA'), 'AAAA=AA=', 'a.b=', 'abc']) assert.equal(validOriginal(invalid),false)
  await assert.rejects(importDocument(new File([bytes, 'x'],'large.txt'),true), error=>error.reason === 'size')
  const data = {...emptyData(),sources:[{kind:'pdf',name:'notes.pdf',id:'p',text:'notes',originalBase64:'bad!'}]}
  assert.throws(()=>parseRecords(JSON.stringify({format:'InterviewLoop.records.v1',records:data})),/invalid_records/u)
})
