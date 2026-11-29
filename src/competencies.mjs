// Stable labels allow the role portrait and résumé stories to refer to the same ability.
// The final column recognizes older, narrower labels on saved stories.
const families = [
  ['活动策划', 'Campaign planning', /活动策划|运营活动策划|活动规划|营销活动设计|campaign plan|event plan/iu],
  ['市场分析', 'Market analysis', /市场(?:与商品|和商品|及商品)?分析|市场研究|市场调研|竞品分析|market (?:research|analy)|competitive analys/iu],
  ['经营管理', 'Operations management', /经营管理|经营分析与运营迭代|经营策略|运营管理|operations management|business management/iu],
  ['数据分析', 'Data analysis', /数据|统计|指标分析|分析数据|(?:inventory|sales|quantitative|business|data|performance) analy[szt]|analytics|statistic/iu],
  ['逻辑分析', 'Analytical thinking', /逻辑|结构化|批判性|logical|analytical thinking|critical thinking|structured thinking/iu],
  ['沟通协作', 'Communication and collaboration', /沟通|协作|协调|协同|合作|说服|表达|团队配合|影响力|negotiat|communicat|collaborat|coordinat|teamwork|influenc|stakeholder/iu],
  ['执行推进', 'Execution', /执行|推进|落地|项目管理|追踪闭环|project management|execut|implementation|delivery/iu],
  ['问题解决', 'Problem solving', /问题解决|解决问题|经营诊断|原因排查|问题诊断|流程优化|problem.solving|diagnos|troubleshoot|process improvement/iu],
  ['用户洞察', 'Customer insight', /用户洞察|需求洞察|用户研究|消费者洞察|客户洞察|customer insight|consumer insight|user research/iu],
  ['创新能力', 'Innovation', /创新|创意|新方法|innovation|creativ/iu],
  ['目标管理', 'Goal setting and prioritization', /目标|优先级|资源分配|目标拆解|计划管理|prioriti[sz]|goal.setting|goal management|resource allocation/iu],
  ['领导力', 'Leadership', /领导|带领团队|团队管理|leadership|team leadership/iu],
  ['学习能力', 'Learning agility', /学习|快速上手|知识迁移|learning|upskill/iu],
  ['抗压能力', 'Resilience', /抗压|适应变化|韧性|resilien|adaptability|under pressure/iu],
  ['复盘优化', 'Experimentation and improvement', /复盘|试点设计|实验设计|持续优化|experimenta|evaluation|continuous improvement/iu],
  ['商业判断', 'Business judgment', /商业判断|商业敏感|商业洞察|战略判断|商业思维|business judg|commercial acumen|business acumen/iu],
]

export const competencyOptions = (language = 'zh') => families.map(([zh, en]) => language === 'en' ? en : zh)

export function generalCompetency(value, language = 'zh') {
  if (typeof value !== 'string' || !value.trim()) return ''
  const name = value.trim()
  const found = families.find(([zh, en]) => name === zh || name.toLowerCase() === en.toLowerCase())
    ?? families.find(([, , legacy]) => legacy.test(name))
  return found ? found[language === 'en' ? 1 : 0] : ''
}

// Preserve each quoted duty as a slice of the original. PDF extraction may put several
// numbered duties on one line or mix full-width and ASCII punctuation.
const listMarker = /[（(](?:[1-9]\d?|[一二三四五六七八九十]+)[）)]|(?:[1-9]\d?|[一二三四五六七八九十]+)(?:[、．）)]|\.(?!\d))/gu
const dutyVerb = /^(?:负责|收集|制定|分析|协调|组织|推进|开展|管理|参与|执行|规划|设计|跟踪|协助|落实|监控|优化|对接|建立|维护|评估|支持|拆解|根据|通过|结合)/u

// A period before a new sentence is distinct from the points in decimals,
// titles, initials and common abbreviations such as “e.g. SQL”.
const abbreviationEnd = /\b(?:[a-z]|(?:[a-z]\.)+[a-z]|mr|mrs|ms|dr|prof|sr|jr|st|no|nos|fig|figs|dept|inc|ltd|corp|vs|etc|incl|approx|est|avg)\.$/iu

function englishDutySentences(line) {
  const parts = []
  let start = 0
  for (const stop of line.matchAll(/[.!?]["”’')\]]?(?:\s+(?=[\p{Lu}\p{Script=Han}])|(?=\p{Script=Han}))/gu)) {
    const end = stop.index + stop[0].trimEnd().length
    if (stop[0][0] === '.' && abbreviationEnd.test(line.slice(start,stop.index + 1))) continue
    parts.push(line.slice(start,end))
    start = stop.index + stop[0].length
  }
  parts.push(line.slice(start))
  return parts
}

export function dutyPassages(value) {
  const result = []
  const pieces = value.match(/[^。！？；;\r\n]+[。！？；;]?/gu) ?? []
  for (const piece of pieces) {
    const line = piece.trim().replace(/^[•●▪◆·*\-]\s+/u,'')
    let start = 0, numbered = false
    const keep = end => {
      const quote = line.slice(start,end).trim()
      if (quote && !/^[。！？；;]+$/u.test(quote)) result.push(...englishDutySentences(quote))
    }
    for (const match of line.matchAll(listMarker)) {
      const index = match.index, end = index + match[0].length
      if (index && /[\dA-Za-z_.]/u.test(line[index-1])) continue
      const after = line.slice(end).trimStart()
      if (!after || /^[\d%‰]/u.test(after)) continue
      if (index && !numbered && !/\s$/u.test(line.slice(0,index)) && !dutyVerb.test(after)) continue
      keep(index)
      start = end
      numbered = true
    }
    keep(line.length)
  }
  return result
}

export function stripDutyMarker(value) {
  return dutyPassages(value).join('\n')
}
