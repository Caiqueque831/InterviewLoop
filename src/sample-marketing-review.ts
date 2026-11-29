import englishText from '../public/demo-materials/interview-en.txt?raw'

export const marketingEnglishTranscript = englishText.trim()
export const marketingEnglishTurns = Array.from(
  marketingEnglishTranscript.matchAll(/^Interviewer: (.+)\nCandidate: (.+)$/gmu),
  ([, question, answer]) => ({ question, answer }),
)

// The transcript is the source of record. Each row coaches one manager question in the same order.
interface ReviewCopy {
  quality: string
  intent: string
  strength: string
  gap: string
  action: string
  full: string
  compact: string
  limited?: string
  clarified?: string
}
interface ReviewGuide {
  ratings: [number, number, number, number, number]
  skill: 'motivation' | 'experience' | 'business' | 'data' | 'communication'
  evidence: string
  sourceStory?: number
  followUp?: boolean
  zh: ReviewCopy
  en: ReviewCopy
}

export const marketingReview: ReviewGuide[] = [
  {
    ratings: [5, 4, 4, 5, 4], skill: 'motivation', evidence: '我很想做一款能从前期调研一直跟到门店销售的产品。',
    zh: {
      quality: '动机具体', intent: '几段实习之间有什么联系？为什么偏偏想来消费品牌？',
      strength: '从做完调研后看不到购买结果谈起，解释了想加入品牌方的原因。',
      gap: '几段经历的来龙去脉占了开场，最想做的那份工作可以早一点说出来。',
      action: '先用一句话回答为什么选品牌，再用一段调研和一段转化经历支撑。',
      full: '我想做市场营销管培生，因为我喜欢听消费者讲为什么选一款产品，也想跟到它真正卖出去的那一天。你们做即饮茶，我能想象一个人午休时打开冰柜，只有几秒钟决定拿哪一瓶。我很想知道，盲测时他说喜欢的那种口味，到这个时候还算不算数。\n\n我的几段实习也是顺着这个兴趣走的。在奥美，我能坐下来听人讲喜欢一杯茶的理由。到了酷狗，我又有机会看到从了解权益到实际付费这一步。现在我想把这两种工作放回同一款消费品上，先从熟悉的调研和内容做起，再跟渠道同事进店。我想学的是，顾客站在冰柜前看到的东西，和我坐在办公室里设想的有多大差别。',
      compact: '我想加入消费品牌，因为我喜欢听人聊他们用什么，也想看到他们买东西时的真实选择。在奥美我能听到顾客为什么喜欢一杯茶，在酷狗我能看到人从感兴趣走到付费。在你们的即饮茶团队，我想把这两段连起来，先从调研和内容做起，再跟渠道同事进店，学着站在买午饭的顾客那边看这瓶茶。',
    },
    en: {
      quality: 'Specific motivation', intent: 'What ties these internships together, and why move to a consumer brand?',
      strength: 'The unanswered question after a research handover gives the move to a brand team a personal reason.',
      gap: 'The desired job could come before the career history.',
      action: 'Lead with why a brand, then use one research example and one purchase example.',
      full: 'I want this marketing trainee role because I like hearing why people choose a product, and I want to stay with it long enough to see it sell. With ready-to-drink tea I can picture the shopper opening a fridge at lunch with seconds to choose a bottle. I would love to know whether the flavour they liked in a blind tasting still matters to them in that moment.\n\nThat curiosity is what connects my internships. At Ogilvy I got to sit with people and hear why they liked a drink. At KuGou I could also see the step between taking an interest in a benefit and paying for it. I would like to bring those together on one consumer product, starting with research and content, then spending time in stores with channel colleagues. I want to learn how the shelf looks from the shopper’s side.',
      compact: 'I want to join a consumer brand because I enjoy hearing what people like and I want to see what they actually buy. At Ogilvy I could ask why someone liked a particular tea. At KuGou I could see interest turn into a payment. On your tea team I could bring those interests together, starting with research and content and learning from channel colleagues what the shopper choosing a drink at lunch actually sees.',
    },
  },
  {
    ratings: [5, 4, 4, 4, 5], skill: 'data', sourceStory: 0, evidence: '碰到以后有没有主动去看会员说明',
    zh: {
      quality: '判断有依据', intent: '识别付费意愿时，你把哪些行为看得更重？',
      strength: '用主动查看权益说明的行为，解释了为什么活跃用户里还需要再分人群。',
      gap: '说明了分组理由，还可以讲怎么检验这一信号有没有把更可能开通的人选出来。',
      action: '用同一周期的后续开通情况检查这个判断，区分已做的工作和下一步验证。',
      full: '我先看用户打开会员页之前在做什么。每天来唱歌说明他活跃。想用一项权益，碰到限制后主动去看开通说明，这条路径还告诉我他可能愿意为什么付钱。我会优先选后一类用户，给他看对应权益的素材。一个人从弹窗进去看过一次价格，我会先放在普通人群里。\n\n当时我负责按行为分人群、做素材，在闪屏和信息流等入口推广。要检验这条信号究竟有没有用，我会在同一入口找两组活跃程度相近的人，一组主动查过权益，一组没有。两组都用一个观察周期，各算后续开通人数占本组人数的比例。如果两组差不多，主动查看可能只是好奇，我就会重新审视这个筛选条件。',
      compact: '我优先看用户有没有碰到一项想用的权益，并主动从那里进入会员说明。这样我知道素材可以讲哪种需求。频繁唱歌或者顺手点弹窗都没给我这个依据。验证时，我会找同入口、同样活跃但没主动查权益的一组人作对照，在同一周期比较两组的开通率。差距很小，我就不会继续把这次查看当作高潜信号。',
      limited: '我先还原会员页的上一跳。用户用功能遇到限制，主动查看权益，我就知道素材该解释什么。弹窗弹出来顺手查价的人，我会先放在普通组。当时我按行为选受众和做素材。如果要复盘这次分组，我会找同一入口、活跃程度相近的普通用户，在同一个周期分别算两组有多少比例真正开通，判断那次主动查看值不值得提高投放优先级。',
      clarified: '我先看他为什么点开会员页。碰到想用的功能、主动来看说明，给了我一个具体需求。只从弹窗点进来一次，更可能只是查价。如果他过几天又因同一项权益回来，我会优先给他试对应内容。随后在同一入口，把这批人和同样活跃、只点过弹窗的人放在同一周期里比开通率。如果只是回访多，付费比例却相近，我会降低这个信号的权重。',
    },
    en: {
      quality: 'Reasoned segmentation', intent: 'Which behaviour carries more weight when deciding who might pay?',
      strength: 'Voluntarily checking a benefit explains why activity alone was too broad for targeting.',
      gap: 'Add how you would check whether the signal actually predicted activations.',
      action: 'Compare subsequent activations over the same period and label the check as a next step.',
      full: 'I looked at what happened just before someone opened the membership page. Singing every day told me they were active. Hitting a limit on a feature they wanted and opening its membership details told me which benefit might be worth paying for. I prioritised that signal for relevant creative. A single price check from a pop-up would stay in the general audience for now.\n\nI selected audiences by behaviour and made creative for placements including the splash screen and feed. To test the signal, I would compare equally active people from the same placement, some of whom voluntarily checked a benefit and some of whom did not. For the same period I would divide new paid members in each group by the size of that group. Similar rates would make me reconsider the signal; they might simply have been curious.',
      compact: 'I gave priority to people who hit a membership limit and opened the details for that benefit. It told me what need to address in the creative. Frequent singing or a single pop-up visit gave me less to go on. To test the choice I would compare activation rates over the same period with equally active users from the same placement who did not look up the benefit. Little difference would make me drop that targeting signal.',
      limited: 'I would trace the previous step. Looking up a benefit after hitting a feature limit suggests a reason to pay; a quick price check from a pop-up is more ambiguous. I selected audiences by behaviour and matched creative to the benefit. On review I would compare their activation rate with equally active users from the same placement over the same period. That gives me a way to decide whether the targeting rule deserves more budget.',
      clarified: 'I would ask why they opened the membership page. Returning to the same benefit after hitting its limit gives me a specific reason to try matching creative. A one-off price check from a pop-up does not tell me as much. I would compare the returning users with equally active pop-up visitors from the same placement over the same period. If visits rose but paid activation rates were alike, I would give repeat visits less weight in targeting.',
    },
  },
  {
    ratings: [5, 5, 4, 4, 5], skill: 'data', followUp: true, evidence: '单独这一次，我不会。',
    zh: {
      quality: '回应直接', intent: '一个弱信号能把用户列作优先投放对象吗？',
      strength: '先给出决定，再用弹窗查看价格解释一次点击为什么可能误导。',
      gap: '再次回来也可能仍在比价，可以保留一次检查判断的机会。',
      action: '补一句打算观察的后续行为。',
      full: '只有这一次点击，我暂时不会把他列为优先投放的人。我想先知道这个点击是怎样发生的。弹窗出来时看一眼价格，跟唱到想用的功能、主动找会员说明，都是一次点击，却代表不同的需要。要是过几天他又因为同一权益主动回来，我会先给他试一版对应的素材，后面看实际开通情况，再决定这类行为值不值得加大投放。',
      compact: '只看一次访问还不够。我会先问他从哪个入口来的、当时想做什么。被弹窗带去看价格的人，我不会急着算高潜；后来又因为同一权益回来，才值得我优先试相关素材。最后仍用这批人是否实际开通检查这个判断。',
    },
    en: {
      quality: 'Direct response', intent: 'Would one weak signal be enough to prioritise a user?',
      strength: 'Answers immediately and gives a credible explanation for an incidental click.',
      gap: 'A return visit could still be price shopping, so add a check on the inference.',
      action: 'Name one later behaviour you would look for.',
      full: 'On one click alone I would hold off. I’d want to know how it happened. Checking a price when a pop-up appears and actively looking for membership details when a feature is blocked are both clicks but suggest different needs. If the person returned for that same benefit later, I’d try relevant creative and look at activations before increasing spend on users with that behaviour.',
      compact: 'I’d first ask where the visit came from and what the user was trying to do. A quick price check from a pop-up would not put them near the front. Returning for the same benefit is a stronger reason to test relevant creative. Actual activations would still be the check.',
    },
  },
  {
    ratings: [5, 4, 5, 5, 5], skill: 'experience', followUp: true, sourceStory: 0, evidence: '开通量涨 20% 是整个项目的结果。',
    zh: {
      quality: '分工清楚', intent: '简历上的整体增长背后，实习生交付了哪些可看得见的东西？',
      strength: '交代了素材、礼包和四处引导的工作，也说明了同期多个动作对整体开通量的影响。',
      gap: '如果面试官想看实物，最好能立刻选出自己最熟悉的一处入口。',
      action: '挑一处引导，准备说明修改前用户看见什么、改完能看懂什么。',
      full: '我负责的是把不同人的需求落到具体的推广素材和产品入口上。酷狗唱唱的用户里，对权益已经有兴趣的人，我会在广告里讲他用得上的那项权益；对价格还犹豫的人，我做了低价礼包的方案。我也参与新增四处付费引导，改横幅和弹窗的文案，让用户看得懂点进去能得到什么。\n\n最接近入口这项工作的指标，是付费引导点击率提升了 30%。会员开通量提升 20% 是整个项目的结果，那段时间礼包和多个广告位都在跑。我能把每项交付拿出来讲，但要把开通增长拆到某一句文案，还需要单独对照的数据。',
      compact: '我亲手交的是分人群推广素材、低价礼包方案，还有四处付费引导和相应文案。前两项解决“给谁看什么”，入口解决“看到权益后怎么继续了解”。引导点击率提升 30%，说的是入口被点的表现；整体开通量提升 20%，是几项工作同时上线后团队观察到的结果。',
    },
    en: {
      quality: 'Clear ownership', intent: 'What individual deliverables sit behind the project-wide growth claim?',
      strength: 'Names the creative, bundle and four prompts and explains why concurrent work affects the activation figure.',
      gap: 'Be ready to show one particular entry point in detail.',
      action: 'Pick one prompt and describe what the user understood before and after the change.',
      full: 'My part was turning different needs into specific creative and product entry points. I featured a relevant benefit for people already interested in membership and worked on a lower-priced bundle for people still hesitating. I also helped add four payment prompts and changed banner and pop-up copy so people knew what they would find after clicking.\n\nClick-through on the prompts rose 30%, the measure closest to that entry-point work. Activations rose 20% across the project while the bundle and several placements ran together. I can show what I delivered, but attributing a share of activations to one line of copy would require a separate comparison.',
      compact: 'I delivered audience-specific creative, a lower-priced bundle proposal and four payment prompts with revised copy. The creative and bundle addressed what to offer each group, and the prompts helped people continue. Prompt click-through rose 30%. The 20% activation increase was the whole project’s result while several changes ran together.',
    },
  },
  {
    ratings: [5, 4, 4, 4, 5], skill: 'experience',
    evidence: '自己能交出去的是一版可以确认参加人员的名单。',
    zh: {
      quality: '交付可见',
      intent: '候选人能否独立把一个任务跟到别人可以使用？',
      strength: '说明了统一模板、追名单和人力排考的衔接，也交代了两届项目的团队分工。',
      gap: '可以用一个典型返工原因说明模板为什么要改。',
      action: '选一项会影响排考的字段，讲清接收方需要它做什么。',
      full: '我会选 TCL 的报名流程，因为这件事可以看到很清楚的交付终点：人力资源同事拿到名单就能排考。业务部门发出了表，不代表接收方知道哪个版本有效。那时我先从排考需要确认谁参加倒推，把申报内容和提交要求整理成统一模板，再跟各部门确认提交情况，维护名单和时间节点。\n\n这样一来，我可以说清自己做完了什么：交出可确认参加人员的名单，以及下一轮也能照着走的提交要求。企业学徒项目顺利完成两届，则是人力资源和业务部门一起推进的结果。',
      compact: '在 TCL，我把报名流程从部门提交跟到了人力能排考。一个人即使把表发了，名单版本没确认，接收方依然不能用。我梳理申报要求、做统一模板、跟名单和节点，最后交出可用名单。两届项目完成是团队的成果，我负责的是这道交接能顺利发生。',
    },
    en: {
      quality: 'Tangible delivery',
      intent: 'Can the applicant take ownership of a task through to a usable handover?',
      strength: 'Connects the form, roster and exam scheduling and identifies the wider team behind two cohorts.',
      gap: 'A typical reason for rework would make the form change more tangible.',
      action: 'Choose one field HR needs and explain its use in scheduling.',
      full: 'I’d choose enrolment at TCL because the endpoint was clear: HR needed a list it could schedule an exam from. A department sending a spreadsheet did not necessarily tell HR which version was final. I worked backwards from the need to confirm participants, organised the form and submission requirements, followed departments’ submissions and kept the roster and milestones current.\n\nMy deliverables were the usable list and a submission process that could be used again. The completion of two apprenticeship cohorts was the joint work of HR and the business teams.',
      compact: 'At TCL I followed enrolment from department submissions until HR could schedule exams. A sent spreadsheet was little use if the confirmed names or current version were unclear. I standardised what teams submitted and tracked the roster and deadlines. A usable handover was mine; running two cohorts was a team result.',
    },
  },
  {
    ratings: [5, 4, 4, 5, 4], skill: 'experience', sourceStory: 1, evidence: '我会把品牌主推的信息、内容形式和留言放在一起读。',
    zh: {
      quality: '方法具体', intent: '让候选人自己挑一个有代表性的竞品研究，听听他的判断和产出。',
      strength: '用啤酒竞品的留言解释了一份月报怎样超越活动罗列。',
      gap: '还可以直接点出读者拿这份报告能做的一个选择。',
      action: '选一条内容，练习把观察整理成一句给策划的建议。',
      full: '我最有成就感的是奥美给啤酒品牌做的竞品月报。我要跟六个品牌在微博和抖音上做了什么。资料越多，越容易交出一串活动日期，但策划真正要决定的是，哪些点子值得参考。\n\n我会把三个东西放在同一条记录里：品牌想讲什么、用了什么形式、用户留言在接什么话。比如两个帖子互动都好，一个底下有人主动聊这款酒配什么菜，另一个都在问怎么领赠品。前一个可以去找产品表达的线索，后一个更适合给做活动的同事看。我把观察和原帖放在一起交给团队，让他们讨论创意时有实例可翻。最后用哪个方向由策划和客户决定。',
      compact: '我会选奥美的啤酒月报。跟六个竞品时，我没有只按品牌列活动，而是把每条帖子的主张、拍法和用户回应放在一起看。提到味道和饮用场合的留言，能帮助策划发现值得测的卖点；问抽奖规则的留言，则更能说明活动玩法。我的交付是带着原帖的这份区分，让团队知道借鉴一个案例到底要借鉴什么。',
    },
    en: {
      quality: 'Specific method', intent: 'Which competitor project does the applicant choose, and what judgement did they contribute?',
      strength: 'Comments on beer campaigns illustrate how the report went beyond listing activity.',
      gap: 'State one decision a reader could make with the report.',
      action: 'Turn one observation into a sentence a planner could act on.',
      full: 'I’m proudest of the beer competitor report at Ogilvy. I followed six brands on Weibo and Douyin. With that much material it would have been easy to hand over a calendar of activities. The planners needed to know which ideas might help their own brief.\n\nFor each post I considered what the brand wanted to say, how it presented the idea and what people actually responded to. Two posts might both attract attention, but comments about what food to pair with a beer are a different lead from questions about claiming a gift. One could inform a product proposition, the other a promotion mechanic. I included the source posts so planners could assess each observation. The planners and client chose the final direction.',
      compact: 'I’d pick Ogilvy’s beer report. I followed six competitors and read the message and format against what people actually discussed. Taste and occasion comments give a planner a possible product benefit to test. Questions about a prize tell a different story about participation. My contribution was a report that made the distinction visible and let readers return to the original posts.',
    },
  },
  {
    ratings: [5, 5, 4, 5, 5], skill: 'business',
    followUp: true,
    evidence: '我会把它收在活动玩法下面。',
    zh: {
      quality: '用途明确',
      intent: '能否说明竞品研究怎样帮助策划做选择？',
      strength: '把活动机制和产品卖点的参考价值区分开，说明了报告的实际读者。',
      gap: '可以带出一条代表性留言，让读者看到判断的来由。',
      action: '用一句结论、一条留言和一个用途介绍一页月报。',
      full: '最有用的是能帮策划决定“这条到底该学什么”的发现。比如某条啤酒内容互动很高，我不会只在月报里写它受欢迎。我会去看评论。如果大家都在问赠品怎么领，我会把原帖和典型留言放在活动机制下，给想设计参与方式的同事看。\n\n如果团队要找口味或饮用场合的表达，我会换一组用户主动谈到酒的帖子。这样的证据足以提出一个创意方向，值不值得成为品牌主张，还要再验证。我的工作是把证据和用途说清，让开会的人能回到原帖判断。',
      compact: '我会告诉策划这条案例能帮他做哪个决定。奖品吸引来的留言，支持的是怎样让人参与活动；顾客自己提到吃什么时想喝这款酒，才给产品表达提供线索。我把结论和原帖一起交，便于他核实，也便于决定下一步该验证什么。',
    },
    en: {
      quality: 'Clear use for planning',
      intent: 'How does competitor research support a planner’s actual choices?',
      strength: 'Distinguishes evidence for promotion mechanics from evidence for a product message.',
      gap: 'A representative comment would make the basis of the interpretation visible.',
      action: 'Introduce one report page with a conclusion, a comment and a use.',
      full: 'The useful finding tells a planner what to borrow. I would not describe a high-engagement beer post simply as popular. If most comments ask how to claim the gift, I’d link the original and a representative comment as a reference for designing a promotion.\n\nIf the team needs a flavour proposition or drinking occasion, I’d bring back posts where people spontaneously discussed the beer. That evidence can suggest a creative direction worth testing. My job was to make the evidence and its use clear so the team could judge it.',
      compact: 'I’d tell the planner which decision a case can inform. Gift questions offer evidence about participation. Someone mentioning the meal they like with the beer points toward a possible product message. Linking each observation to the original post makes the next testing decision easier.',
    },
  },
  {
    ratings: [5, 5, 4, 5, 4], skill: 'business', evidence: '我会找同一排货架、同一顿饭可能选的几款',
    zh: {
      quality: '比较条件清楚', intent: '竞品和消费者两类信息要如何一起支持一次产品选择？',
      strength: '把可比的竞品放回同一顿午饭，并把宣传用词和消费者自己的描述接到提案选择上。',
      gap: '“入口不甜”作为举例很清楚，还可以说要在哪一群人身上先测。',
      action: '给一个待测卖点选定一群顾客和一次具体的购买场合。',
      full: '我最在意的是，消费者反馈和竞品比较是不是在回答同一个购买问题。比如我们想知道午饭配茶的人为什么会换品牌，我会去看他那顿饭真能买到的几瓶，比较同一排货架上的价格、主张和摆放。\n\n然后我会请顾客回忆最近一次怎么挑：看了哪些、最后拿了什么、为什么。条件允许的话，再看他面前真的有选择时会拿哪瓶。竞品都写“清爽”只说明这个词常见；顾客自己说第一口没那么甜，给我的却是一句可以测试的具体表达。我会把这个说法拿回同类午餐顾客那里验证，再决定要不要写进提案。',
      compact: '我不会把网上的竞品清单跟一堆脱离场景的采访放在一起就下结论。我先选一次具体购买，看当场有哪些替代品，再听同一类顾客讲为什么拿这瓶，也看实际选择。比如“清爽”是品牌的常用词，“入口没那么甜”可能才是顾客的感受。我会先在目标午餐人群里测试这句话。',
    },
    en: {
      quality: 'Comparable alternatives', intent: 'How can competitor and consumer evidence inform the same product decision?',
      strength: 'Matches competitors to a real lunch occasion and compares the language of claims with shoppers’ own words.',
      gap: 'Say which group would test the proposed taste message first.',
      action: 'Choose an audience and one buying occasion for a message test.',
      full: 'I want consumer and competitor research to answer the same purchase question. If the decision is how to make lunchtime tea buyers switch, I’d compare bottles they could really buy with that meal: shelf, price, claim and placement.\n\nI’d ask shoppers about their last purchase, what they considered and why they chose it. Where possible I’d observe an actual choice too. If every competitor says refreshing, that tells me the word is common. If a shopper volunteers that the first sip is less sweet, that gives me something specific to test. I’d take that wording back to similar lunch buyers before recommending it in a proposal.',
      compact: 'I’d define a purchase occasion, compare the alternatives actually available and hear why the shopper picked one. Then I’d check their words against what they do. A common pack claim such as refreshing and a shopper’s description of low sweetness mean different things. I’d test the latter with the intended lunch audience.',
    },
  },
  {
    ratings: [5, 4, 4, 5, 4], skill: 'communication', sourceStory: 2, evidence: '一个人接下来问儿童座椅好不好装，另一个人关心父母坐长途累不累。',
    zh: {
      quality: '场景鲜明', intent: '能不能听出顾客的问题，并把它变成能拍、值得拍的内容？',
      strength: '用同一个后排空间问题说明两个不同需求，选题依据能让人看见实际画面。',
      gap: '选题可以落在具体一条视频的第一个镜头上。',
      action: '从儿童座椅和长途乘坐中挑一个，用一句话讲清开场画面。',
      full: '蔚来门店里，顾客最初问的往往是一个配置，我挑选题时会听他接下来想怎么用。比如都问“后排大不大”，一个人要装儿童座椅，另一个人怕长辈坐长途累。念一遍轴距，两个人最想知道的都没讲清楚。\n\n我会优先选在门店反复出现、用实车又能演给他看的问题。儿童座椅这个例子里，开场就可以让人看到装椅子时的进出空间。上线后我也会看评论和私信：有没有人带着自家的座椅、乘坐人数来继续问？这比只看赞数更能告诉我，选题有没有把真正的顾客问题接住。',
      compact: '我从门店常听见的问题里挑选题，再问它背后的用车场景。后排空间对装儿童座椅和陪长辈出行是两回事，拍法也要分开。选定一个需求后，我会用实车做可见的演示，发完再看评论和私信有没有更具体的使用咨询。',
    },
    en: {
      quality: 'Vivid use case', intent: 'Can the applicant hear the customer’s need and turn it into a filmable topic?',
      strength: 'One rear-seat question leads to two distinct needs and makes the editorial choice visible.',
      gap: 'Take the idea as far as the opening shot of one video.',
      action: 'Choose the child-seat or long-journey example and describe the first shot.',
      full: 'At NIO, shoppers often opened with a specification. I listened to what they wanted to do next. Two people might ask how big the back seat is, but one needs to fit a child seat and the other worries about an older parent on a long journey. Reciting the wheelbase answers neither real question.\n\nI’d prioritise recurring store questions that could be demonstrated in the car. For the child-seat example I could open on access while fitting it. Afterwards I’d read comments and messages for people asking about their own seats or passengers. That would say more about whether the topic helped than a like count alone.',
      compact: 'I’d start with recurring store questions and the use case behind each. Rear-seat room means something different for a child seat and an older passenger on a long drive. I’d film a visible demonstration for one need, then look for comments or messages describing a viewer’s actual situation.',
    },
  },
  {
    ratings: [5, 5, 5, 4, 5], skill: 'data', followUp: true, evidence: '具体到那一篇，我没有到店数。',
    zh: {
      quality: '数据范围准确', intent: '内容带来的咨询能否一路追到实际试驾？',
      strength: '把单篇咨询和有效留资，与各种来源合计的门店试驾区分得清楚。',
      gap: '“对上”之后还可以说明预约未到店的人应该怎样计数。',
      action: '把一次内容咨询按留资、预约和实际试驾三个动作讲清楚。',
      full: '具体到咨询最多的那篇，我能确认的是四五十条咨询，其中大约 65% 留下了有效联系方式。留了电话，和最后真的到店开车，是两个不同的结果。门店每周六到十位试驾包含好几种来源，我不能从这个总数里直接报出那篇内容的贡献。\n\n如果要回答到具体人数，我会从那篇内容的有效联系人查起，把重复的人合并，再跟门店的跟进和到店试驾记录核对。有人留了电话但没到，也有人约过时间后来取消，最终我只会报能对应到实际试驾的那一批。',
      compact: '我没有那一篇单独的试驾数。它带来四五十条咨询，约 65% 留下有效联系方式。每周六到十位试驾是整个门店各个来源加起来的结果。要算这一篇，我会把来自它的联系人逐一对到实际试驾记录，重复咨询和只预约没到的人单算。',
    },
    en: {
      quality: 'Correct scope', intent: 'Can enquiries from one post be traced through to actual test drives?',
      strength: 'Separates single-post enquiries and usable leads from store-wide test drives across different sources.',
      gap: 'Explain how a booking that never arrived would be counted.',
      action: 'Distinguish a usable contact, a booking and a completed drive.',
      full: 'For that post I can confirm around forty to fifty enquiries, with valid contact details from about 65%. Leaving a number and actually driving the car are two different outcomes. The six to ten weekly test drives were for the whole store across several sources. I don’t have a test-drive count for the post alone.\n\nTo get one, I’d take the contacts from that post, remove repeat enquiries and match them to follow-up and completed test drives. Someone who booked and cancelled belongs in a different column from someone who turned up. I’d report the number I could trace to an actual drive.',
      compact: 'I can give you the post’s enquiries, roughly forty to fifty, and about 65% left valid details. I don’t have its completed drives. Six to ten per week was the whole store across multiple sources. I’d match distinct contacts from the post to completed drives and keep no-shows and duplicate enquiries separate.',
    },
  },
  {
    ratings: [4, 4, 3, 5, 5], skill: 'motivation', evidence: '您负责的是即饮茶和便利店，这点很吸引我。',
    zh: {
      quality: '岗位信息准确', intent: '候选人从现有信息里看到了怎样的业务和消费场景？',
      strength: '把岗位介绍里的研究和渠道工作落到午餐买茶的货架选择上。',
      gap: '回答主要谈到了品类和渠道，对这家品牌本身的理解还可以靠真实的产品观察补充。',
      action: '面试前看一次实际的货架或已公开的产品页，准备一条能指到实物的观察。',
      full: '我从岗位介绍里了解到，你们的即饮茶团队既做消费者研究，也和便利店渠道一起跟新品表现。这件事吸引我，因为在门店里，顾客通常只给一瓶新茶很短的时间。比如午饭已经拿在手里，开冰柜时，他第一眼看到了什么？货架上的一句话和他第一口喝到的感觉，是不是一回事？\n\n如果加入，我想先听团队说清楚这次最想争取哪种顾客，再随渠道同事去店里看看他到底在几瓶茶里选。这样我拿回来的调研意见，才能告诉品牌组该改包装上的话，还是换一个让人愿意试喝的场合。',
      compact: '我了解到你们把即饮茶的消费者研究和便利店渠道放在同一个岗位里。午饭时顾客开冰柜，很快就决定拿哪一瓶。我想先弄清你们最想争取谁，再进店看他眼前有哪些选择、从瓶身读到什么，把看见的问题带回品牌组。',
    },
    en: {
      quality: 'Accurate role context', intent: 'What business and shopping occasion has the applicant picked up from the information available?',
      strength: 'Connects research and retail responsibilities to a real decision in front of a lunchtime fridge.',
      gap: 'It says more about the category and channel than about the brand itself. An actual product observation would add specificity.',
      action: 'Before a real interview, inspect a shelf or public product page and bring one concrete observation.',
      full: 'From the role brief I understand that your ready-to-drink tea team does consumer research and works with convenience stores on new launches. What interests me is the short moment the product gets in front of a real shopper. If someone already has lunch in one hand, what catches their eye when they open the fridge? Does the promise on the bottle match the first sip?\n\nI’d start by finding out who the team most wants to win. Then I’d join a store visit to see the choices that person actually faces. That would help me offer a specific recommendation about the pack message or the occasion for a trial.',
      compact: 'I understand that your team links consumer research with convenience-store execution for ready-to-drink tea. At lunch a shopper may spend only moments in front of the fridge. I’d like to understand who the team wants to win, then see what that person can actually find and read on the shelf.',
    },
  },
  {
    ratings: [5, 5, 4, 5, 4], skill: 'business', evidence: '是想让原来不喝茶的人试一口，还是让已经买茶配午饭的人换一瓶？',
    zh: {
      quality: '目标清楚', intent: '拿到一个宽泛的新品任务，能否先确定希望谁改变什么选择？',
      strength: '先区分试新品和换品牌两种任务，再选一个场景展开调研、卖点和验证。',
      gap: '提案最后可以落到一个具体交付，例如门店里能执行的一次试饮。',
      action: '沿午餐换购的假设，说出一个主张和一项可以进店执行的测试。',
      full: '我会先跟团队确认，这次上新要改变谁的哪一次选择。让平时不喝茶的人愿意尝一口，和让午饭本来就买茶的人换个牌子，提案的重点会很不一样。\n\n假设选的是第二个，我会去午市看顾客拿什么茶、旁边还有哪些选择，再问他为什么拿这一瓶。带着大家常提的理由去试喝，把能尝出来的差别写成一句话。比如有人在意第一口甜不甜，就让他在配午餐时亲自尝，也让冰柜旁的提示用同一句他听得懂的话。\n\n最后我会和渠道一起看，在有货、做过试饮的地方，这群原来买别的茶的顾客有没有愿意付款换一瓶。这个结果能帮我们决定提案里的卖点和体验安排值不值得继续做。',
      compact: '我先问目标是拉来第一次喝茶的人，还是让原本买茶的人换品牌。如果是午餐喝茶的人，我会进店看他现在选哪瓶、问出原因，再试出一个他能感知的差别。提案把这个理由、试喝场合和购买时刻连起来，最后用顾客有没有愿意花钱换一瓶来验证。',
    },
    en: {
      quality: 'Clear objective', intent: 'Faced with a broad launch brief, can the applicant identify whose choice needs to change?',
      strength: 'Distinguishes trial from brand switching, then uses one occasion to connect research, the message and a test.',
      gap: 'End with a tangible piece of the proposal, such as an in-store sampling test.',
      action: 'Give one proposition and one store test for a lunchtime switching objective.',
      full: 'I’d first agree with the team whose choice we want to change. Getting someone who never buys tea to try a sip is a different brief from persuading someone who already buys tea with lunch to switch brands.\n\nFor the second brief, I’d watch what lunch shoppers pick, what else they could buy and why they reach for that bottle. I’d taste the alternatives with them and put one perceptible difference into their words. If sweetness on the first sip matters, I’d let them taste that with lunch and carry the same clear promise to the fridge.\n\nI’d then work with the channel team to see whether shoppers who usually buy another tea actually pay for ours where it is in stock and available to try. That tells us whether the message and the trial deserve a bigger launch.',
      compact: 'I’d clarify whether we want first-time tea drinkers or lunchtime tea buyers to switch. For switchers, I’d observe the existing choice, learn why it wins and test a difference people can taste. I’d connect that one promise to a lunch tasting and the shelf, then check whether those shoppers actually buy the new tea.',
    },
  },
  {
    ratings: [5, 5, 4, 5, 4], skill: 'business',
    evidence: '我会翻最近几条商业合作，看博主实际怎么拍、大家看完在问什么',
    zh: {
      quality: '达人选择具体',
      intent: '选择合作账号时，怎样识别受众、内容风格和使用场景的匹配？',
      strength: '用工作日便当和评论里的搭配问题，说明了哪种账号可能接触到目标顾客。',
      gap: '可以再说明首轮合作后，凭哪种信号考虑追加。',
      action: '给第一批合作设定一项内容表现和一项购买意向观察。',
      full: '我会先把这款饮料最可能出现的场合定下来。如果是配工作餐，第一批账号里我会找平时就在拍便当、午休探店的人。翻他的内容时我会看两样东西：画面里这瓶饮料能不能自然出现，评论里是不是真有人按他的建议去搭配、去找店。\n\n再往前翻几次商业合作，看换成产品推荐以后，读者还会不会这样交流。然后请少量合适的博主试喝，让他们讲出自己会在什么时候喝、喜欢哪里。回看时我关心的是哪种场景让人问哪里能买、想配什么吃，它能帮我定下一批要找谁。',
      compact: '如果目标是工作日配午餐，我会找本来就讲便当和午休吃什么的博主，读最近的商业笔记和评论。读者在问怎么搭、哪里买，比账号粉丝多更能说明适合这次任务。第一批先试喝，看谁能自然讲出购买场景，再考虑扩大。',
    },
    en: {
      quality: 'Specific creator selection',
      intent: 'How does the applicant judge fit among the audience, creator and product occasion?',
      strength: 'Weekday lunch content and pairing questions illustrate the audience she wants to reach.',
      gap: 'State what would justify commissioning more work after the first round.',
      action: 'Choose one content signal and one purchase-intent signal for the pilot.',
      full: 'I’d start with the occasion we want the drink to own. For weekday lunches I’d look for creators who already post about packed lunches or places to eat on a break. Can the drink appear naturally in their content? Do readers actually ask about pairings or go looking for a place they recommend?\n\nI’d read recent sponsored posts too, to see whether that conversation survives a commercial recommendation. I’d invite a small first group to taste the drink and describe when they would choose it. Questions about where to buy or what food to pair it with would tell me which occasions and creators deserve a second round.',
      compact: 'For a lunch drink I’d start with creators who already cover weekday meals. I’d read recent sponsored posts and the comments for genuine interest in pairings and availability. I’d invite a small group to taste it and use the buying occasions that readers respond to when choosing the next group.',
    },
  },
  {
    ratings: [5, 4, 4, 5, 5], skill: 'business',
    evidence: '我才会把大头转去投放。',
    zh: {
      quality: '预算取舍明确',
      intent: '当下缺少可用的卖点还是触达，预算先解决哪个问题？',
      strength: '给轻量素材留了测试费用，准备等有效表达出现后再扩大投放。',
      gap: '可以说明在已有成熟素材时怎样调整分配。',
      action: '分别为“素材还没验证”和“已有有效素材”定一项优先投入。',
      full: '我会按下一笔钱最需要弄清什么来分。新品刚起步，如果还不知道顾客相信哪个卖点，我会先做两三条成本可控的素材，每条只讲一个大家能感知的理由。同时留一小笔投放费，让不同素材在相近的人群里都有被看到的机会。\n\n判断时，我除了看互动，还想知道有没有人问哪里买、有没有点到销售页。发现其中一个理由确实让人往购买多走一步，我才会把更多钱用在放大它。反过来，如果团队已经有对这群顾客有效的素材，缺的是触达，那预算就应该先补投放。这样每笔钱都在解决眼下真正卡住的事。',
      compact: '我先判断缺的是好素材，还是现有素材没触达到顾客。前一种先做几条各讲一个卖点的轻量内容，留一点钱给相近人群试投，对比购买咨询和销售页访问。看到哪个理由更能带来下一步行动，再把主预算放到它身上。',
    },
    en: {
      quality: 'Clear budget priority',
      intent: 'Does the next yuan need to buy a workable message or enough reach?',
      strength: 'Keeps a test budget for lightweight creative and scales distribution after a message performs.',
      gap: 'State how the split changes when mature creative already exists.',
      action: 'Name your priority with untested creative and with proven creative.',
      full: 'I’d allocate the money to the decision we still need to make. If we don’t yet know which promise shoppers believe, I’d fund two or three inexpensive creative variants, each making one perceptible point. I’d reserve enough media budget to put each in front of comparable people.\n\nAlongside engagement I’d look for questions about availability and visits to the sales page. Once one reason makes people take that next step, I’d shift more money into its distribution. If the team already has creative that works with this audience and simply lacks reach, I’d start with more media.',
      compact: 'I’d decide whether we lack convincing creative or enough reach. For an untested claim, I’d make a few simple variants and reserve some media to compare them with similar audiences. I’d scale the one that brings buying enquiries and visits to the sales page. Existing, proven creative would justify spending on reach sooner.',
    },
  },
  {
    ratings: [5, 5, 4, 5, 4], skill: 'data',
    evidence: '我先核对做传播的地方和铺货的地方是不是一回事。',
    zh: {
      quality: '排查顺序清楚',
      intent: '出现传播热度与终端销售落差时，能否定位具体断点？',
      strength: '先看传播区域与实际有货的门店是否重合，再到货架观察自己的推测。',
      gap: '可补充用同一时间窗口核对门店动销，避免到货先后造成误判。',
      action: '说明需要和渠道同事核对的门店、日期和一个销售数据。',
      full: '我先确认在线上聊这瓶饮料的人，有没有机会在店里买到它。我会和渠道同事把传播覆盖的商圈、门店到货时间和冷柜里的现货对在一起。如果顾客看到内容的那几天，附近几家店还没上架，我会先补铺货或调整投放范围。\n\n接下来才去有货的店看。顾客找不到这瓶，就先看陈列；拿起来又放回去，我会听他在意的是价格、口味还是没看懂产品。反过来，如果看过内容的人只记得一个活动，说不出为什么要买这款饮料，我会回到内容里改卖点。这样安排，是为了先找到兴趣走到购买时到底断在哪里。',
      compact: '我会先对传播区域、门店到货日期和实际库存，再去有货的店看顾客怎么买。找不到产品就查陈列，顾客拿了又放下就问原因。只有当已经看过内容的人也讲不清这瓶饮料为什么值得买，我才优先改传播。',
    },
    en: {
      quality: 'Clear diagnostic order',
      intent: 'Can the applicant locate the break between online attention and retail sales?',
      strength: 'Checks campaign geography against store availability, then proposes observing shoppers at the shelf.',
      gap: 'Match sales and stock dates to avoid confusing delivery timing with weak demand.',
      action: 'Identify the stores, dates and one sales measure you need from retail colleagues.',
      full: 'First I’d find out whether the people talking about the drink could actually buy it. With the channel team I’d line up the areas reached, delivery dates and cold stock. If the nearby stores had no bottles while the campaign was running, I’d fix availability or redirect the media.\n\nThen I’d visit a stocked shop. If a shopper can’t find the bottle, I’d look at placement. If they pick it up and put it back, I’d ask whether price, flavour or the pack message held them back. If people reached by the content remember a promotion but no reason to buy this drink, I’d revisit the message. Each finding leads to a different first action.',
      compact: 'I’d line up reach with store locations, delivery dates and stock. In a store that has the bottle, I’d watch whether the shopper finds it, picks it up or leaves it behind, and ask why. I’d prioritise the message if people who saw the content can recall the campaign but no reason to buy.',
    },
  },
  {
    ratings: [5, 4, 5, 5, 4], skill: 'experience', sourceStory: 1, evidence: '我比较擅长把一句含糊的反馈问具体，再整理给下一位要用它的人。',
    zh: {
      quality: '优势有例证', intent: '这位应届生带进品牌团队的具体本领是什么？',
      strength: '用“清爽”的两种意思说明了怎样把访谈反馈整理成有用的卖点线索。',
      gap: '一个完整例子就足以证明这项优势，留时间给岗位落点。',
      action: '把奥美的例子压成两句，最后说清能给品牌组交什么。',
      full: '我的优势是能把顾客一句很笼统的反馈问具体，再把答案交给要做决定的人。奥美做饮品调研时，两个人都说一杯“清爽”，一个可能指入口不甜，另一个说的是喝完的回味。如果整理时只记一个形容词，策划能写出来的东西很有限。我会把各自的理由和他选的那杯放在一起。\n\n在蔚来我也发现，问后排空间的人，有人要装儿童座椅，有人要带长辈出门，能帮到他们的演示完全不同。进品牌组，我能把消费者原话还原成这种具体的使用差别，再告诉团队下一轮先试哪个卖点、该找谁来验证。',
      compact: '我能把顾客的原话问到足够具体，让下一位同事有判断依据。饮品盲测里同一个“清爽”，可能是入口不甜，也可能是回味。门店顾客问后排空间，也可能分别在问儿童座椅和长辈乘坐。把这个差别问出来，我才能建议品牌组先验证哪种表达。',
    },
    en: {
      quality: 'Evidence-backed strength', intent: 'What particular skill would this graduate bring to the brand team?',
      strength: 'Two meanings of refreshing show how a research comment becomes a usable proposition.',
      gap: 'One well-developed example leaves more room to name the role-specific contribution.',
      action: 'Give the Ogilvy example in two sentences and end with the deliverable for a brand team.',
      full: 'My strength is turning vague feedback into something the next person can act on. During drinks research at Ogilvy, two people might both call a cup refreshing. One could mean a less sweet first sip and the other the finish. If I recorded only the adjective, the planner would have little to work with. I’d put each person’s reason next to the cup they chose.\n\nAt NIO a question about rear-seat room could mean fitting a child seat or taking an older parent on a long drive. Each calls for a different demonstration. In a brand team I can bring back those distinctions and suggest which message to test and with whom.',
      compact: 'I ask what a shopper means and preserve the answer for the person making the decision. Refreshing can mean low sweetness on the first sip or a particular finish. Rear-seat room can mean a child seat or comfort for an older relative. Making the distinction gives a brand team something concrete to test.',
    },
  },
  {
    ratings: [5, 4, 3, 5, 5], skill: 'motivation', evidence: '我想先把一个单品跟完整',
    zh: {
      quality: '规划清楚', intent: '候选人期待的成长路径和品牌团队实际的工作相符吗？',
      strength: '用一次完整上新定义下一步成长，明确最终希望承担取舍和结果责任。',
      gap: '可以选一项近期交付，作为承担整次上新前的第一步。',
      action: '给出入职后愿意独立接手的一件事，以及希望从中学到什么。',
      full: '我想先把一个单品从消费者调研一直跟到上市后的门店销售。以前在奥美，我把调研发现整理给策划；在会员推广里，我能看到点击和开通。下一步我想把这两种经验接起来，看自己在前面推荐的卖点，到了真实货架上顾客还认不认。\n\n我愿意从能独立交付的一块开始，比如带着一个明确的问题跑门店，把原话和购买选择整理成团队能用的建议。等我既能判断一个卖点值不值得投，也能和渠道同事解释上市后的结果，我希望能自己负责一次完整上新。',
      compact: '我想先跟完整一个单品，知道从调研里选出来的卖点，到了门店还成不成立。先独立做好一块，比如把门店观察变成可验证的建议。之后我希望能负责一轮上新，既能建议钱往哪花，也能回来解释顾客为什么买或没买。',
    },
    en: {
      quality: 'Clear direction', intent: 'Does the applicant’s intended development match the actual work of the brand team?',
      strength: 'Defines growth through owning a whole launch and accepting responsibility for the choices and results.',
      gap: 'Name an early deliverable on the path to leading a launch.',
      action: 'Name one piece of work you could own early and what it would teach you.',
      full: 'I want to follow one product from consumer research through launch and into store sales. At Ogilvy I handed findings to planners. In membership promotion I could see clicks and activations. What I want next is to connect those experiences and find out whether a message I recommended early still matters at the shelf.\n\nI’m happy to start by owning one part, for example taking a clear question into stores and turning shoppers’ words and choices into a recommendation. Once I can judge which message deserves investment and explain the result with channel colleagues, I want to take responsibility for a full launch.',
      compact: 'I’d like to follow one product all the way from research to sales. I’d start with a piece I can own, such as turning store observations into a message the team can test. Over time I want to own a launch and explain both where we invested and why shoppers did or didn’t buy.',
    },
  },
  {
    ratings: [5, 4, 4, 5, 5], skill: 'motivation', followUp: true, evidence: '跟渠道谈生意这块。',
    zh: {
      quality: '短板具体', intent: '面对完整的上新任务，最需要补上哪一种经验？',
      strength: '把终端顾客接待和渠道商务明确区分，并安排了能让同事校验的学习动作。',
      gap: '可以给第一次跟访定一个问题，让会后的算账更有针对性。',
      action: '准备一个想在渠道拜访时弄清的费用或条款问题。',
      full: '最缺的是跟渠道把生意算清楚的经验。我在蔚来做过内容、接待和试驾跟进，熟悉顾客会问什么。但便利店要不要进一款新品，还关系到供货价、促销费用以及实际能卖多少。我没有独立谈过这类进货条件，也没给一款饮料算过完整的利润账。\n\n我会先跟渠道同事参加一次真实的门店拜访，留意店方在哪个条件上犹豫、最后怎么定。回来用实际的供货价、费用和销量自己算一遍，再把结果和同事的账放在一起，找出我少算了哪个条件。下一次讨论上新，我才能在提传播想法的同时，说清渠道要怎样才有理由做。',
      compact: '我的短板在渠道经营。我做过终端顾客沟通，还没自己和便利店谈进货条件或算完整利润。第一步我会跟一次门店拜访，记下实际谈到的供货价和促销费用，回来放进实际销量重算，再向同事核对差异。',
    },
    en: {
      quality: 'Specific gap', intent: 'Which missing experience is most relevant to taking on a whole launch?',
      strength: 'Distinguishes customer-facing experience from retail negotiations and proposes a learning task a colleague can check.',
      gap: 'Choose a specific cost or trading term to investigate during the first visit.',
      action: 'Prepare one question about a promotion fee or supply term for a retail visit.',
      full: 'The gap is understanding the retailer’s economics. At NIO I worked on content, customer conversations and test-drive follow-up. I know how it feels to answer a shopper. A convenience store deciding whether to stock a new drink also cares about the supply price, promotion costs and likely sales. I haven’t negotiated those terms myself or built a full profit calculation for a drink.\n\nI’d join a channel colleague on a store visit and listen for the condition that matters to the buyer. Afterwards I’d run the numbers using the actual price, costs and sales, compare my calculation with the colleague’s and find what I missed. That would help me explain why a retailer would support the next launch.',
      compact: 'My gap is the commercial discussion with retailers. I’ve worked with end customers but haven’t negotiated convenience-store terms or costed a drink’s full margin. I’d join a store visit and run my own calculation from the agreed supply price, promotion costs and actual sales, then check the difference with my channel colleague.',
    },
  },
]
