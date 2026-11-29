import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeProfileStories, sourcePointForStory } from '../src/profile-stories.ts'

const facts=['比较两批记录，复核\n缺漏行。','比较两批记录，复核\n缺漏行。','按日核对交接记录，再把差异交给同事。']
const source={id:'cv',text:'目标岗位\n'+facts.join('\n')}
let at=source.text.indexOf(facts[0])
const points=facts.map((text,index)=>{
  const point={start:at,end:at+text.length,text,organization:'组'+index,setting:'work'}
  at=point.end+1
  return point
})
function draft(i,changes={}) {
  const {start,end,text}=points[i]
  return {id:'draft'+i,kind:'internship',title:'新版'+i,detail:'新稿'+i,tags:[],sourceDraft:true,evidence:{sourceId:source.id,start,end,quote:text},...changes}
}

test('unambiguous edited subquotes, earlier PDF wraps and relocated text can retain their IDs',()=>{
  const old=draft(2,{id:'older',evidence:{sourceId:'cv',start:0,end:21,quote:'按日核对交接记录，\n再把差异交给同事。'}})
  assert.equal(sourcePointForStory(old,source,points),points[2])
  const edited=draft(2,{id:'subquote',edited:true,detail:'个人改写',evidence:{sourceId:'cv',quote:'再把差异交给同事。'}})
  assert.equal(sourcePointForStory(edited,source,points),points[2])
})

test('identical bullets at two positions stay separate, and background or mismatched résumé text cannot qualify as an existing point',()=>{
  const first=draft(0),second=draft(1)
  assert.equal(sourcePointForStory(first,source,points),points[0])
  assert.equal(sourcePointForStory(second,source,points),points[1])
  for(const evidence of [{sourceId:'cv',quote:facts[0]},{sourceId:'cv',quote:'目标岗位'},{sourceId:'other',quote:facts[2]}]) {
    assert.equal(sourcePointForStory({evidence},source,points),undefined)
  }

})

test('AI regeneration at a single verified source point reuses the linked ID when the focus quote changes',()=>{
  const previous=draft(2,{id:'previous-link',sourceDraft:undefined,roleStudyId:'role',evidence:{sourceId:'cv',quote:'按日核对交接记录'}})
  const revised=draft(2,{sourceDraft:undefined,roleStudyId:'role',evidence:{sourceId:'cv',quote:'再把差异交给同事。'}})
  const [one,...extra]=mergeProfileStories([previous],[revised],source.text,source,points)
  assert.equal(extra.length,0)
  assert.equal(one.id,previous.id)
  assert.deepEqual(one.evidence,revised.evidence)
})

