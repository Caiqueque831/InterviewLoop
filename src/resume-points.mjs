export function hasResumeAction(passage) {
  const line = passage.trim().replace(/^[•·\-*]\s*/u, '').replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu,'')
  if (backgroundDetail(line)) return false
  if (/^(?:(?:专业|个人|核心|技术)?技能|工具|课程|特长|擅长|熟练(?:掌握|使用)?|technical skills|skills|proficiencies|tools|coursework)\s*[:：]/iu.test(line)) return false
  if (/^(?:数据分析|沟通(?:能力|协作)?|跨部门协作|项目管理|团队合作|抗压能力|问题解决|领导力|SQL|Excel|Python|R|Power BI|Tableau|Data analysis|Communication|Project management|Teamwork)(?:\s*[,，、/|·]\s*(?:[\p{Script=Han}]{2,7}|[A-Za-z][A-Za-z +#.]*))*[。.]?$/iu.test(line)) return false
  const action = /负责|协同|协调|设计|组建|联络|参与|开发|搭建|优化|监控|跟踪|对比|走访|验证|访谈|开展|复核|分析|测量|策划|推动|联系|安排|排查|拆解|执行|处理|实现|运营了|整理|检查|完成|改进|撰写|沟通|调研|组织|带领|建立|比较|制作|测试|迭代|推进|收集|上线|创建|实施|指导|支持|交付|编写|绘制|培训|审阅|生产|记录|核对|衡量|试验|修复|测算|审核|修改|重构|识别|发现|解决|维护|标注|复盘|打磨|降低|访查|重写|协助|提取|改善|转化|形成|提供参考|系统学习/u
  return action.test(line) || /^(?:我|通过|根据|将|把|用|对)(?:.{6,})/u.test(line)
    || /\b(?:I|we)\s+\w+|\b(?:led|built|ran|wrote|made|met|spoke|taught|took|set up|[a-z]+ed)\b/iu.test(line)
    || /(?:梳理|主导|对接|归因|分层|拆分|划分|筛选|评估|诊断|抽样|制定|跟进|支撑|统筹|挖掘|比对|策展|整合|落地|承接|输出|盘点|核验|核查|归纳|汇总|提报|撰稿|上线|提炼)/u.test(line)
    || /\b(?:monitoring|coordinating|developing|reconciling|analy[sz]ing|tracking|planning|interviewing|testing)\s+[a-z]+\s+[a-z]+/iu.test(line)
}

// The offsets always index the untouched source string, including PDF wrapping.
const campus = /校园|校内|学生会|志愿者协会|社团|大学|学院|university|college|student (?:society|union|club)|campus/iu
const roleTerms = /实习(?:生)?|经理|主管|负责人|工程师|助理|专员|分析师|研究员|顾问|运营|营销|招商|市场推广|品牌推广|数据分析|业务拓展|产品策划|产品设计|研发|设计师|会计|项目管理|\b(?:intern(?:ship)?|manager|analyst|engineer|associate|coordinator|assistant|director|lead|researcher)\b/iu
const orgSuffix = /(?:公司|集团|银行|学院|大学|学校|中心|研究所|基金会|协会|工作室|实验室|科技|物流|零售|商贸|传媒|\b(?:Ltd|Inc|LLC|University|College|Labs))$/iu
const namedRole = /(?:行业运营|招商运营|店铺运营|商家运营|品牌营销|品牌推广|市场推广|市场营销|产品运营|运营管理|电商运营|用户运营|内容运营|渠道运营|活动运营|直播运营|增长运营|商业运营|业务拓展|数据分析|产品策划|品牌策划|项目管理)(?:实习生?|专员|助理|经理|主管)?$/u
const roleTail = /(?:[电商市场商品产品用户内容活动策略商业增长渠道数据项目品牌供应链技术软件人力财务行业业务国际研发设计分析运营营销经理助理研究工程师专员顾问招聘培训区域]+(?:实习生?|经理|助理|专员|分析师|工程师|负责人)|实习生|负责人)$/u
const englishRoleTail = /\b(?:(?:senior|junior|assistant|associate|regional|summer|marketing|research|sales|supply chain|data|inventory|business|product|project|operations|software|design|quality|finance|financial|brand|campaign|customer|account|graduate|strategy|programme|program)\s+)*(?:intern(?:ship)?|manager|analyst|engineer|associate|coordinator|assistant|director|lead|researcher)(?:\s+intern)?$/iu
const topicStart = /^(?:【[^】\n]{1,28}】|\[[^\]\n]{1,34}\]|[^：:，,。！!？?；;\n]{2,22}[:：])/u
const projectHeading = /^(?:(?:项目|案例)(?:\s*[：:]|\s*(?:[一二三四五六七八九十]+|\d+)[\s、：:.．])|(?:project|case)\s*(?:[:：]|\d+\b|[A-Z]\s*[:—–]))/iu
const dateToken = String.raw`(?:(?:19|20)\d{2}(?:\s*年(?:\s*\d{1,2}\s*月)?|\s*[./-]\s*\d{1,2}(?!\d))?|(?:jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\s+(?:19|20)\d{2})`
const dates = new RegExp(dateToken+String.raw`\s*[-–—~～至到]\s*(?:`+dateToken+'|至今|今|present|current)','giu')
const endDate = new RegExp(String.raw`(?:^|\s)`+dateToken+'$','iu')
const cleanHeading = value => value.replace(dates,' ').replace(endDate,'').replace(/^[\s|｜,，·—–-]+|[\s|｜,，·—–-]+$/gu,'').trim()
const isHeadingText = text => text.length <= 150 && !/[。！!？?；;：:]/u.test(text)
const position = /(?:实习生?|负责人|项目成员|研究成员|团队成员|课题组成员|组长|队长|主编|编辑|干事|大使|主席|会长|部长|专员|助理|工程师|协调员|经理|主管|分析师|研究员|顾问|产品设计师|设计师|项目管理|运营|营销|研发|teacher|intern(?:ship)?|manager|analyst|engineer|associate|coordinator|assistant|director|lead(?:er)?|member|researcher|editor|ambassador)$/iu
const roleLine = value => value.length<=65 && isHeadingText(value) && position.test(value) && !/^(?:我|作为|负责(?!人)|协助|参与|通过|设计并|优化|I\s|we\s)/iu.test(value)
const settingName = value => value.replaceAll('&','and').replace(/[\s:：_•·｜|]/gu,'').replace(/[(（](?:部分|精选|selected)[)）]$/iu,'')
export function resumeSectionHeading(value) {
  const key=settingName(value)
  if (/^(?:(?:相关|个人|专业)?(?:实习|见习|工作|职业|任职)(?:经历|经验|实践)?|(?:professional|work|employment|internship)experience|(?:work|employment)history|internships|employment|experience)$/iu.test(key)) return 'work'
  if (/^(?:校园(?:实践|项目|活动|经历|经验)?|校内(?:活动|实践|经历)|社团(?:经历|活动)|志愿(?:经历|活动|服务)|campus(?:experience|activities)|extracurricular(?:experience|activities)?|volunteering)$/iu.test(key)) return 'campus'
  if (/^(?:(?:科研及创新创业|科研与创新创业|创新创业|研究|科研|学术|实践)?项目(?:经历|经验|实践)?|(?:科研|学术研究|研究)经历|(?:selected|personal|academic|research)?projects?|(?:project|research)experience|(?:researchandprojects|projectsandresearch))$/iu.test(key)) return 'other'
  if (/^(?:教育(?:背景|经历)?|(?:个人|专业|职业|实用|技术|核心)?技能(?:专长)?|语言(?:能力)?|(?:专业|核心)能力|(?:主要|主修|相关)?课程|(?:发表)?论文(?:发表|成果)?|学术成果|(?:发明|授权)?专利|(?:荣誉|获奖|奖项)(?:与|及|和)?(?:奖励|荣誉|奖项|证书|经历)?|证书|联系方式|个人(?:总结|评价|简介|信息)|自我评价|求职意向|education(?:albackground)?|academicbackground|educationandtraining|(?:technical|practical|professional|language)?skills|(?:selected|academic)?publications(?:andpatents)?|patents|awards(?:andhonou?rs)?|honou?rs(?:andawards)?|certifications|(?:professional|personal)?(?:summary|profile)|interests|coursework|languages|contact(?:information)?)$/iu.test(key)) return 'background'
}
function backgroundDetail(line) {
  return /^(?:(?:主修|核心|主要|相关)?课程|奖项荣誉|所获奖项|荣誉奖项|荣誉奖励|荣誉证书|获奖情况|教育背景|个人简介|个人总结|自我评价|核心能力|个人技能|办公工具|证书|语言|专业排名|绩点|发明人|作者|专利号|论文题目|学历|求职方向|联系方式|电子邮箱|邮箱|电话|联系电话|手机号|通信地址|出生日期|现居地|外语水平|语言能力|计算机技能|个人评价|其他能力|relevant coursework|coursework|education|skills|certifications|honou?rs|email|phone|contact|doi)\s*[:：]/iu.test(line)
    || /^(?:[\p{L}\p{N}.+_-]+@[a-z\d.-]+\.[a-z]{2,}|[+()\d\s-]{7,}\s*[|｜·]\s*[\w.+-]+@)/iu.test(line)
    || /^[^，。；：:\n]{1,16}[:：]\s*(?:熟练(?:掌握|使用|运用)|精通|了解并掌握|proficient (?:in|with))\s*/iu.test(line)
}
function employerHeading(text,next,section) {
  const bare=cleanHeading(text)
  if (!bare || bare.length>150 || /[。！？!?；;]/u.test(bare)) return
  const nextRole=next && !next.marked && cleanHeading(next.text)
  // A research title can contain action verbs or a bilingual colon. A separate position
  // line (or the named academic programme) before its bullets establishes the boundary.
  if (nextRole && (roleLine(nextRole) || section==='other' && /(?:大学|学院)(?:科研|研究)项目$|(?:university|college|institute) research (?:project|programme?)$/iu.test(nextRole)) && !projectHeading.test(bare)) {
    return {organization:bare,role:roleLine(nextRole)?nextRole:undefined,consumeNext:true}
  }
  if (!isHeadingText(bare) || projectHeading.test(bare)) return
  const parts=bare.split(/\s*[|｜\t]\s*|\s+[—–-]\s+|[　\s]{2,}|\s*[·•]\s*|\s*[,，]\s*/u).map(s=>s.trim()).filter(Boolean)
  const organizationLike=value=>orgSuffix.test(value) || /(?:项目|课题|中心[（(].+[)）])$/u.test(value) || /^[\p{Lu}][A-Za-z. &’-]*(?: [\p{Lu}][A-Za-z. &’-]*)*$/u.test(value)
  let organization, role
  if (parts.length>1) {
    if (roleLine(parts.at(-1))) {organization=parts.slice(0,-1).join(' ');role=parts.at(-1)}
    else if (roleLine(parts[0])) {organization=parts.slice(1).join(' ');role=parts[0]}
    else if (orgSuffix.test(parts[0]) || campus.test(parts[0]) || text.replace(dates,'')!==text) {
      organization=parts[0];role=parts.slice(1).join(' ')
    }
  } else if (roleTerms.test(bare) || position.test(bare)) {
    const english=/^(.+?)\s+(?:at|@)\s+(.+)$/iu.exec(bare)
    const separated=/^(.+?)\s+([^\s]+)$/u.exec(bare)
    const joined=bare.match(namedRole) ?? bare.match(roleTail)
    const englishJoined=bare.match(englishRoleTail)
    if (english && roleLine(english[1])) {organization=english[2];role=english[1]}
    else if (separated && /\p{Script=Han}/u.test(separated[2]) && roleLine(separated[2])) {organization=separated[1];role=separated[2]}
    else if (englishJoined?.index>0) {organization=bare.slice(0,englishJoined.index);role=englishJoined[0]}
    else if (joined?.index>0) {organization=bare.slice(0,joined.index);role=joined[0]}
    else if (roleLine(bare)) {organization='';role=bare}
  } else if (orgSuffix.test(bare) && !hasResumeAction(bare)) organization=bare
  // An explicit project-title | project-role header can include action words such as development or design.
  const namedProjectRole = section==='other' && /[|｜\t]/u.test(bare) && role && roleLine(role)
  if (organization===undefined || (hasResumeAction(organization) && !organizationLike(organization) && !namedProjectRole)) return
  return {organization:cleanHeading(organization),role}
}

const bulletMarker = /[•●▪◦◆▶➢■➤‣▸❖\uF09F①-⑳]|^\s*[-*–—·]\s+|(?:^|(?<=[\s。；;]))(?:[（(](?:\d{1,2}|[一二三四五六七八九十]+)[）)]|(?:\d{1,2}|[一二三四五六七八九十]+)[、）)]|\d{1,2}\.(?!\d)\s+)/gu
function physicalRows(source) {
  const rows = []
  let hangingBullet = false
  for (const line of source.matchAll(/[^\r\n\f]+/gu)) {
    if (!line[0].trim()) continue
    const sharedHeader=/^([^•]+)\s*•\s*([^•]+)$/u.exec(line[0])
    if (sharedHeader && isHeadingText(sharedHeader[1]) && roleLine(cleanHeading(sharedHeader[2]))) {
      const raw=line[0], text=raw.trim(), start=line.index+raw.length-raw.trimStart().length
      rows.push({start,end:start+text.length,text,marked:false}); hangingBullet=false
      continue
    }
    const cuts = [...line[0].matchAll(bulletMarker)].map(m=>({index:m.index,size:m[0].length,marked:true,ordinal:/^[（(]?(\d{1,2})[.、)）]/u.exec(m[0].trim())?.[1]}))
    // Two explicitly named tasks on the same physical line still have separate evidence.
    for (const m of line[0].matchAll(/[；;。]\s*(?=(?:【[^】]{1,20}】|[^：:，,。；;\s]{2,14}[：:]))/gu)) {
      cuts.push({index:m.index+m[0].length,size:0,marked:true})
    }
    cuts.sort((a,b)=>a.index-b.index)
    let from=0, marked=hangingBullet, ordinal
    hangingBullet=false
    const keep = end => {
      const raw=line[0].slice(from,end), text=raw.trim()
      if (!text) return
      const start=line.index+from+(raw.length-raw.trimStart().length)
      rows.push({start,end:start+text.length,text,marked,ordinal})
    }
    for (const cut of cuts) {keep(cut.index); from=cut.index+cut.size; marked=true; ordinal=cut.ordinal}
    keep(line[0].length)
    if (cuts.length && !line[0].slice(from).trim()) hangingBullet=true
  }
  return rows
}

export function resumePoints(source) {
  const rows = physicalRows(source)
  const points = []
  let organization='', role, project, projectRole, section, setting='other', active, nested=0
  for (let i=0;i<rows.length;i++) {
    const row=rows[i], next=rows[i+1]
    const heading=!row.marked && resumeSectionHeading(row.text)
    if (heading) {
      section=heading; setting=heading; organization=''; role=undefined; project=undefined; projectRole=undefined; active=undefined; nested=0; continue
    }
    if (backgroundDetail(row.text) || i===0 && /[|｜]/u.test(row.text) && next && backgroundDetail(next.text)) {active=undefined; nested=0; continue}
    // A marked line belongs to its parent entry, even when it mentions another
    // organisation, professor, published paper or someone's job title.
    const header=!row.marked && employerHeading(row.text,next,section)
    if (section==='background') {
      // Some one-page résumés omit the work section heading after their degree.
      if (!header?.organization || !header.role || !roleLine(header.role)) continue
      const headingText = row.text + (header.consumeNext ? ' '+next.text : '')
      const academic = /(?:本科|学士|硕士|博士|专业[（(]|bachelor|master|degree)/iu.test(headingText)
        || campus.test(header.organization) && !/(?:助理|实习|经理|专员|负责人|研究员|assistant|intern|manager|researcher)/iu.test(header.role)
      if (academic) continue
      section=undefined
    }
    if (header) {
      if (header.organization || !organization) organization=header.organization
      role=header.role; project=undefined; projectRole=undefined
      const studentActivity=/校园|学生会|社团|俱乐部|社联|campus|student (?:society|union|club)/iu.test(organization+' '+(role??''))
      const academicJob=/实习|研究助理|科研助理|研究员|研究工程师|research assistant|intern(?:ship)?|researcher/iu.test(role??'')
      if (section==='other' || section==='campus') setting=section
      else if (!academicJob && (studentActivity || campus.test(organization) && section!=='work')) setting='campus'
      else if (section==='work' || role) setting='work'
      else setting=campus.test(organization) ? 'campus' : 'other'
      if (header.consumeNext) i++
      active=undefined; nested=0; continue
    }
    if (!row.marked && projectHeading.test(row.text) && row.text.length<100 && !/[。；;]/u.test(row.text)) {
      project=cleanHeading(row.text); projectRole=undefined
      const nextRole=next && !next.marked && cleanHeading(next.text)
      if (nextRole && roleLine(nextRole)) {projectRole=nextRole;i++}
      active=undefined; nested=0; continue
    }
    if (!row.marked && !cleanHeading(row.text)) {active=undefined; nested=0; continue}
    if (/^(?:教学示例简历|示例简历|sample r[ée]sum[ée]|fictional r[ée]sum[ée])(?:[｜|·:：]|\s|$)/iu.test(row.text)) {active=undefined; continue}
    // A numbered list after a lead-in belongs to that main bullet. Preserve
    // its markers and line breaks inside the original, single evidence span.
    if (row.ordinal && active?.marked && (Number(row.ordinal)===1 && /[:：]\s*$/u.test(active.text) || nested && Number(row.ordinal)===nested+1)) {
      nested=Number(row.ordinal); active.end=row.end; active.text=source.slice(active.start,row.end); continue
    }
    if (row.marked) nested=0
    const wrapped = active && !row.marked && !topicStart.test(row.text)
      && !/\n\s*\n/u.test(source.slice(active.end,row.start).replace(/\s*\f\s*/gu,'\f'))
      && (!/[。.!！？?；;]$/u.test(active.text) && (
        active.marked || /[,，、：:]$/u.test(active.text) || !hasResumeAction(row.text) || /^[a-z]/u.test(row.text)
      ) || active.marked && (!hasResumeAction(row.text) || /^(?:最终|随后|结果|因此|这使得|as a result|this (?:meant|reduced|improved))/iu.test(row.text)))
    if (wrapped) {
      active.end=row.end; active.text=source.slice(active.start,row.end)
    } else {
      active={start:row.start,end:row.end,text:row.text,organization:organization || project || '',...((projectRole || role)?{role:projectRole || role}:{}),...(project?{project}:{}),setting,marked:row.marked}; points.push(active)
    }
  }
  return points.filter(point=>hasResumeAction(point.text)).map(({marked,...point})=>point)
}

// Project sections describe both professional assignments and classroom or club activities.
// Keep the original setting and role for display; the returned name identifies eligible professional project evidence.
export function professionalProjectName(point) {
  if (!point || point.setting === 'campus') return ''
  const name = (point.project || (point.setting === 'other' ? point.organization : '') || '').trim()
  const role = point.role || ''
  if (/课程(?:作业|项目|设计|实践)|课堂|学生(?:社团|会)|校园(?:活动|比赛)|社团|校赛|毕业(?:设计|论文)|coursework|class(?:room)? (?:project|assignment)|capstone|student (?:club|competition)|campus event/iu.test(name + ' ' + role)) return ''
  if (point.setting === 'work') {
    if (name) return name
    const named = /(?:项目|课题)[“「《"]([^”」》"\n]{3,100})[”」》"]/u.exec(point.text)
    return named?.[1]?.trim() || ''
  }
  if (!name || !point.project && /(?:有限公司|集团|大学|学院|研究所|协会|university|college|\binc\.?|ltd\.?)$/iu.test(name) || !/(?:项目|课题|技术|研究|研发|团队|工程|交付|产品|咨询|设计)(?:负责人|成员|组长|助理|工程师|顾问|经理)|project (?:lead|manager|member)|(?:research|technical|engineering) (?:assistant|lead|engineer|member)|principal investigator/iu.test(role)) return ''
  // A named engineering/research deliverable, or a named professional engagement with a real partner.
  const project = /算法|系统|模型|建模|预测|检测|工艺|机器人|软硬件|工业|平台.{0,8}(?:应用|开发|研发)|技术(?:研究|开发)|(?:(?:咨询|商业|调研|运营|品牌|设计)(?:顾问|服务|试点|项目))|forecast|prototype|system|industrial|model(?:ling)?|engineering|sensor|detection|client (?:research|engagement)|consulting/iu.test(name)
  const partner = /(?:受.{2,16}委托|受托|为.{2,25}(?:企业|公司|客户).{0,12}(?:交付|设计|开发)|与.{2,35}(?:企业|公司|研究所|实验室).{0,12}(?:合作|开展)|commissioned by|delivered to a client|in partnership with)/iu.test(point.text)
  return project || partner ? name : ''
}

export function selectedResumePoints(source, selection) {
  const points=resumePoints(source)
  if (selection === undefined) return points
  if (!Array.isArray(selection) || selection.some(row=>!Number.isInteger(row?.start) || !Number.isInteger(row?.end))) return
  const keys=new Set(selection.map(row=>row.start+'-'+row.end))
  const selected=points.filter(point=>keys.has(point.start+'-'+point.end))
  return selected.length===keys.size ? selected : undefined
}

// Treat PDF line folding as presentation. Keep English word boundaries and every
// non-whitespace character, and map the matched passage back to the unmodified UTF-16 text.
function foldLayout(text) {
  let value=''
  const positions=[]
  for (const run of text.matchAll(/\S+|\s+/gu)) {
    const raw=run[0], start=run.index
    if (/^\s/u.test(raw)) {
      const before=text[start-1], after=text[start+raw.length]
      if (!before || !after || /[\p{Script=Han}，。！？、；：]/u.test(before+after)) continue
      value+=' '; positions.push(start)
    } else {
      value+=raw
      for(let i=0;i<raw.length;i++) positions.push(start+i)
    }
  }
  return {value,positions}
}

export function resumePointQuote(point, quote) {
  if (typeof quote!=='string' || !quote.trim()) return
  const needle=quote.trim(), exact=point.text.indexOf(needle)
  if (exact>=0) {
    if (point.text.indexOf(needle,exact+1)>=0) return
    return {quote:needle,start:point.start+exact,end:point.start+exact+needle.length}
  }
  const source=foldLayout(point.text), search=foldLayout(needle).value
  const hit=source.value.indexOf(search)
  if (!search || hit<0 || source.value.indexOf(search,hit+1)>=0) return
  const start=source.positions[hit], end=source.positions[hit+search.length-1]+1
  return {quote:point.text.slice(start,end),start:point.start+start,end:point.start+end}
}

// Fold typesetting within an identified bullet while retaining nested lists and page boundaries.
export function reflowResumePoint(text) {
  return text.replace(/([^\s])[^\S\r\n\f]*\r?\n[^\S\r\n\f]*(?=([^\s]))/gu, (match, last, first, index) => {
    const next = text.slice(index + match.length)
    if (/^(?:[•●▪◦◆▶➢■➤‣▸❖\uF09F①-⑳]|[-*–—·]\s|[（(]?\d{1,2}[.、)）]\s*)/u.test(next)) return last + '\n'
    const separator = /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u.test(last + first) || /[-/]/u.test(last) ? '' : ' '
    return last + separator
  })
}

export function reflowPdfResume(text, keepPages = true) {
  let start = 0
  const parts = []
  for (const point of resumePoints(text)) {
    const pointText = keepPages ? point.text : point.text.replace(/\s*\f\s*/gu, '\n')
    parts.push(text.slice(start, point.start), reflowResumePoint(pointText))
    start = point.end
  }
  parts.push(text.slice(start))
  return parts.join('')
}
