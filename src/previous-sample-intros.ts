import type { AnswerVersion } from './model'
import type { SamplePreparation } from './sample-preparation'

// Retain the prior bilingual edition for saved answers and exact draft identification.
const introduction: SamplePreparation = {
  question: '请用两分钟介绍一下自己。', focus: '能否用实际交付说明自己想做哪一类营销工作。', storyIndex: 0, jdIndex: 0,
  script: '您好，我叫林禾，是一名应届求职者。我对消费者行为和市场调研特别感兴趣。我想应聘市场营销与运营培训生，因为我喜欢把两个问题放在一起想：顾客为什么对一个产品感兴趣，到了要付费的时候，他看到的信息又够不够清楚？有两段实习让我有机会亲手做这件事。\n\n在腾讯音乐娱乐集团，我参与酷狗唱唱的 VIP 和超级会员推广。我根据用户行为区分付费意愿，制作不同版本的视觉创意，在闪屏和信息流等位置做定向投放。工作也包括梳理用户走到付费页之前的路径，在关键触点增加付费引导，再调整横幅和弹窗的文字。这段经历让我学会把入口的点击和最后的会员开通分开看。前者可以用来判断用户有没有看到感兴趣的权益，后者才能回答这次推广最终带来了什么。\n\n在奥美广告，我参与饮品盲测和用户调研，整理问卷与访谈反馈，协助团队理解消费者在意的口味和成分。我也跟踪竞品的社媒活动，把内容主题、传播形式和用户互动整理成月报。做这份工作让我开始留意，用户调查能回答什么问题，品牌在平台上发了什么内容又能提供什么线索。\n\n我希望从具体产品做起，把调研中发现的问题变成清楚的卖点表达，再看用户会不会进一步了解或购买。这样的工作正好能用上这两段实习的积累。',
  task: '用两分钟讲清一次具体行动、一项交付和应聘意向。',
}
const fullIntroduction: SamplePreparation = {
  ...introduction, storyIndex: 3,
  script: '您好，我叫林禾，是一名应届求职者。我想应聘市场营销与运营培训生。对我来说，有意思的是同一件产品在三个场景里会遇到不同的问题：用户看到广告时关心什么，点进去愿不愿意继续了解，到了门店又会问什么。\n\n在腾讯音乐娱乐集团，我参与酷狗唱唱的 VIP 和超级会员推广，按用户行为区分付费意愿，制作视觉创意，在闪屏、信息流等广告位投放。我还参与在四处关键触点增加付费引导，优化横幅和弹窗文案。这段工作中，会员开通量提升了 20%，付费引导点击率提升了 30%。我会把这两项结果分开汇报。\n\n在奥美广告，我参与饮品盲测、问卷和用户访谈，还在一个啤酒品牌项目里跟踪六个竞品在社媒上的活动。整理月报时，我关注品牌选择什么卖点，也留意用户实际讨论的是什么。在蔚来门店，我围绕车型配置和使用体验做内容，回复咨询、跟进试驾。面对面的沟通让我知道，同一个配置，介绍参数和回答顾客实际怎样使用，是两种不同的表达。\n\n在 TCL 实业，我参与两届企业学徒制项目的运营，跟进考试、名单和项目节点，整理跨部门申报模板和台账。这让我学到，一次活动除了内容要对人，还要有人把后面的工作接住。我希望在这个岗位上，把用户调研、内容运营和项目执行连起来，做出交付得了、也说得清效果的方案。',
}

const intro: SamplePreparation = {
  question:'Could you introduce yourself in about two minutes?', focus:'Explain what you delivered and the kind of marketing work you want to do.', storyIndex:0, jdIndex:0,
  script:'Hello, my name is Lin He. I am a graduate candidate applying for the marketing and operations trainee role. Two questions draw me to this work. What makes someone interested in a product in the first place? When that person gets close to paying, have we explained the benefit clearly enough for them to make a decision?\n\nAt Tencent Music Entertainment, I worked on VIP and SVIP membership promotion for Kugou Changchang. I used behaviour to distinguish audiences by their interest in paying, made several versions of advertising creatives and targeted placements including splash screens and feed ads. I also worked on the journey leading up to payment. We added prompts at key points and changed the wording on banners and pop-ups. That experience taught me to report clicks on a payment prompt separately from the number of memberships opened. Each figure answers a different question.\n\nAt Ogilvy, I supported beverage research through blind tastings, questionnaires and user interviews. I helped organize findings about what people liked in a flavour. I also tracked competing brands on social media and prepared monthly reports on their themes, formats and audience interactions. That taught me to distinguish what people say about a product from how they respond to a post about it.\n\nI want to use both skills in this role, turning a customer insight into a clear message and following it through to what people actually do.',
  task:'Practise explaining a contribution, a deliverable and your reason for applying in two minutes.',
}
const fullIntro: SamplePreparation = {
  ...intro, storyIndex:3,
  script:'Hello, my name is Lin He. I am a graduate candidate interested in the marketing and operations trainee role. I like seeing how the same product raises different questions when someone first sees an ad, opens a product page or speaks with a person in a store.\n\nAt Tencent Music Entertainment, I worked on VIP and SVIP promotion for Kugou Changchang. I segmented audiences by their interest in paying, produced ad creatives and worked on four new payment prompts. Membership openings rose by 20% and the click-through rate on the prompts rose by 30%. I report these separately because they measure different actions.\n\nAt Ogilvy, I helped organize beverage blind tastings and consumer research. On a beer account, I monitored six competitors and prepared monthly reports on their social content and audience interactions. At NIO, I created store content about vehicle features and real use cases, answered customer enquiries and followed up on test drives. Seeing the questions people actually asked gave me a better sense of how to describe a feature.\n\nAt TCL, I supported two rounds of an apprenticeship programme. I tracked exams, participant lists and milestones, and helped standardize application templates across departments. It taught me to think about who receives the work after I hand it over. I would like to use that experience to follow a campaign from its first customer insight through execution and review.',
}

export const previousSampleIntros = { zh: [introduction, fullIntroduction], en: [intro, fullIntro] }

export function previousIntroIndex(source: AnswerVersion) {
  const question = source.content?.question
  if (!source.sampleReference || source.origin !== 'generated' || !question) return -1
  return previousSampleIntros[source.language].findIndex(row => row.question === question && row.script === source.text)
}
