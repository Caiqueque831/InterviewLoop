import { v8Recordings } from './legacy-samples/recordings-v8'
import { marketingReview } from './sample-marketing-review'
import integratedTranscript from '../public/demo-materials/interview-integrated.txt?raw'
import transcriptV6 from './legacy-samples/interview-v6.txt?raw'
import transcriptV5 from './legacy-samples/interview-v5.txt?raw'
import { sampleNames } from './sample-identity'
import previousResume from './legacy-samples/resume-v1.txt?raw'
import previousTranscript from './legacy-samples/interview-v1.txt?raw'
import resumeV2 from './legacy-samples/resume-v2.txt?raw'
import transcriptV2 from './legacy-samples/interview-v2.txt?raw'
import resumeV3 from './legacy-samples/resume-v3.txt?raw'
import transcriptV3 from './legacy-samples/interview-v3.txt?raw'
import resume from '../public/demo-materials/resume.txt?raw'
import jd from '../public/demo-materials/job-description.txt?raw'
import transcript from '../public/demo-materials/interview.txt?raw'

export const demoMaterials = [
  { key: 'resume', label: '示例简历 / Sample résumé', name: '林禾', file: 'resume.txt', text: resume },
  { key: 'job', label: '职位描述 / Job description', name: sampleNames.company[0] + ' · ' + sampleNames.role[0], file: 'job-description.txt', text: jd },
  { key: 'transcript', label: '面试问答 / Interview questions and answers', name: '市场营销与运营培训生 · 业务面', file: 'interview.txt', text: transcript },
] as const

export { sampleTarget } from './sample-roles'
export const sampleResumeText = resume.trim()
export const previousSampleResume = previousResume.trim()
export const previousSampleTranscript = previousTranscript.trim()
export const v2SampleResume = resumeV2.trim()
export const v2SampleTranscript = transcriptV2.trim()
export const v3SampleResume = resumeV3.trim()
export const v3SampleTranscript = transcriptV3.trim()
export const v5SampleTranscript = transcriptV5.trim()
export const v6SampleTranscript = transcriptV6.trim()
export function sampleDocumentText(value: string) { return value.replace(/\r\n?/gu, '\n').trim() }
export function isKnownSampleTranscript(value: string) {
  const clean = sampleDocumentText(value)
  return [...Object.values(v8Recordings).map(recording => recording.text), transcript.trim(), integratedTranscript.trim(), v6SampleTranscript, v5SampleTranscript, v3SampleTranscript, v2SampleTranscript, previousSampleTranscript].includes(clean)
}
export function sampleTranscriptContains(source: string, turn: { question: string; answer: string }) {
  const compact = (text: string) => text.replace(/\s+/gu, '')
  return isKnownSampleTranscript(source) && compact(source).includes(compact('面试官：' + turn.question + '候选人：' + turn.answer))
}

export const demoStories = [
  {
    title: '腾讯音乐娱乐集团 · 会员增长与付费引导', skill: '数据分析',
    actionQuote: '在用户路径中新增 4 处付费引导，调整 Banner 和弹窗文案。',
    requirement: '面向不同用户规划内容和权益，跟踪点击、留资或付费表现，解释指标变化。',
    question: '在酷狗改会员弹窗时，你怎么决定先讲哪项权益？',
    focus: '沿一条付费路径，说明为什么调整入口、怎样写提示，以及两个指标分别回答什么。',
    source: '会员开通量提升 20%，付费引导点击率提升 30%。',
    script: [
      '我在酷狗唱唱做 VIP 和超级 SVIP 推广时，有个问题：广告能让人看到会员，可用户刚对某项权益感兴趣，未必知道开通后能用在哪里。我的任务是把权益放回用户做决定的那一步，让他看懂为什么值得点进去。',
      '第一，我先沿着用户从接触推广到考虑付费的路径往回看。以信息流入口为例，一张广告能说清的内容有限；用户点进来之后，接下来需要回答的是“这个权益跟我刚才想做的事有什么关系”。把两个时刻拆开，我才知道哪段话适合放在广告里，哪段该留到产品里。',
      '第二，我按付费意愿安排不同的表达。对已经有兴趣的人，多版素材在闪屏、信息流等位置展示对应权益；对还在犹豫的人，我用会员搭配权益的低价礼包，让他先看清花这笔钱换到什么。',
      '第三，我把调整落到四处付费引导，改了 Banner 和弹窗的文案。写每一句时，我会读一遍用户点下去前后的话：入口答应的权益，下一步还能不能找到？这样既能吸引点击，也避免让人点进去再猜一次。',
      '项目里，引导点击率提升了 30%，会员开通量提升了 20%。以后再改入口，我会把同一批人的曝光、点击、开通连起来看。假如点击先涨、开通没跟上，我会优先检查权益说明和实际开通条件能不能对上。',
    ].join('\n\n'),
    followUps: [
      { question: '如果只能先改一句提示，你怎么判断该删什么、留下什么？', answer: '我会把自己放回用户刚才想完成的那件事，先读出会员权益到底能帮他做什么，再读按钮会把他带到哪里。能从上下文看懂的宣传语可以删，决定费用和权益的条件要留下。然后只改这句话，方便比较表现。' },
      { question: '你说只改一句话。改完点击多了，怎样看它有没有帮助开通？', answer: '我会选同一个入口，在相同权益、相似用户和相同观察期下，对比曝光后的点击和点击后的开通。如果只找到总体开通量，我会先报入口点击的变化，再去核对这批点击后续是否完成支付。' },
    ],
    task: '举一个入口说明它要解决的用户疑问，再分别解释引导点击和会员开通。',
  },
  {
    title: '奥美广告 · 品牌调研与竞品月报', skill: '市场分析',
    actionQuote: '参与饮品品牌的前期策划，对照竞品的口味、成分和营销策略，协助组织内部盲测、问卷和定性用户调研，整理用户口味偏好。',
    requirement: '综合消费者访谈、产品调研和竞品信息，为品牌策划与传播提案提供依据。',
    question: '在奥美期间，你是怎么为一个饮品品牌做前期调研的？',
    focus: '从一次饮品提案出发，讲清如何把口味和成分的观察变成调研问题，再把反馈交给策划。',
    source: '协助组织内部盲测、问卷和定性用户调研，整理用户口味偏好。',
    script: [
      '在奥美做饮品品牌的前期策划时，策划同事需要知道，产品哪些特点值得写进提案。难点是包装上能列出口味和成分，消费者拿起一瓶饮料时，却未必用这些词做判断。我负责整理竞品信息，协助盲测、问卷和访谈，把大家对口味的评价整理给策划团队。',
      '第一，我先把同类饮品摆在一起，按口味、成分和品牌主打的卖点对照。比如两个产品都强调清爽，我会把成分描述和宣传语分开记，再把“喝起来哪里清爽”留给调研。这样拿去问的是一个可以描述的体验。',
      '第二，在内部盲测和访谈里，我关注受访者喜欢哪款，以及他为什么这样选。碰到“还不错”这种回答，我会接着问：“是第一口喜欢，还是喝完的感觉好？”问卷可以帮助归拢大家常提的评价，访谈则能把同一个词拆成不同的意思。',
      '第三，整理反馈时，我把产品特点和消费者实际描述并排看。几个人用同一个词，却给出不同理由，那就把理由分开写；偶尔出现的一条评价，也保留它发生的语境，方便同事判断下一次该追问什么。',
      '最后交给团队的是一份口味偏好整理。策划讨论定位时，可以从一个卖点往回找到具体体验。后来我做品牌调研，习惯先问清楚团队要做什么决定，再设计一个用户用自己的话就能回答的问题。',
    ].join('\n\n'),
    followUps: [
      { question: '如果受访者只说“两款我都喜欢”，你下一句会怎么问？', answer: '我会请他回到一个选择场景：“如果午饭后只带走一款，你会挑哪款？哪一口让你这样选？”先听他自己的形容，再追问他说的是入口还是回味。直接问“是不是因为不太甜”容易把我的猜测塞进他的答案。' },
      { question: '两个人都选了同一款，却给出完全不同的理由，你交给策划时怎么写？', answer: '我会把“选了哪款”和“为什么选”分别整理，把两种理由连同场景留下。策划能看到同一个选择背后可能有两种需求；如果要挑其中一个作主卖点，我会先补问目标人群，看哪条理由在目标场景里更常出现。' },
    ],
    task: '练习问出一个中性的口味追问，说明怎样把不同选择理由交给策划。',
  },
  {
    title: '蔚来 · 门店内容获客与试驾', skill: '沟通协作',
    actionQuote: '运营门店小红书账号，围绕车型配置、使用体验和用户常问的问题制作内容。',
    requirement: '衔接线上内容与一线客户跟进，分别核对咨询、有效留资和后续转化。',
    question: '在蔚来，你怎么判断一条小红书咨询适合邀约试驾？',
    focus: '从客户的一句配置咨询出发，讲清怎样听出使用需求、回应顾虑和跟进试驾。',
    source: '单条内容最高带来约 40–50 条咨询，其中约 65% 有效留资。',
    script: [
      '我在蔚来门店既做小红书内容，也接待客户、跟进电话。最值得展开的其实是客户问完一个配置之后的那句话：直接背参数，问题答完了，对话也就结束了；马上问手机号，对方可能还没觉得有必要来一趟。我的目标是先把他的疑问说透，再给出他愿意继续聊的理由。',
      '第一，我做内容时会从门店里常被问到的配置和使用体验选题。有人来问，我会先确认他在什么场景下用车。比如顾客问后排够不够坐，我更想知道他平时是两个人通勤，还是周末要带一家人出门。两个人问同一个参数，要解决的事可能完全不同。',
      '第二，我按他说的场景解释配置，把线上能说明白的先说明白。还需要亲身感受的部分，我会说清到店可以验证什么。接着上面的例子，就可以请他带家人实际坐一次，体验后排和日常乘坐是否合适。',
      '第三，到了电话跟进，我会接着前面那个疑问谈体验和时间，让这次邀约有具体目的。复盘时也把问过问题、可以继续联系、实际参加试驾分开看。',
      '表现最好的一条内容带来约 40–50 条咨询，其中约 65% 有效留资；日常门店跟进每周约有 6–10 位试驾。要看某篇内容值不值得继续做，我会把它带来的线索单独跟到试驾，再决定下一批写什么。',
    ].join('\n\n'),
    followUps: [
      { question: '如果对方愿意聊家用需求，却不愿意马上留电话，你会怎么接？', answer: '我会先在原来的对话里把他最关心的使用问题答完，问他还有哪一点想实际看看。比如家人乘坐是否方便，可以告诉他到店能体验什么。等他自己有兴趣约时间，再确认方便的联系方式。' },
      { question: '下周盘点这篇笔记，如果一个人先私信、后来又打电话，你会把它算成几条？', answer: '我会先核对两次接触能否对应同一个人，把同一人的互动和线索分开统计，并记录预约和实际试驾的时间。这样既看得到两次沟通，也不会在计算这篇笔记的客户转化时重复计算。' },
    ],
    task: '从一个配置问题连续回应两次，把询问需求和邀约试驾接成一次对话。',
  },
  {
    title: 'TCL 实业控股 · 人才培养项目运营', skill: '执行推进',
    actionQuote: '梳理跨部门申报流程，建立统一申报模板及资料提交流程。',
    requirement: '协调业务团队推进项目，管理进度、交付材料与运营数据，及时跟进待确认事项。',
    question: '在 TCL，业务部门报来的学员资料怎样整理后才能直接用于组织考试？',
    focus: '从考试前需要确认的名单倒推，讲清申报怎样交接、如何确认下一步可以开始。',
    source: '建立项目运营数据台账，整理运营数据、分析招聘数据并编制报表。参与的企业学徒制项目完成两届实施，项目协同效率提升 50%。',
    script: [
      '在 TCL 人力资源中心实习时，我参与企业学徒制项目，要跟考试安排、学员名单和各部门的项目节点。对业务部门来说，发出一张表就算交了资料；对组织考试的人来说，还得知道这份名单对应哪一轮、能不能开始安排。我的任务就是把这个交接做清楚。',
      '第一，我梳理申报流程时，先从组织考试这一端往回看。拿一份名单来说，收到它的人接下来要据此确认参加人员、跟进项目节点。我会先问清接收方做这些事需要什么，再决定哪些信息要由业务部门提交，省去来回追问。',
      '第二，我把申报资料整理成统一模板，并梳理提交流程。设计模板时我会拿一个问题逐项检查：这栏收回来给谁用？如果对方看完仍需要另找人解释，优先把填写要求写具体，而不是继续往表上加格子。',
      '第三，我用项目运营台账跟进名单、提交情况和节点，再把进展整理成报表。业务同事问到进度时，就可以先核对资料究竟到了哪一步，讨论下一次交接还差什么。',
      '这套工作支持了两届企业学徒制项目，项目协同效率提升了 50%。我从中学到，统一模板只是开始，接收方能据此往下做才算交接完成。换到另一个项目，我也会先问下一位同事要作什么决定，再倒推本环节应该交付的内容。',
    ].join('\n\n'),
    followUps: [
      { question: '如果业务部门希望保留自己的表，人力资源中心想统一格式，你怎么取舍？', answer: '我会先找下游实际用到的部分，例如组织考试要核对的学员名单，商量这一部分的提交口径。只在业务内部使用的字段可以继续留在原表里。这样双方先对具体交付达成一致，讨论起来比要求大家换整张表容易得多。' },
      { question: '怎么验证统一模板确实减少了交接的麻烦？', answer: '我会挑同一种申报，从第一次提交跟到接收方确认资料可用，比较前后两轮的往返次数或耗时，并核对两轮的规模。项目汇总的 50% 是协同效率的变化；要评估模板这一项，还要回到它影响的交接环节。' },
    ],
    task: '选一次名单交接，说明提交方交什么、接收方怎样判定可以安排考试。',
  },
]

function projectPassages(source: string) {
  return sampleDocumentText(source).split(/\n\s*\n/u).filter(block => /^项目[一二三四]　/u.test(block))
}
const storyBody = (block: string) => block.slice(block.indexOf('\n') + 1)
export const legacySampleQuotes = projectPassages(sampleResumeText)
export const sampleStoryQuotes = legacySampleQuotes.map(storyBody)
export const previousSamplePassages = projectPassages(previousSampleResume)
export const v2SamplePassages = projectPassages(v2SampleResume)
export const v3SamplePassages = projectPassages(v3SampleResume)
export const previousStoryQuotes = previousSamplePassages.map(storyBody)
export const v2StoryQuotes = v2SamplePassages.map(storyBody)
export const v3StoryQuotes = v3SamplePassages.map(storyBody)

export const sampleEnglishStories = [
  {
    company: 'Tencent Music Entertainment Group', title: 'Tencent Music · Membership growth and payment prompts',
    responsibility: 'Plan content and benefits for different audiences, track clicks, leads or payments, and interpret changes in these measures.',
    evidence: 'I added four payment prompts along the user journey and revised the banner and pop-up copy.',
    question: 'At KuGou, how did you decide which benefit to lead with in a membership pop-up?',
    focus: 'Explain one payment decision, how you changed the prompt, and which outcomes you could measure.',
    detail: [
      'When I worked on VIP and Super SVIP at Kugou Changchang, an ad could introduce the membership, but someone interested in a particular benefit still needed to see how it applied to what they were doing. My job was to make that connection clear at the point where the user decided whether to click.',
      'First, I worked backwards from the decision to subscribe. A feed ad has room for one useful message. When someone enters the product from that ad, their next question is different: “What does this benefit let me do here?” Separating those moments helped me decide which part of the story belonged in the ad and which belonged in the product.',
      'Second, I tailored the offer to people\'s intent. For higher-intent users, we used creative variants across placements such as the feed and splash screen. For people still unsure about paying, I put membership and benefits together in a low-priced bundle so they could see what their money bought.',
      'Third, I worked on four new payment prompts and revised the banner and pop-up copy. My check for a line of copy is to read it together with the next screen. If the user clicks because of a particular benefit, can they still find it there?',
      'Payment-prompt click-through rose 30% and membership activations rose 20% across the project. Next time I would follow the same audience from impression to click to activation. If clicks went up without activations following, I would check whether the offer on the first screen matched the subscription terms on the next.',
    ].join('\n\n'),
    followUps: [
      { question: 'If you could change only one line in a prompt, how would you decide what to keep?', answer: 'I would start with the task the user was trying to complete and read the benefit and destination out loud. I could cut a promotional phrase the context already explains, but I would keep the terms that determine what the user pays and gets. Changing one line would make its effect easier to examine.' },
      { question: 'If the revised line got more clicks, how would you check whether it helped people subscribe?', answer: 'I would compare both clicks per impression and subscriptions after clicking for a comparable audience, the same placement and offer, and the same length of observation. If only the overall activation count were available, I would report the click result and trace what happened after those clicks.' },
    ],
  },
  {
    company: 'Ogilvy', title: 'Ogilvy · Consumer research and competitor reporting',
    responsibility: 'Combine customer interviews, product research and competitor information to inform brand planning and communications proposals.',
    evidence: 'For a beverage brand I reviewed competing flavours, ingredients and marketing approaches, helped with a blind tasting, surveys and interviews, and summarised flavour preferences for the planners.',
    question: 'How did you carry out early-stage research for a beverage brand at Ogilvy?',
    focus: 'Start from a beverage brief, turn an observation into a neutral question, and show what the planners received.',
    detail: [
      'At Ogilvy, our planners needed to decide which product attributes belonged in a beverage pitch. A pack tells you about ingredients and flavours. Someone choosing a drink might describe what they like in entirely different words. I reviewed competitors, helped with a blind tasting, surveys and interviews, and organised people\'s flavour preferences for the planning team.',
      'First, I compared similar products by flavour, ingredients and the benefit each brand advertised. If two drinks both promised to be refreshing, I would record the ingredient description separately from the brand claim, then take a concrete question into the research: what actually tastes refreshing about this drink?',
      'Second, in the internal tasting and qualitative work I paid attention to both the choice and the reason. If someone said, “It was quite nice,” a useful next question would be whether they meant the first sip or the aftertaste. Surveys helped organise recurring descriptions, while interviews helped unpack different meanings behind the same word.',
      'Third, I placed product attributes alongside the language people used. If several people used one expression for different reasons, I kept the reasons separate. I would also preserve the context of a one-off comment so the planners could decide whether it warranted another question.',
      'What I handed over was a summary of flavour preferences. A planner discussing a selling point could trace it back to an actual experience. My starting point for research now is the decision someone needs to make, followed by a question a customer can answer in their own words.',
    ].join('\n\n'),
    followUps: [
      { question: 'If someone says they like both drinks, what would you ask next?', answer: 'I would give them a choice in context: “If you could take only one with you after lunch, which would you choose? What about that sip makes you choose it?” I would let them describe it before asking about the first taste or the finish. Suggesting an answer about sweetness too early could put my words in their mouth.' },
      { question: 'What if two people pick the same drink for completely different reasons?', answer: 'I would record their choice separately from their reasons and keep both contexts in the handover. That gives the planner two possible needs behind one preference. Before choosing one as the main message, I would test which reason comes up for the intended audience in the intended situation.' },
    ],
  },
  {
    company: 'NIO', title: 'NIO · Store enquiries and test-drive invitations',
    responsibility: 'Connect online content with store follow-up and track enquiries, valid leads and subsequent conversion separately.',
    evidence: 'I ran the store’s Xiaohongshu account and created content about model configurations, the ownership experience and common customer questions.',
    question: 'At NIO, how did you decide when a Xiaohongshu enquiry was ready for a test-drive invitation?',
    focus: 'Follow one feature enquiry from the underlying use case through to a useful test-drive invitation.',
    detail: [
      'At NIO I worked on the store\'s Xiaohongshu content as well as showroom enquiries and follow-up calls. The interesting moment was the sentence after somebody asked about a feature. Reciting a specification can end the conversation. Asking for a number immediately gives the person little reason to visit. My aim was to answer their question first and give them a reason to keep talking.',
      'First, I chose topics from the questions that came up in the showroom about features and daily use. In an enquiry, I would ask where the car needed to work for them. If somebody asked about rear-seat space, I would want to know whether the car was for two commuters or for weekend trips with the family. The same specification can serve quite different needs.',
      'Second, I connected the feature to that situation and answered what we could settle online. If something needed to be experienced, I would explain what a visit could help them check. In the family example, they could try sitting in the back together.',
      'Third, during follow-up calls I would pick up that exact concern, discuss a useful experience to try, and then talk about timing. An enquiry, a contactable lead and a completed drive were three separate outcomes.',
      'Our best post brought about 40–50 enquiries, around 65% of which became usable leads. Store follow-up across sources produced about 6–10 test drives per week. To decide whether to repeat a particular post, I would follow its own leads through to test drives.',
    ].join('\n\n'),
    followUps: [
      { question: 'If someone explains their family’s needs but does not want to give you a phone number, what would you say?', answer: 'I would answer their main question in the channel they chose and ask what they would still like to experience in person. For family use, that might be how easy it is to get into the rear seats. Once they expressed an interest in booking, I would ask how they preferred to be contacted.' },
      { question: 'If someone messages the account and later calls, how would you count that person in the post review?', answer: 'I would check whether the two interactions belonged to the same person, track conversations separately from unique leads, and record when booking and attendance happened. The review would then reflect both conversations without counting the person twice when measuring conversion.' },
    ],
  },
  {
    company: 'TCL Industries', title: 'TCL Industries · Talent programme operations',
    responsibility: 'Coordinate project delivery across teams, track milestones and materials, and follow up on outstanding information.',
    evidence: 'I mapped the cross-department application process and established a standard application template and submission process.',
    question: 'At TCL, how did you turn departments’ participant submissions into something HR could use to organise an exam?',
    focus: 'Work back from an exam-ready roster to explain what the sender and recipient needed from a handover.',
    detail: [
      'At TCL\'s HR centre I helped run an apprenticeship programme, organising examinations, maintaining participant lists and tracking milestones. A business team might consider a submission done once it sent a spreadsheet. The exam organiser still needed to know which cohort it covered and whether they could act on the list. I worked on that handover.',
      'First, I mapped the process backwards from the examination. Someone receiving a roster needed to confirm participants and follow the relevant programme milestone. My starting question was what the recipient needed for their next decision. That helped define what a business team needed to send.',
      'Second, I set up a common application template and clarified the submission procedure. My test for a field was, “Who will use this, and for what?” If a recipient would still have to ask what the value meant, clearer completion instructions would do more than another column.',
      'Third, I used a programme tracker to follow rosters, submissions and milestones, then compiled progress reports. When a colleague asked how far a submission had got, we could start with the current handover and identify what the recipient still needed.',
      'The work supported two apprenticeship cohorts. The project reported a 50% improvement in coordination efficiency. My takeaway is that a common form is a starting point. A handover is complete when the recipient can do the next job with what they receive. On a new project I would start by identifying that person\'s decision and work backwards to my deliverable.',
    ].join('\n\n'),
    followUps: [
      { question: 'If a business unit wants to keep its own spreadsheet while HR wants a standard form, how would you decide?', answer: 'I would identify the part a downstream colleague genuinely uses, such as the participant list for an exam, and agree the submission format for that part. Columns the business unit uses only internally can stay in its own file. That gives both teams a specific handover to agree on.' },
      { question: 'How would you test whether the common template reduced the work involved in that handover?', answer: 'I would track one kind of submission from its first delivery until HR confirms it can use it. I would compare follow-up requests or elapsed time across two comparable cohorts and check their size. The project\'s overall 50% figure measures coordination efficiency; the handover records would help isolate this change.' },
    ],
  },
]

export const demoReview = transcript.trim().split(/\n(?=面试官：)/).slice(1).map((turn, i) => {
  const [question, answer] = turn.trim().replace(/^面试官：/, '').split('\n候选人：')
  const note = marketingReview[i]?.zh
  return { question, answer, recordOnly: !note, quality: note?.quality ?? '',
    assessment: note ? note.strength + note.gap : '', reference: note?.full ?? '', action: note?.action ?? '' }
})

export function sampleParentQuestion(question: string) {
  const index = demoReview.findIndex(turn => turn.question === question)
  return marketingReview[index]?.followUp ? demoReview[index - 1]?.question : undefined
}

export const demoReviewSummary = [
  { title:'回答优点 / Strengths', text:'林禾用 TCL 排考名单讲清了怎样独立完成交接。在奥美，她能分清哪些留言说明活动吸引人、哪些能支持产品表达。新品上市时，她先用轻量内容找出消费者认可的卖点，再决定是否扩大投放。', englishText:'Lin He used the TCL exam roster to show ownership of a complete handover. At Ogilvy she distinguished engagement with a promotion from evidence about the product. For a launch she would test lightweight creative before scaling media.' },
  { title:'主要失分点 / Missed opportunities', text:'会员人群的判断还可以补上后续开通验证。对品牌的了解集中在即饮茶和便利店场景，实际产品观察会让回答更具体。首批达人合作讲清了怎么筛人，还可以直接给出扩大合作的条件。', englishText:'The membership audience reasoning needs a check against actual activations. Brand knowledge would benefit from one real product observation. Creator selection could end with a clearer condition for expanding the partnership.' },
  { title:'面试官信号 / Interviewer signals', text:'关于腾讯音乐和奥美的追问，集中在候选人依据什么判断、个人交付怎样被使用。新品问题分别考察她怎么选合作账号、安排预算，以及怎么把线上讨论和门店动销联系起来。', englishText:'The experience probes look for personal judgement and the use of specific deliverables. Separate launch questions explore creator selection, budget priorities and how online discussion relates to retail sales.' },
]
