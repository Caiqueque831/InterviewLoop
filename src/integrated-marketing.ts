import { alternateIntroduction } from './sample-intro-alternative'
import type { ExtractedExperience } from './ai'
import { behavioralDecisions } from './behavioral-integrated-decisions'
import { behavioralIds, behavioralQuestions } from './behavioral-materials'
import { generalCompetency } from './competencies.mjs'
import { integratedDuties } from './sample-roles'
import { integratedRoleQuestions } from './integrated-role-questions'
import type { Language } from './model'
import { integratedResumeText } from './resume-catalog'
import type { SamplePreparation } from './sample-preparation'

type Pair = readonly [string, string]
const say = (pair:Pair, lang:Language) => pair[lang === 'zh' ? 0 : 1]
type Case = {
  start:string; organization:Pair; title:Pair; skill:string; duty:number; question:Pair; evidence:Pair
  paragraphs:Pair[]; probes:{q:Pair;a:Pair}[]
}

const cases:Case[] = [
  {
    start:'参与家居智能硬件上市前的市场验证。', organization:['消费硬件品牌','Consumer hardware brand'], title:['新品卖点验证','Prelaunch message testing'], skill:'市场分析', duty:1,
    question:['同一款家居硬件，你怎么判断哪个卖点值得在上市时主推？','How did you decide which promise a new home device should lead with?'],
    evidence:['与设计同事完成三组面向不同需求的视觉素材。','Worked with a designer on three sets of visuals for different customer needs.'],
    paragraphs:[
      ['这款家居硬件单价比较高。准备上市时，产品能做什么大家都清楚，难的是消费者为什么愿意为它腾出空间、付这笔钱。我参与的是上市前的小规模验证，要给团队一个可以继续测试的人群和卖点。','This was a relatively expensive home device. We knew what it could do. What we needed to learn was who had a good enough reason to make room for it at home. I supported the tests before launch.'],
      ['第一，我整理用户反馈时，把“认可这个想法”和“家里确实用得上”分开。关心环保的人会在意生活习惯能改变什么，园艺人群则更想知道机器能不能接上自己已有的使用场景。这样才知道下一张图该回答谁的疑问。','First I separated liking the idea from having a reason to use the product. Someone interested in sustainability might ask how it fits daily routines. A gardener might need a demonstration in a setting they already know.'],
      ['第二，我把这些差异带给设计同事，一起完成三组视觉素材，并配合达人试用和短视频测试。同一个功能可以拍得很热闹，也可以拍清楚一次使用前后有什么变化。我会优先保留后面一种，让观众能判断自己是否需要。','Second, I worked with design on three sets of visuals and supported creator trials and short-video tests. For each angle I wanted the demonstration to answer a concrete question about use, so a viewer could decide whether the product belonged in their routine.'],
      ['第三，我把广告点击、访问成本和留资放在一起看。如果某种画面能吸引人点开，但很少有人愿意留下联系方式，就值得先核对页面有没有解答价格和使用条件，再决定是否扩大投放。','Third, I read clicks alongside visit cost and enquiries. An eye-catching image could buy traffic without producing meaningful interest. In that situation I would check what buyers saw about price and use after clicking before recommending more spend.'],
      ['最后我交给团队的是主推人群与卖点的建议。做这类新品验证，我现在会先写出一个能改变决策的问题，再选最接近购买意图的行为，决定哪个方向值得下一笔预算。','My deliverable was a recommendation on audience and message. I would use the same rule again: write down the decision the test should change, then choose the closest observable signal of buying intent.'],
    ],
    probes:[
      {q:['园艺素材点击便宜，但另一组留资更多，你支持哪一组？','Gardening visuals buy cheaper clicks, but another angle brings more enquiries. Which gets funded?'],a:['我会先对齐预算和线索质量，算每条有效留资花了多少钱。如果目标是积累可回访人群，就优先支持质量合格、单位成本低的一组。','I would compare cost per qualified enquiry with the same quality rule. For an audience we plan to follow up, that is a better spending decision than cost per click.']},
      {q:['达人反馈挺好，你为什么还要看广告和落地页？','Why look at ads and the landing page after positive creator feedback?'],a:['达人能帮我发现演示该怎么拍。普通用户愿不愿意主动了解、留联系方式，还需要回到真实受众的行为来判断。','Creators help us improve the demonstration. How ordinary viewers respond, visit and enquire is a different question that needs behavioural evidence.']},
    ],
  },
  {
    start:'参与海外展会营销', organization:['消费硬件品牌','Consumer hardware brand'], title:['展会流量怎样变成销售线索','Turning trade-show traffic into sales leads'], skill:'数据分析', duty:2,
    question:['展会预热带来了流量，你怎样找到报名环节值得先改的地方？','How did you find the registration problem worth fixing in a trade-show campaign?'],
    evidence:['通过带渠道标记的链接跟踪从点击到邮箱登记的流失。','Tracked the drop from click to email registration using channel-tagged links.'],
    paragraphs:[
      ['展会活动用了知识问答和门票抽奖。对团队来说，活动有人看只是第一步，销售最后需要的是会后还能联系到的人。我参与展前社媒和邮件安排，也参与报名页优化。比较棘手的是，冲着奖品来的人，和真想了解产品的人都会点同一个链接。','Our trade-show campaign combined a quiz with a ticket draw. Attention was useful, but sales needed people they could contact afterward. I supported social posts, email and registration-page testing. A click could mean product interest or simply interest in the prize.'],
      ['第一，我用带渠道标记的链接看访问是从哪里来的，把社媒和邮件分开，再看这些访问有多少走到了邮箱登记。这样能先定位是入口没有把人带过来，还是人进来以后没有继续。','First I used tagged links to distinguish social traffic from email and checked how far visitors from each source got. That separated a weak invitation from a problem once people had arrived.'],
      ['第二，我参与测试报名按钮文案和页面结构。如果入口讲的是参与抽奖，进页面却要猜登记后会收到什么，用户很容易停下。检查这一步时，我会把入口承诺、页面说明和按钮连起来读一遍。','Second, I helped test the registration button and page structure. I would read the invitation, page and button as one journey. A visitor who had come for a draw needed to understand why they were being asked for an email.'],
      ['第三，我分开看登记表现和后续销售线索。团队这场活动约有十三万九千次曝光、六十五条销售线索；注册转化率相对提升百分之一百零九，获客成本下降百分之三十二。我会把这些变化放回各自对应的环节。','Third, I kept registration performance separate from sales leads. The campaign recorded roughly 139,000 impressions and 65 sales leads. Registration conversion rose 109% relative to baseline and acquisition cost fell 32%, both campaign-level results.'],
      ['如果再做，我会和销售先定好什么样的登记值得跟进。这样投放同事看到转化变好时，也能知道新增的人有没有业务价值。','Next time I would agree on the qualification rule with sales before launch. That way a better registration rate could be weighed alongside the value of the additional leads.'],
    ],
    probes:[
      {q:['注册翻了一倍多，可以马上把预算翻倍吗？','Registrations converted more than twice as well. Why not double spend?'],a:['我会先问相对哪一批流量、同样预算下多了多少有效线索。假如新增登记大多只想领奖，我会先改筛选和跟进，再决定加预算。','I would check the comparison group, traffic mix and number of qualified leads at comparable spend. Prize-driven sign-ups alone would not justify doubling the budget.']},
      {q:['如果销售认为大部分线索没价值，你先要哪两项信息？','If sales doubts the leads, what evidence would you ask them for first?'],a:['我先要各渠道线索的联系结果和无效原因。再把回访结果和报名来源接起来，看是渠道吸引错了人，还是跟进时间太晚。','I would ask for contact outcomes by source and the reasons leads were disqualified. Joining those back to registration would help distinguish a targeting problem from slow follow-up.']},
    ],
  },
  {
    start:'围绕庭院智能硬件', organization:['庭院智能品牌','Garden technology brand'], title:['重写产品演示的前三秒','Rewriting the opening of a product demo'], skill:'复盘优化', duty:0,
    question:['一条庭院智能产品演示片开头掉人，你怎么判断该重剪哪几秒？','Viewers leave a product demonstration early. How do you decide which seconds to recut?'],
    evidence:['根据完播率与流失位置复盘开头三秒和讲解顺序，尝试将使用场景提前。','Reviewed completion and drop-off points and tested moving the use case earlier.'],
    paragraphs:[
      ['我做过庭院智能硬件的中英文产品演示。过去看成片，很容易先问字幕顺不顺、功能有没有讲全。可用户在信息流里只给几秒钟，如果他还没看懂这能解决自己家草坪上的什么问题，我们后面讲得再清楚也没有机会。','I wrote English and Chinese demonstration scripts for smart garden equipment. A cut could explain every feature correctly and still lose the audience before they understood what the product was good for.'],
      ['第一，我把完播率和具体流失位置一起看。完播率能帮我挑出值得回看的片子，时间点才能告诉剪辑同事究竟回到哪一镜。看开头时，我会问：关掉声音，观众能不能看出这是一段什么场景？','First, completion told me which videos to revisit, and the drop-off point told the editor which shot to inspect. At the opening I would ask whether a viewer watching on mute could recognise the situation.'],
      ['第二，我在脚本上把使用场景提到前面，再接操作说明。比如一段草坪维护演示，先给观众看需要处理的那块草地，再接设备实际工作时的画面。这里的重点是改讲解顺序，同一次尝试尽量少动其他地方。','Second, I rewrote the opening around the use case and put the operating explanation afterward. For a lawn-care demonstration, show the patch of lawn that needs attention before showing the machine at work. Keeping other changes limited also makes the next comparison more informative.'],
      ['第三，我跟剪辑同事核对脚本在画面上是不是成立，再看相近题材视频的开头留存和完播。我把值得继续试的开场和选题整理下来，方便下一个脚本沿着同一个问题验证。','Third, I checked the revised sequence with the editor and revisited retention and completion for comparable topics. I recorded openings and topics worth testing so the next script could build on an observation instead of starting from scratch.'],
      ['团队运营期间累计自然播放约二百五十万，流失率下降百分之二十二。下一次遇到“视频不吸引人”的反馈，我会先找出观众离开的那一镜，再讨论为什么要改。','Across the team’s operating period, organic views reached about 2.5 million and drop-off fell 22%. If I hear that a video is unengaging, my first question now is which shot the viewer actually left on.'],
    ],
    probes:[
      {q:['只看前三秒，会不会把脚本改成标题党？','Could optimising the opening reward clickbait?'],a:['会，所以我还看演示讲完时剩下多少人。开头要让人看到产品真正能做到的事，留住一秒却把人误导到另一个期待，完播时往往就能发现。','Yes. I would also check retention through the demonstration. An opening should show something the product really delivers, then pay that promise off.']},
      {q:['自然播放量能说明这次剪辑带来的销量吗？','What do organic views tell you about sales from this edit?'],a:['它说明内容获得了分发。要回答销售贡献，我会另看可识别的商品访问、加购或订单，并核对观察周期和来源。','Views describe distribution. Sales attribution would need a traceable product visit or order, matched to source and an agreed window.']},
    ],
  },
  {
    start:'参与公益品牌推广', organization:['公益设计工作室','Community design studio'], title:['让合作方看得懂用户调研','Making audience research usable for partners'], skill:'沟通协作', duty:3,
    question:['合作商户看完宣传片问“值得参与吗”，你怎么用调研回应？','A prospective partner likes the film but asks why they should participate. What do you show them?'],
    evidence:['设计并回收 100 余份问卷，将用户需求和参与意愿整理成可视化报告','Designed a survey, collected over 100 responses and visualised audience needs and willingness to participate.'],
    paragraphs:[
      ['我在公益设计团队负责过宣传短片，也做过合作交流用的用户调研。拍片时要让不了解项目的人愿意看下去，可商户坐下来谈合作时，通常还要判断这件事和自己的顾客有没有关系。这两种沟通各需要一份能用的材料。','I produced a short film and worked on audience research for a community design project. A viewer needed a reason to watch, while a potential partner needed to understand whether participation made sense for their customers.'],
      ['第一，我把问卷围绕用户需要什么、有没有参与意愿来设计。回收一百多份后，我整理答案时会把感兴趣的理由和实际参与的条件分开。喜欢一个项目的人，也可能因为时间或参与方式没想清，还不能给出承诺。','First, I designed survey questions around needs and willingness to participate. With over 100 responses, I treated interest and the conditions for acting on it as separate issues. Someone can like an idea without yet being ready to join.'],
      ['第二，我把结果做成可视化报告。给商户看时，一张图最好能接住一个具体问题，比如参与者关心什么。涉及到具体人群或门店时，我会保留样本来源，方便同事自己判断这组回答能代表谁。','Second, I made a visual report. A chart intended for partner discussions should answer one usable question, such as what would make participation useful for potential visitors. Sample context matters when applying those answers to a particular location.'],
      ['第三，我把短片从脚本、拍摄做到剪辑，配合线下活动执行。片子让人认识项目，报告帮助团队在后续合作交流里回应对方顾虑，两份交付有不同的用途。','Third, I took the film through script, shooting and edit, and helped on the event. The film introduced the project; the research helped colleagues answer the questions that came up once a partner wanted details.'],
      ['短片上线后播放超过三万，二十多家商户表达了合作意向。我会把意向留给团队继续核实合作方式和条件，评价传播工作时再看多少意向走到了可执行的下一步。','The film passed 30,000 views and more than 20 merchants expressed interest. The next business question was which of those conversations produced an actionable partnership.'],
    ],
    probes:[
      {q:['一百多份问卷能不能说明附近商户的顾客都想参与？','Can a hundred responses stand in for every merchant’s customers?'],a:['我先看问卷是从哪里发出去、哪些人愿意填。它足以梳理共同顾虑，具体到某个商户，我还会问对方的客群和参与条件是否相近。','I would check where respondents came from. The answers can surface recurring concerns; applying them to one merchant requires checking its customers and conditions.']},
      {q:['有商户表示感兴趣，下一步你会约他确认什么？','What would you ask a merchant who expressed interest to confirm next?'],a:['我会问他希望触达哪类客户、可以提供什么资源，以及谁能确认排期。三个问题能把泛泛的意愿变成一次有准备的合作讨论。','I would ask who they want to reach, which resources they can offer and who can confirm timing. Those questions turn interest into a practical discussion.']},
    ],
  },
]

export const integratedStories:ExtractedExperience[] = cases.map((row,index) => {
  const quote = integratedResumeText.split('\n').find(line=>line.startsWith(row.start))
  if (!quote || !quote.includes(row.evidence[0])) throw new Error('Integrated résumé is missing its cited project')
  const content = (lang:Language) => ({title:say(row.organization,lang)+' · '+say(row.title,lang), detail:row.paragraphs.map(p=>say(p,lang)).join('\n\n'),
    tags:[generalCompetency(row.skill,lang)], question:say(row.question,lang),
    followUps:row.probes.map(probe=>({question:say(probe.q,lang),answer:say(probe.a,lang)})), missing:[]})
  return {...content('zh'),kind:index===3?'project':'internship', quote, tagEvidence:[{tag:row.skill,quote:row.evidence[0]}], translations:{en:content('en')}}
})

export function integratedCompetencies(language:Language) {
  return cases.map(row=>({
    name:generalCompetency(row.skill,language), quote:integratedDuties[row.duty][0],
    resumeQuote:row.evidence[0],resumeOrganization:row.organization[0],
    ...(language==='en' && {quoteTranslation:integratedDuties[row.duty][1],
      resumeQuoteTranslation:row.evidence[1],resumeOrganizationTranslation:row.organization[1]}),
  }))
}

const opening: Record<string,Pair[]> = {
  goal:[
    ['我把上市前要解决的问题收成一个：哪种人看完演示以后，还愿意继续了解这款价格不低的产品？','My goal for the prelaunch work was to identify an audience that would take a second step after the demo.'],
    ['我盯的是展会之后能不能继续联系到人。这个目标决定了我会把工作做到报名页，而不止排社媒发布。','I focused on whether we could reach people after the show, which meant following the work all the way to registration.'],
    ['我想让人看懂产品解决的问题，并愿意看完操作演示。为此我把注意力放到脚本最开头。','I wanted viewers to understand the problem early enough to stay for the demonstration.'],
    ['给这个项目做传播时，我希望商户看过短片后愿意坐下来讨论合作。因此我还要给团队准备能回应商户顾虑的材料。','I wanted merchants who saw the film to have a reason for a second conversation. That meant preparing useful evidence for colleagues.'],
  ],
  leadership:[
    ['我主动接下的是把反馈整理成设计同事可以开工的素材方向。','I took ownership of turning audience feedback into directions a designer could work from.'],
    ['我能承担的是把报名环节的问题整理清楚，好让内容和页面同事知道先改什么。','My contribution was giving content and page colleagues a clear registration problem they could act on.'],
    ['我先在脚本上把想改的镜头和原因讲清楚，再请剪辑同事一起判断画面能不能做到。','I took the lead on describing the shot and reason for a change before asking the editor how to make it work.'],
    ['我负责从脚本、拍摄一路跟到剪辑，也要想清楚成片交给其他同事后怎么用。','I owned the film from script to edit and thought through how colleagues could use it afterward.'],
  ],
  analysis:[
    ['我先从用户在什么情况下会用这个产品来拆问题。同样一句“挺有意思”，背后的购买理由可能很不一样。','I started with the occasion of use. Two people can find the same device interesting for completely different reasons.'],
    ['我把展会活动拆成看见、访问、登记和销售跟进，先找哪一步有足够证据可以动手改。','I separated exposure, visits, registrations and follow-up to find a step we could actually diagnose.'],
    ['视频表现不好时，我先找到观众具体在哪个镜头离开。','With a weak video I first looked for the actual shot where viewers left.'],
    ['我把问卷里的兴趣、顾虑和参与条件分别整理，给合作讨论留下有用的信息。','I separated interest, concerns and conditions for participation so the research could support partner conversations.'],
  ],
  influence:[
    ['要说服团队继续投一个卖点，我会把用户的反馈和他下一步做了什么放在一起。','To make the case for a message I wanted both what people said and what they did next.'],
    ['展会传播还要不要加流量，我会把不同来源从点击到登记的数据摆到一起讨论。','A discussion about buying more traffic should start with what each source does after the click.'],
    ['如果我建议剪辑同事把某句话往后移，我会先指给他看观众在哪个镜头离开。','When suggesting that an explanation move later, I can point an editor to the shot where viewers leave.'],
    ['面对合作方，我能提供的是用户真实表达过的意愿和顾虑，让对方自己判断合作是否合适。','For a prospective partner I could bring actual audience interests and concerns into the decision.'],
  ],
  teamwork:[
    ['跟设计师配合时，我需要先把模糊的人群名称翻译成一张图应该回答的问题。','To work with a designer, I needed to turn audience labels into questions a single visual could answer.'],
    ['社媒、报名页和邮件会分别落到不同同事手里，我关注的是用户从一个地方走到另一个地方时有没有落差。','Social, email and landing pages involve different people. My concern was the promise made at each handoff.'],
    ['写脚本和剪片子看的是同一个产品，眼前的问题却不同。我把复盘落到可以一起回看的一镜。','The editor and I could have different opinions about the same script. A specific shot gave us something concrete to discuss.'],
    ['传播同事要的是一条好理解的短片，负责合作的同事还需要一份能拿去谈的调研材料。','People introducing the project needed a film. Colleagues talking to partners also needed research they could use in a meeting.'],
  ],
  innovation:[
    ['我尝试用同一款产品的不同使用场景去写卖点，再看谁愿意继续了解。','I tested different use cases for the same device and looked for the audiences that took another step.'],
    ['展会获客里我尝试从报名按钮和页面入手，看能不能在相同的曝光之后多接住一些人。','I worked on the registration button and page to help more existing visitors take the next step.'],
    ['我试着把成片里的使用场景提前，再讲功能，让观众先看到结果。','I tried showing a use case before explaining the feature, so viewers could see the payoff first.'],
    ['做公益短片时，我同时准备问卷报告，让后续合作讨论有另一种证据可用。','Alongside the film I developed a survey report to give partnership conversations another source of evidence.'],
  ],
  priorities:[
    ['我会先判断哪种人最值得测试，再讨论素材的精细程度。','I would decide which audience was worth testing before polishing the creative.'],
    ['时间有限时我会先改已经有访问、却卡在登记的环节。','Under time pressure, my first priority would be a registration problem among people who had already visited.'],
    ['片子能改的地方很多，我先处理影响最多人看见功能演示的那一镜。','I would first fix the shot that kept the most people from ever seeing the demonstration.'],
    ['给合作方做报告，我先处理会影响对方是否愿意下一步接洽的信息。','For a partner report I gave priority to information that would help someone decide whether to continue the conversation.'],
  ],
  learning:[
    ['我从这个项目里学到，小规模测试最重要的是先写明自己想据此做什么决定。','I learned to define the decision before running a small test.'],
    ['我把渠道标记用到一次展会活动，学会了沿着同一条报名路径读数据。','Applying channel tags to a trade show taught me to read outcomes along a single registration path.'],
    ['看完播率只能告诉我片子有没有被看完，我后来学着把流失位置用到下一版脚本里。','I learned how to turn a retention timestamp into a change in the next script.'],
    ['我把问卷分析用到一次合作交流里，第一次认真考虑一张图交到别人手里能帮助他回答什么。','Using survey analysis for partner discussions taught me to ask which question a chart would help someone else answer.'],
  ],
}

export function integratedBehaviorCase(id:string,index:number,lang:Language, previous = false) {
  const row=cases[index], lead=opening[id]?.[index]
  const question=behavioralQuestions([],lang).find(q=>q.id===id)?.question
  if (!row || !lead || !question) return
  const actions = row.paragraphs.slice(1).map(p => say(p, lang))
  if (previous) return {question,script:[say(lead,lang),...actions].join('\n\n')}
  const decision = say(behavioralDecisions[id][index], lang)
  const introduction = say(row.paragraphs[0], lang) + (lang === 'en' ? ' ' : '') + say(lead, lang)
  actions[1] = (lang === 'zh' ? '第二，' : 'Second, ') + decision
  return {question,script:[introduction,...actions].join('\n\n')}
}

const preferredStories:Record<string,number[]> = {goal:[1,0],leadership:[2,3],analysis:[1,0],influence:[2,3],teamwork:[2,0],innovation:[2,0],priorities:[0,1],learning:[2,3]}
export function integratedBehavioralAnswers(requested:string[]|undefined, ids:Map<number,string>, lang:Language) {
  return (requested??behavioralIds).map(id=>{
    const ranked=[...new Set([...preferredStories[id],...ids.keys()])].filter(i=>ids.has(i))
    const [best,other]=ranked
    const primary=integratedBehaviorCase(id,best,lang)!
    const alternatives=other===undefined?[]:[{experienceId:ids.get(other)!,script:integratedBehaviorCase(id,other,lang)!.script}]
    return {id,...primary,experienceId:ids.get(best)!,alternatives}
  })
}

const intro:Pair = [
  '面试官您好，我叫许澄，是新闻传播学专业的应届本科生，今天应聘海外整合营销培训生。过去我在消费硬件项目做过两件相关的事，一件是弄清楚新品应该先向谁讲什么，另一件是跟到内容发布以后，看哪些人真的愿意往前走一步。\n\n做家居智能硬件上市前验证时，我整理用户反馈，发现关注环保的人和有园艺使用需求的人，关心同一台机器的理由可能不同。我和设计同事做了三组面向不同需求的素材，也参与达人试用和短视频测试。给后续推广提建议时，我会把点击、访问成本和留资放在一起，看看哪个卖点既能吸引注意，也有机会发展成实际需求。\n\n我还参与过海外展会获客，协助安排社媒和邮件内容，通过带标记的链接找到从访问到登记的流失，并参与测试按钮文案和页面结构。团队最终获得了六十五条销售线索。这段经历让我更擅长和不同岗位的人把一个问题说清楚，例如流量在哪里停了、下一步该由谁来改。\n\n如果加入团队，我希望先接手一个海外市场的新品演示简报，把用户问题翻成当地顾客容易理解的画面，再和渠道、销售同事跟进预约和试用，把顾客真正追问的事情带回下一版简报。谢谢。',
  'Hello, I’m Xu Cheng, a communications graduate applying for the International Integrated Marketing Trainee role. Two parts of my experience are particularly relevant: finding out who has a reason to care about a new product, and checking what happens after the content reaches them.\n\nBefore a home device launched, I organised feedback from potential users. A gardener and a sustainability-minded buyer might be interested in the same product for different reasons. I worked with design on three sets of visuals and supported creator trials and short-video tests. To recommend a message, I would consider clicks, visit cost and enquiries together. That helped me turn audience research into a practical creative decision.\n\nI also supported an overseas trade-show campaign. I helped coordinate social and email content, tracked where people dropped between a click and email registration, and participated in tests of the button and landing page. The campaign generated 65 sales leads. It taught me how to connect the work of the people making an invitation with the colleagues responsible for receiving and following up on the response.\n\nI would like to start with a launch brief for one overseas market, show a use case local customers recognise, and work with channel and sales colleagues to learn which enquiries turn into demos or trials. I would take their questions back into the next version of the brief. Thank you.',
]
const motivations:{q:Pair;a:Pair;focus:Pair;index:number}[] = [
  {q:['做过海外硬件推广以后，你为什么想选择海外整合营销岗？','After working on overseas hardware campaigns, why choose integrated marketing?'],a:['我想做海外整合营销，因为我特别喜欢听不同地方的人讲，同一件家务他们平时是怎么做的。写庭院设备的英文演示时，我最享受的是找到一个当地人一看就熟悉的场景，让他明白产品怎么帮得上忙。我还想把这件事往前做一步，在写第一句脚本之前就参与用户访谈，自己去听这些故事。这个岗位把当地用户研究、英文内容和渠道沟通放在同一次上市里。我很想跟完这样的项目，也跟销售同事学一学零售买手怎么看一款新品。','I want to work in international integrated marketing because I enjoy hearing how people in different places go about the same household task. When I wrote English demos for garden equipment, my favourite part was finding a scene a local viewer would recognise from their own garden. I would like to meet those people earlier and hear their stories before I write the first line of the script. This role brings user interviews, English content and channel work together on one launch. I would enjoy following it that far and learning from sales colleagues what a retail buyer looks for in a new product.'],focus:['说出海外市场工作里你乐于反复做的事，以及下一步想学什么。','Describe what you enjoy about working across markets and what you hope to learn next.'],index:0},
  {q:['如果加入海外整合营销团队，你希望怎样逐步接下一个市场的新品推广？','If you join the international marketing team, how would you grow into owning a launch in one market?'],a:['短期我想先跟完一次当地用户访谈和素材测试，独立写出一份设计同事拿来就能拍的演示简报，找当地销售一起核对表达。\n\n中期我希望负责一个市场的渠道测试，把投放、报名、销售回复连成同一批人的记录。这样我能具体说明哪类受众值得下轮预算、哪种承诺必须改。\n\n长期我希望能从新品定位一路跟到展后线索和使用反馈，把同一款硬件在不同市场的结果放在一起比较，向产品和市场团队建议下一个地区先验证什么。','In the short term I want to follow a local interview and creative test through to a demo brief that a designer can shoot, then check the wording with local sales.\n\nIn the medium term I would like to run a channel test in one market, tracking ad traffic, registrations and sales replies for the same group. I could then defend a second round of spending or identify a promise to change.\n\nIn the long term I want responsibility from positioning to post-show follow-up. Comparing use cases across markets would help me propose what the team should test before entering its next region.'],focus:['说明三个阶段分别想承担什么工作。','Describe the responsibility you hope to take on at each stage.'],index:0},
  {q:['你最需要补哪项能力，准备怎样在这个岗位上练？','Which capability would you work on first, and how would you practise it in this role?'],a:['我想补的是销售线索之后的判断。展会项目里我能讲清从点击到登记，也知道最后交付了六十五条线索。要判断哪批人后续更可能购买，我会跟一线同事一起约定什么算有效接触，先选一个渠道，把同一批线索的联系结果逐条接回来源，再据此给下一轮内容一个明确建议。','I want more practice judging what happens after a lead is captured. In the show campaign I could explain the click-to-registration journey and the 65 leads delivered. In this role I would work with frontline colleagues to define a useful contact, trace one channel’s leads through follow-up, and use the findings to change the next message.'],focus:['指出想练习的具体能力和这个岗位提供的练习机会。','Identify the skill you want to develop and where you could practise it in this role.'],index:1},
]

export function integratedOptions(section:string,recipe:string,index:number,lang:Language,behaviorId?:string):SamplePreparation[] {
  if (section==='jd' || section==='scenarios' || section==='questions') return integratedRoleQuestions(section,recipe,lang)
  const row=cases[index]
  if (section==='intro') return [{question:say(['请结合你的整合营销经历，用两分钟介绍一下自己。','Please introduce yourself in two minutes, drawing on your integrated marketing experience.'],lang),
    script:say(intro,lang),focus:say(['用卖点测试和展会跟进说明岗位匹配。','Show role fit through message testing and lead follow-up.'],lang),jdIndex:1}, alternateIntroduction(true, lang)]
  if (section==='motivation') return motivations.map(m=>({question:say(m.q,lang),script:say(m.a,lang),focus:say(m.focus,lang),storyIndex:m.index,jdIndex:cases[m.index].duty}))
  if(section!=='cases' || recipe!=='star' || !row) return []
  const story=integratedStories[index], content=lang==='en'?story.translations!.en!:story
  const beh=behaviorId?integratedBehaviorCase(behaviorId,index,lang):undefined
  const question=beh?(lang==='en'?'Using '+content.title+' as your example: '+beh.question:'以「'+content.title+'」为例，'+beh.question):content.question!
  const first:SamplePreparation={question,script:beh?.script??content.detail,
    focus:say(row.evidence,lang),followUps:content.followUps,storyIndex:index,jdIndex:row.duty}
  const [next,probe]=content.followUps!
  return [first,{...first,question:next.question,script:next.answer,followUps:[probe]}]
}

export function integratedStoryIndex(value:unknown) {
  if (!value || typeof value !== 'object') return -1
  const row=value as Partial<ExtractedExperience> & {evidence?:{quote?:string}}
  return integratedStories.findIndex(story=>row.title===story.title && row.detail===story.detail && (row.quote??row.evidence?.quote)===story.quote
    && (row.kind===undefined || row.kind===story.kind) && row.tags?.length===1 && row.tags[0]===story.tags[0]
    && (!row.tagEvidence || row.tagEvidence.every(tag=>tag.tag===story.tags[0] && typeof tag.quote==='string' && story.quote.includes(tag.quote))))
}
