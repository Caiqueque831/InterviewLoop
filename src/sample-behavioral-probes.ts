import type { Language } from './model'

type Probe = { question:string; answer:string }
type BilingualProbe = { zh:Probe; en:Probe }

const creative: BilingualProbe[] = [
  {
    zh:{question:'同一项会员权益，放进闪屏和信息流，你怎样分别写开头？',answer:'闪屏留给人扫一眼的时间，我会先写明能用的权益。到了信息流，我有空间交代适合什么使用场景，再把人引到相应入口。两版创意承诺的具体权益要一致。'},
    en:{question:'How would you open a splash ad and a feed creative for the same membership benefit?',answer:'I would lead a splash ad with the benefit someone can grasp at a glance. In the feed I have room to explain the use case before directing them to the relevant entry point. Both creatives should promise the same benefit.'},
  },
  {
    zh:{question:'如果闪屏的点击率比信息流高，你会先调整哪个版本？',answer:'我会先看两个位置的受众和曝光条件。想判断创意哪个表达有效，可以先在同一个位置给相似用户展示两种表达，再比较点击后的开通，这样不用把广告位的差异算到文案上。'},
    en:{question:'If the splash ad has a higher click rate, which creative would you change first?',answer:'I would first check the audience and exposure conditions. To compare wording, I would test both versions in the same placement with comparable users and follow clicks into activation. That separates the creative question from the placement difference.'},
  },
]

const payment: BilingualProbe[] = [
  {
    zh:{question:'引导点击率提升了 30%，你会怎样判断是哪一步更顺了？',answer:'这个数字能帮我看从看到引导到点击的变化。我会核对改动前后用的是哪些入口、哪些用户和同一段多长的时间，再追踪这批点击有没有走到实际开通。'},
    en:{question:'What would you check to find out which step improved when prompt click-through rose 30%?',answer:'It points to the transition from seeing a prompt to clicking. I would compare placements, audience and observation windows, then trace those clicks through to actual activation.'},
  },
  {
    zh:{question:'如果开通量也增加了，你怎么检验是不是刚才提到的引导带来的？',answer:'我会用同一入口和相似受众，保持权益和价格不变，再比较不同提示文案下的点击和完成支付。项目整体开通量提升了20%，要估计某个入口的贡献就得单独跟踪这批人。'},
    en:{question:'How would you test whether that prompt drove an increase in activations?',answer:'I would hold the placement, audience, price and benefit comparable, then compare clicks and completed subscriptions under different wording. Activations rose 20% across the project; a placement-level estimate needs its own cohort.'},
  },
]

const pitch: BilingualProbe[] = [
  {
    zh:{question:'为母婴项目比稿时，你怎样把一条社媒评论变成值得访谈的问题？',answer:'我会先找这句话对应的是哪种产品、哪一项选择顾虑，再把它变成开放的问题，请受访者讲一次实际取舍。这样能听出那条评论是在描述共同需求，还是某一次特别的体验。'},
    en:{question:'How would you turn a social comment into an interview question for the mother-and-baby pitch?',answer:'I would identify the product and purchase concern behind the comment, then ask people to describe a real choice in their own words. That helps clarify whether the comment points to a recurring need or an individual experience.'},
  },
  {
    zh:{question:'如果访谈里听到的顾虑和竞品强调的卖点不同，提案要先写哪一条？',answer:'我会先交代目标用户在什么场景下为什么犹豫，再给出竞品对同一问题的表达作为参照。策划拿到材料后，可以讨论哪一项需要在这次提案里回应，以及还要向谁确认。'},
    en:{question:'What would you put first if interviewees’ concerns differed from competitor claims?',answer:'I would lead with the target customer’s situation and reason for hesitation, then show how competitors described the same issue. Planners could judge which concern the pitch should address and what further evidence they need.'},
  },
]

const drives: BilingualProbe[] = [
  {
    zh:{question:'最好的一篇约有 40–50 条咨询，怎么追到这篇带来的实际试驾？',answer:'我会先确定咨询来自哪篇内容，再把留资、预约和到店试驾按同一批客户串起来，约定观察多长时间。周度试驾人数还有其他客源，单篇的结果要从这批人里数。'},
    en:{question:'How would you trace the roughly 40–50 enquiries on your best post through to actual drives?',answer:'I would identify the source post, then match contactable leads, bookings and attended drives within the same group of customers and time window. The store’s weekly total also includes other sources.'},
  },
  {
    zh:{question:'如果这批人里有客户先私信又到店咨询，你会怎么计数？',answer:'先核对是否同一个人，同一条获客线索只记一次，互动和到店记录单独保留。汇报试驾时以实际到场为准，也可以另列预约，帮助门店看出流失在哪一步。'},
    en:{question:'What if someone from that group sends a message and later makes another enquiry in the showroom?',answer:'I would check whether both interactions belong to the same person and count that lead once. I would keep the visits and messages as interactions, and report attended drives separately from bookings.'},
  },
]

const programme: BilingualProbe[] = [
  {
    zh:{question:'你提到项目协同效率提升了 50%。如果要看某次申报交接改善多少，你会怎么取数？',answer:'我会先选一种申报，把第一次提交和接收方确认可用定成起止点，再比两期的耗时、往返次数和办理量。这样能对上模板和提交流程影响的那段工作。'},
    en:{question:'How would you measure one application handover separately from the reported 50% project efficiency improvement?',answer:'I would choose one type of submission, define the start and acceptance points, and compare elapsed time, clarification requests and workload across comparable rounds. That isolates the work the template or submission process could affect.'},
  },
  {
    zh:{question:'如果这一轮办理量变少了，你还会直接比较两轮总耗时吗？',answer:'我会把办理量放在旁边，再看同类申报从提交到确认的单次耗时。如果两期的复杂程度不同，也要拆开观察，才能判断下一次应当改模板还是改交接方式。'},
    en:{question:'Would you compare total elapsed time directly if the second round had fewer applications?',answer:'I would show the workload and compare per-submission time for similar applications. If their complexity also changed, I would examine them separately before deciding whether to revise the template or the handover.'},
  },
]

export function sampleBehavioralProbes(storyIndex:number, steps:readonly string[], language:Language, primary:Probe[], alternate:Probe[]):Probe[] {
  const inLanguage = (rows:BilingualProbe[]) => rows.map(row => row[language])
  switch (storyIndex) {
    case 0:
      if (steps.some(step => ['offer','goalAction','innovationAction'].includes(step))) return alternate
      if (steps.some(step => ['creative','leadershipAction','prioritiesAction'].includes(step))) return inLanguage(creative)
      if (steps.includes('influenceAction')) return primary
      return inLanguage(payment)
    case 1:
      if (steps.some(step => step === 'reportScope' || step === 'reportCompare' || step === 'reportUse')) return alternate
      if (steps.includes('pitch')) return inLanguage(pitch)
      return primary
    case 2:
      if (steps.includes('trace')) return inLanguage(drives)
      return steps.includes('listen') || steps.includes('leadershipAction') ? primary : alternate
    case 3:
      if (steps.includes('influenceAction')) return alternate
      if (steps.includes('compare')) return inLanguage(programme)
      return steps.includes('report') ? alternate : primary
    default:
      return primary
  }
}
