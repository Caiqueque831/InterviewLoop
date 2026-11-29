import assert from 'node:assert/strict'
import test from 'node:test'
import {resumePoints, selectedResumePoints, resumePointQuote, resumeSectionHeading, reflowPdfResume} from '../src/resume-points.mjs'
import {pdfPageText} from '../src/transcript.ts'

const pageOne = [
  '教育经历', '海岑学院 | 工学硕士 2020 年 9 月-2022 年 7 月',
  '· 主修课程：设计理论、数据分析。', '· 奖项荣誉：毕业项目创新设计奖。',
  '实习经历', '季川仪器中心（现场实验室） 2022 年 8 月-2023 年 2 月', '测量助理',
  '➢ 为以下两个课题核对图纸，并将结果整理给现场同事：',
  '1) 标定箱的存放位置', '2) 外壳尺寸与复测周期',
  '➢ 参与交接记录整理。', '论文发表', 'Notes on Instrument Design',
  'Named Author, Applied Design Review, Issue 12', 'DOI: 10.1029/55/3',
  '科研及创新创业项目经历（部分）', '风洞流场传感器数据漂移评估 2024 年 9 月-至今', '项目负责人',
  '\uF09F 设计气流数据的校验顺序，核对', '风速变化与读数曲线。',
  '\uF09F 形成标定流程和交接记录。',
]
const pageTwo = [
  '实验装置振动响应数据采集', '项目成员 2023 年 9 月-2024 年 2 月',
  '\uF09F 搭建振动实验台，并对比现场记录。', '\uF09F 对比两组读数并归纳影响因素。',
  '仪器联调：Signals in Motion 2024 年', '海岑大学研究项目',
  '\uF09F 协助检查样品封装，整理温度变化记录。',
  '发明专利', '一种机箱装配与定位方法', '发明人：林某，已受理。',
  '获奖与荣誉', '先进系统设计竞赛金奖', '校园经历', '海岑学院工程设计协会负责人 2021 年-2022 年',
  'PRACTICAL SKILLS', '语言: 中文，英语', '计算机技能: 熟练掌握数据分析工具。',
]
const expected = [
  ['季川仪器中心（现场实验室）','测量助理','work',2],
  ['风洞流场传感器数据漂移评估','项目负责人','other',2],
  ['实验装置振动响应数据采集','项目成员','other',2],
  ['仪器联调：Signals in Motion',undefined,'other',1],
]

function checkPoints(source) {
  const points=resumePoints(source)
  assert.deepEqual(points.map(({organization,role,setting})=>[organization,role,setting]), expected.flatMap(([group,role,setting,count])=>Array.from({length:count},()=>[group,role,setting])))
  for (const point of points) assert.equal(source.slice(point.start,point.end),point.text)
  assert.ok(points[0].text.includes('1) 标定箱的存放位置'))
  assert.ok(points[0].text.includes('2) 外壳尺寸与复测周期'))
  assert.doesNotMatch(points.map(point=>point.text).join('\n'),/设计理论|创新设计奖|Named Author|专利|实践技能|Signals in Motion|负责人/u)
  assert.deepEqual(selectedResumePoints(source,[points[2],points[6]]),[points[2],points[6]])
  assert.equal(selectedResumePoints(source,[{start:points[2].start,end:points[4].end}]), undefined)
  return points
}

test('a multi-page academic résumé preserves positions, within-bullet sublists and exact source ranges',()=>{
  const page=lines=>pdfPageText(lines.map((str,i)=>({str,hasEOL:true,transform:[10,0,0,10,5,750-i*15],width:str.length*9})))
  const pdf=page(pageOne)+'\f'+page(pageTwo)
  const parsed=checkPoints(pdf)
  assert.equal(resumePointQuote(parsed[2],'校验顺序，核对风速变化').quote,'校验顺序，核对\n风速变化')
  const pasted=checkPoints([...pageOne,...pageTwo].join('\r\n'))
  assert.deepEqual(parsed.map(p=>p.text.replace(/\s/gu,'')),pasted.map(p=>p.text.replace(/\s/gu,'')))
})

test('marketing-like job titles within project names do not reassign two identical tasks between employers',()=>{
  const source=[
    '教育背景','兰汀大学｜市场分析 硕士','· 主修课程：调研与分析。',
    '实习经历','金榆工坊 | 用户运营 2024.03-2024.06','· 活动策划：访谈用户并记录意见。',
    '项目经历','区域品牌广告营销项目 | 团队负责人 2024.07-2024.08','· 活动策划：协调场地并提交采购清单。',
    '校园经历','兰汀大学新闻社｜主编','· 栏目策划：联络校友并安排采访。',
    '个人总结','· 编排能力：熟练掌握设计软件。','· 联系电话：18000000000','user@example.test',
  ].join('\n')
  const points=resumePoints(source)
  assert.deepEqual(points.map(p=>[p.organization,p.role,p.setting]),[
    ['金榆工坊','用户运营','work'],['区域品牌广告营销项目','团队负责人','other'],['兰汀大学新闻社','主编','campus'],
  ])
  assert.ok(points.every(p=>source.slice(p.start,p.end)===p.text))
})

test('omitted work section, English headings, academic citations and sibling numbered actions stay independent',()=>{
  const source=[
    'Education','Coastal College 2023','Coursework: Applied machine design and modeling.',
    'Research Assistant at Alder Instruments','1) Recorded the seal number.',
    '2) Compared the dispatch totals.', 'Publications','Design of an Embedded Control System',
    'A. Bell, Applied Research, Volume 9','Patents','A method for coordinated sensor feedback',
    'Campus activities','Coastal College | Club Coordinator','• Planned a robotics workshop.',
    'Practical skills','Proficient in analytical software and assisted design.',
  ].join('\n')
  assert.deepEqual(resumePoints(source).map(p=>[p.organization,p.role,p.setting,p.text]),[
    ['Alder Instruments','Research Assistant','work','Recorded the seal number.'],
    ['Alder Instruments','Research Assistant','work','Compared the dispatch totals.'],
    ['Coastal College','Club Coordinator','campus','Planned a robotics workshop.'],
  ])
})

test('a nested project heading within an employer keeps the employer and role for both projects',()=>{
  const source=['实习经历','霜岚工作室｜研究助理','项目一 光源标定','• 核对测试数据。','项目二 电机标定','• 测量电机转速。'].join('\n')
  const rows=resumePoints(source)
  assert.deepEqual(rows.map(p=>[p.organization,p.role,p.project]),[
    ['霜岚工作室','研究助理','项目一 光源标定'],['霜岚工作室','研究助理','项目二 电机标定'],
  ])
})

test('a major ending in a plausible role name stays in education, while a real campus job retains its title',()=>{
  const source=['教育经历','苍庭大学 | 数字营销','· 设计理论与数据分析专题','相关课程：市场与经营分析。','实习经历','苍庭大学 | 研究助理','· 测量样本尺寸。','个人简介：熟练使用数据分析工具。'].join('\n')
  assert.deepEqual(resumePoints(source).map(p=>[p.organization,p.role,p.setting,p.text]),[['苍庭大学','研究助理','work','测量样本尺寸。']])
})


test('formatted bilingual section labels are shared with the transcript viewer; citation lines are not section headings',()=>{
  assert.equal(resumeSectionHeading('Honours & Awards'),'background')
  assert.equal(resumeSectionHeading('PRACTICAL SKILLS'),'background')
  assert.equal(resumeSectionHeading('科研及创新创业项目经历（部分）'),'other')
  assert.equal(resumeSectionHeading('Work History'),'work')
  assert.equal(resumeSectionHeading('发明人：M. Liu'),undefined)
})

test('PDF reflow restores one paragraph per action, leaving the original page divisions and sub-list intact', () => {
  const raw = [
    '实习经历','季川工坊 | 运营实习生','• 大促运营：跟踪 GMV','覆盖率，并逐日核对领','取件数。',
    '• 访谈安排：我整理以下工作：', '1) 制定问题', '2) 核对名单', '• 对接总部并交付访谈纪要。'
  ].join('\n')
  const clean = reflowPdfResume(raw)
  assert.ok(clean.includes('跟踪 GMV覆盖率，并逐日核对领取件数。'))
  assert.ok(clean.includes('工作：\n1) 制定问题\n2) 核对名单'))
  assert.equal(clean.replace(/\s/gu,''),raw.replace(/\s/gu,''))
  assert.equal(resumePoints(clean).length,resumePoints(raw).length)
  const split = raw.replace('取件数。','\f取件数。')
  assert.equal(reflowPdfResume(split).split('\f').length,2)
  assert.ok(reflowPdfResume(split,false).includes('领取件数。'))
})
