import type { Language, MockMode } from './model'

type Card = { question: [string,string]; answer: [string,string] }

// Each turn can be practised on its own. A later card cannot assume that the
// person practising gave the answer from the reference recording.
const marketing:Card[] = [
  {
    question:['简单介绍一下你自己，挑跟品牌营销最相关的经历说。','Tell me a little about yourself, starting with the work most relevant to brand marketing.'],
    answer:['面试官您好，我叫林禾，市场营销本科。在奥美做饮品调研时，我参与过盲测和访谈，把消费者对口味的评价整理给策划。在腾讯音乐，我又做了从人群判断到付费引导的工作，能看到用户看过权益之后会不会开通。这两段经历让我既想弄清顾客怎么选，也想跟到推广之后，看这次选的卖点有没有帮到销售。这是我想来做品牌营销的原因。','I’m Lin He, a marketing graduate. At Ogilvy I helped run drinks research and pulled taste preferences from interviews and blind tastings for the planners. At Tencent Music I worked on membership campaigns and could follow what people did after seeing a benefit. I enjoy finding out why people choose a product and then seeing whether the message actually helps them buy it. That is what draws me to brand marketing.'],
  },
  {
    question:['你几段实习的方向挺不一样，为什么最后选了消费品牌？','Your internships cover quite different ground. Why have you chosen consumer brands?'],
    answer:['我想选消费品牌，因为我喜欢去听一个人为什么挑这杯饮料，也想知道他下次还会不会买。在奥美做调研，我能听到前半句。做酷狗会员推广，我才发现自己也很在意从兴趣到付费的那一步。在品牌团队里，我想跟着同一款产品从调研走到门店，向渠道同事学顾客站在货架前到底怎么看它。','I want to work on a consumer brand because I enjoy hearing why someone picked a particular drink, and I want to know if they will buy it again. At Ogilvy I got to hear that first part. Working on membership at KuGou showed me how curious I was about what happens between taking an interest and paying. In a brand team I could follow one product from research into stores and learn from retail colleagues how shoppers see it on the shelf.'],
  },
  {
    question:['在腾讯音乐，你是怎么识别更有可能付费的用户的？','At Tencent Music, how did you identify users who were more likely to pay?'],
    answer:['我是从用户行为里找他们对会员权益有没有兴趣。比如经常唱歌能说明他喜欢用产品，但如果他主动去了解某项付费权益，我会更看重这个信号。选人以后，我会让广告先讲他可能用得上的权益，再分别看愿不愿意点进去、有没有开通，判断这次选人和内容是不是合适。','I looked for behaviour connected to a membership benefit. Someone might sing every day simply because they enjoy the product. Looking up a paid feature of their own accord would give me a stronger reason to show them that particular benefit. I would check clicks and activations separately to see whether the audience and the creative were a sensible match.'],
  },
  {
    question:['挑一个你在奥美做过的竞品分析，讲讲你怎么做的。','Pick a piece of competitor research you worked on at Ogilvy. How did you approach it?'],
    answer:['我会选啤酒品牌的月报。我跟了六个竞品在微博、抖音等平台上的活动，整理每家在讲什么、用什么形式、评论里大家在讨论什么。整理时我关心的是这条内容为什么值得策划看。比如互动集中在抽奖规则，我会把它归到活动机制，讨论产品卖点时再找消费者确实聊到产品的内容。','I would pick the monthly report for a beer brand. I tracked six competitors on Weibo, Douyin and other channels and grouped the posts by message, format and audience response. I wanted a planner to see why each example mattered. If the comments mainly asked about a prize draw, I would file it as a promotion mechanic and look elsewhere for evidence that a product message had landed.'],
  },
  {
    question:['给一款即饮茶做新品传播提案，你会从哪里开始？','Where would you start on a communications proposal for a new ready-to-drink tea?'],
    answer:['我会先选一个具体的购买场合。比如想争取在便利店买午餐的人，我会先到店看看他们平时拿什么，再问这次为什么这样选。了解他们在哪个地方会犹豫以后，我才决定第一版提案要讲口味、搭餐还是别的理由。拿同一款产品去测试时，我想看这种说法能不能让人愿意试买。','I would start with one buying occasion. If we wanted people buying lunch at a convenience store, I would watch what they picked and ask why. That would help me choose whether the first message should be about taste, pairing it with lunch or something else entirely. I would test the message with the same product and look at trial purchases.'],
  },
  {
    question:['在蔚来做门店内容时，你的选题从哪儿来？','Where did the topics for your NIO store content come from?'],
    answer:['门店接待和线上咨询都是来源。我会留意哪些配置被反复问到，以及顾客为什么关心它。能用一次真实使用场景演示清楚的，我会优先拿来做小红书内容。发出去以后，我会看接下来的咨询有没有具体到车型或使用需求，再决定要不要接着做这个话题。','The ideas came from showroom conversations and online enquiries. I looked for features people asked about repeatedly and tried to understand the reason for the question. A feature we could demonstrate in an everyday situation made a good topic for Xiaohongshu. I would then look at whether the enquiries became more specific about a model or use case before developing that topic further.'],
  },
  {
    question:['酷狗会员推广里，哪部分工作是你亲手做的？','What work on the Kugou membership campaign was yours personally?'],
    answer:['我做了分人群的投放素材，也调整了付费引导的表达。对意愿较高的人，要尽快讲明白他关心的权益；对还在犹豫的人，我设计了搭配权益的低价礼包。团队看到会员开通量提升了 20%，引导点击率提升了 30%。我能具体说明的是自己做的素材和入口，以及每一项想解决什么问题。','I made creative for different audiences and worked on the payment prompts. For higher-intent users I wanted the relevant benefit to be immediately clear. For people still hesitating I designed a lower-priced bundle. The team saw membership openings rise 20% and the prompt click-through rate rise 30%. I can point to the creative and prompts I worked on and explain what each was intended to change.'],
  },
  {
    question:['你在 TCL 做的申报模板，解决了同事哪件麻烦事？','What did the application template you made at TCL help colleagues do?'],
    answer:['我们要组织考试，业务部门先报学员名单，人力同事收到资料后还得核对到对应项目和节点。我从接收方需要做的事倒推，整理出统一模板和提交流程，再用台账跟进。这样交接时，双方可以直接核对是哪一批、还缺什么，后面的考试安排也有一份能用的名单。','Business departments submitted participant lists and HR had to connect them to the right programme and exam. I worked back from what the receiving colleague needed, standardised the submission template and tracked the handovers. Both sides could then check the cohort and any outstanding information against the same roster.'],
  },
  {
    question:['你想在品牌团队先把哪一项能力练扎实？','Which skill would you most like to develop first on a brand team?'],
    answer:['我想把门店反馈用到新品判断上。过去我做过消费者访谈，也做过门店接待，但还没独立跟过一款饮品从上架到复购。我希望先跟销售走访几家门店，把消费者怎么说、货架上怎么摆和实际卖得怎么样放在一起，再跟团队讨论下一轮传播该改什么。','I want to get better at using store evidence in launch decisions. I have done interviews and worked with showroom customers, but I have not followed a drink from its retail launch through to repeat purchase. I would like to visit stores with sales and connect shopper feedback, shelf placement and sales before recommending a change to the message.'],
  },
  {
    question:['一条内容引来了不少咨询，你怎么判断它值不值得继续投？','A piece of content gets plenty of enquiries. How would you decide whether to keep spending on it?'],
    answer:['我先看这次投放想带来什么。如果要找能跟进的客户，我会把这条内容的咨询按人去重，再看多少人留下了能回访的方式，最后请一线核对实际约到了多少人。几段记录能对上时，就可以算每个有效客户花了多少钱，再跟相近渠道比较。','I would first check what the campaign needed to deliver. If the goal was customers the team could follow up, I would deduplicate enquiries, count contactable leads and ask frontline colleagues which appointments actually happened. Once those records line up, I can compare cost per useful contact with a similar channel.'],
  },
]

const overseas:Card[] = [
  {
    question:['简单介绍一下你自己，重点讲讲你做过的海外营销工作。','Introduce yourself and tell me about your experience in international marketing.'],
    answer:['您好，我叫许澄，新闻传播学本科。我为庭院硬件写过中英文演示脚本，和剪辑一起看观众从哪里开始划走。后来做新品上市前测试，我又和设计同事把用户的不同需求做成了三组素材。在海外展会项目，我还跟到了报名和销售线索。这些经历让我想在品牌团队里把受众、内容和后续跟进连起来。','I’m Xu Cheng, a communications graduate. I wrote Chinese and English scripts for garden hardware and worked with an editor to see where viewers dropped out. In a prelaunch project I helped turn different user needs into three sets of creative. A trade-show campaign let me follow the journey through registration to sales leads. I want to bring that combination of audience research, content and follow-up to a brand team.'],
  },
  {
    question:['做过短视频之后，海外整合营销还有哪部分工作吸引你？','After working on short videos, what else draws you to international integrated marketing?'],
    answer:['我最想多做的是上市前的用户访谈。给庭院设备写片子时，我喜欢找一个当地人一眼就能认出来的使用场景，也常好奇他们平时到底怎么干这件活。整合营销给我机会更早去听他们讲，带着这些细节写英文内容。我也想听销售和买手聊一聊，看看他们关心的和使用者有什么不同。','User interviews before a launch are what draw me most. When I wrote garden-equipment videos, I enjoyed finding a scene local viewers would recognise and often wished I could ask them how they did the job at home. Integrated marketing would let me hear those stories before I wrote the English content. I would also like to sit in with sales and find out how a retail buyer sees the same product.'],
  },
  {
    question:['家居硬件上市前，你是怎么选第一批测试人群的？','How did you choose audiences to test before the home device launched?'],
    answer:['我先整理潜在用户关心的使用问题。有人看重环保，有人想知道它能不能用在自己的园艺场景。我和设计把不同需求做成三组视觉素材，再对照点击、访问成本和留资。给团队建议时，我会更关注哪群人看完愿意继续了解产品，以及他们还有什么问题。','I grouped feedback by what someone might use the product for. Sustainability mattered to some people, while gardeners wanted to picture it in their own routine. I worked with design on three sets of creative and compared clicks, visit cost and contact sign-ups. My recommendation would focus on which audience wanted to find out more and what question remained for them.'],
  },
  {
    question:['庭院产品的演示视频，你改过哪一段？','Which part of a garden-product demo did you revise?'],
    answer:['我改的是开头的脚本和镜头顺序。原来的思路是先介绍产品，再讲怎么用。看完观众流失的位置，我尝试把使用场景提前，让观众先看到机器在做什么，再补功能说明。我负责脚本，剪辑同事负责成片。看改动效果时，我会比较有多少人看到同一个关键演示。','I revised the opening script and shot order. We had been introducing the device before showing it in use. After looking at where viewers left, I tried moving the use case forward so they could see the job first and hear the explanation second. I owned the script and the editor made the cut. I would compare how many viewers reached the same demonstration point.'],
  },
  {
    question:['给一个刚进入海外市场的硬件新品选主打卖点，你会先看什么？','What would you look at first when choosing a message for a device entering a new market?'],
    answer:['我先了解当地用户现在怎么完成这件事，最费时间或最容易出错的是哪一步。产品的功能里，能直接改善那一步的，才值得拿出来主讲。我会给同一批潜在买家看一个具体演示，再看他们是否愿意了解价格、试用或购买条件，决定要不要继续用这个卖点。','I would find out how local buyers do the job today and which step costs them time or causes trouble. That gives me a reason to lead with a particular feature. I would show a specific demonstration to prospective buyers and see whether they then wanted to discuss price, trials or buying conditions.'],
  },
  {
    question:['给当地团队写英文演示简报时，你会把什么交代清楚？','What needs to be clear in an English demo brief for a local team?'],
    answer:['我想让拍摄的人知道镜头是给谁看的，以及观众看完要明白哪一件事。比如要讲一个庭院工具，我会写清要拍哪种场景、先让人看到哪个动作、产品在哪一步帮了忙。给本地同事看时，我会重点请他们核对场景和用词是否像当地用户平时会说的。','The person shooting it should know who the viewer is and what that viewer needs to understand. For a garden tool I would specify the setting, the first action on screen and the point where the tool helps. I would ask local colleagues to check whether the scenario and words sound familiar to their customers.'],
  },
  {
    question:['海外展会的报名效果，你们是怎么追踪的？','How did you track registrations for the international trade show?'],
    answer:['我们给社媒和邮件的链接带上渠道标记，再从访问跟到邮箱登记。我参与测试报名按钮的文案和落地页结构。最后项目拿到 65 条销售线索。判断报名页改得好不好，我会先比较同来源的访问和登记，再看销售收到的是哪些人，分开解释页面表现和线索质量。','We tagged links from social posts and email and tracked visits through to email registration. I helped test the sign-up button wording and page structure. The project produced 65 sales leads. To assess the page I would compare visits and registrations from the same source and then check who reached sales. That lets me explain page performance and lead quality separately.'],
  },
  {
    question:['你做过的材料里，哪一份是专门给合作方看的？','Which deliverable did you prepare specifically for potential partners?'],
    answer:['在公益设计工作室，我们要和商户讨论合作。我做过对外宣传短片，也设计问卷、回收了一百多份，把需求和参与意愿整理成可视化报告。商户要判断这件事和自己的顾客有什么关系，报告就能围绕他们关心的问题展开讨论。最后有二十多家商户表达了合作意向。','At a community design studio we needed to discuss a project with merchants. Alongside a public-facing film, I designed a survey, collected more than 100 responses and turned needs and willingness to participate into a visual report. It gave merchants something concrete to discuss about their customers. More than 20 merchants expressed interest in a partnership.'],
  },
  {
    question:['在当地销售和内容团队之间，你想先学会做好哪件事？','What would you like to learn to do well between local sales and the content team?'],
    answer:['我想先学会把销售接到的问题带回内容团队。我能追踪报名和素材表现，但还需要知道哪些询问真有机会推进到试用或采购。我希望跟一次完整的回访，把客户看过什么、在哪个环节犹豫记清楚，再把其中最常见的问题写进下一版演示简报。','I want to get better at bringing sales conversations back to content. I can track sign-ups and creative performance, but I want to learn which enquiries are likely to reach a trial or purchase. Following an enquiry through a call would help me identify the question a later demo should answer.'],
  },
  {
    question:['两个海外渠道都能带来报名，你会怎么决定下一轮预算给谁？','Two overseas channels generate sign-ups. How would you decide which gets the next round of spending?'],
    answer:['我会跟销售约定这轮想找哪类买家，再按来源看有多少人联系得上、符合试用条件或愿意约演示。把各渠道投入除以其中能跟进的人数，就有了可以比较的成本。样本很少时，我会先拿一小笔预算继续验证，同时记下线索为什么被接受或退回。','I would agree with sales on the buyer we need and check, by source, who was contactable, eligible for a trial or willing to book a demo. I could then compare spend per useful lead. If the samples were small, I would keep the next test small and record why sales accepted or rejected each lead.'],
  },
]

export function sampleRehearsalDeck(integrated:boolean, mode:MockMode, language:Language) {
  const index = language === 'zh' ? 0 : 1
  return (integrated ? overseas : marketing).slice(0, mode === 'quick' ? 5 : 10)
    .map(card => ({question:card.question[index],script:card.answer[index]}))
}
