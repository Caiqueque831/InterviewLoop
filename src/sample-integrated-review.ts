import transcript from '../public/demo-materials/interview-integrated.txt?raw'
import englishTranscript from '../public/demo-materials/interview-integrated-en.txt?raw'
import type { marketingReview } from './sample-marketing-review'

export const integratedTranscript = transcript.trim()
export const integratedEnglishTranscript = englishTranscript.trim()

export const integratedReview: typeof marketingReview = [
  {
    ratings: [5, 4, 4, 5, 4], skill: 'motivation', sourceStory: 2,
    evidence: '有时候我们还在介绍机器，人家已经划走了。',
    zh: {
      quality: '动机有来由', intent: '为什么一个能做内容的人想加入海外品牌组？她能马上接手什么？',
      strength: '用观众中途划走的经历说明自己为什么开始关心受众选择，最后说清了能接的工作和想学的事。',
      gap: '中段经历转换得快，可以用一句话说出两段实习共同改变了哪个工作习惯。',
      action: '用一分钟练一遍，从“谁需要看”讲到“看完会做什么”，最后点出能交付的一份材料。',
      full: '我想进海外品牌组，因为我写英文演示脚本时，最喜欢的就是琢磨当地人会在哪个瞬间认出自己的生活。我们做庭院设备时，剪辑同事和我看到有些观众还没等到使用场景就划走了。我那时特别想直接问问他们，平时在自己的院子里，这件活儿到底是怎么做的。\n\n后来参与新品测试，我喜欢上了先听用户怎么讲、再动笔的过程。这个岗位吸引我的地方是，我可以在同一次上市里接触当地用户、写英文简报，还能跟销售聊聊买手怎么看这件产品。我能先接下脚本和内容测试，慢慢学会站在当地顾客和买手两边看一次上市。',
      compact: '我想进海外品牌组，因为我喜欢听当地人讲自己的生活，再把那些细节写进英文内容。在庭院项目写脚本时，剪辑同事和我看到有些观众在演示前就走了，我很想知道他们本来希望看到哪件家务。海外新品工作给我机会先了解这些人，再写简报。我能从自己熟悉的英文内容做起，也想跟销售学一学买手挑产品时会追问什么。',
    },
    en: {
      quality: 'Grounded motivation', intent: 'Why move into international brand work, and what could she contribute first?',
      strength: 'A viewer leaving before the demo explains her interest in audience choice. She names both an immediate contribution and a learning goal.',
      gap: 'One sentence could make the change in her working habits across the two placements clearer.',
      action: 'Rehearse a minute connecting who needs the video, what they might do after watching and the first brief you could deliver.',
      full: 'I want to work on an overseas brand because my favourite part of writing an English demo script is finding a moment a local viewer recognises from their own life. An editor and I saw people leave our garden-equipment videos before they even saw the tool in use. I wanted to ask them directly how they did that job in their own garden.\n\nLater, in launch testing, I found I really enjoyed listening to people before I started writing. This role would let me meet users, write the English brief and hear what retail buyers make of the product, all on the same launch. I could start with scripts and creative tests while learning from sales colleagues what buyers want to know.',
      compact: 'I want to join an overseas brand team because I enjoy hearing how people live and using those details in English content. On our garden equipment scripts, an editor and I saw viewers leave before the demo. I wanted to know what job they had hoped to see. On an international launch I could get to know those people before writing the brief. I could contribute English content first, then learn from sales colleagues what a buyer asks before stocking a product.',
    },
  },
  {
    ratings: [5, 4, 4, 5, 4], skill: 'experience', sourceStory: 2, followUp: true,
    evidence: '先让人看见它正在解决哪件事，再带出功能。',
    zh: {
      quality: '改动讲得清', intent: '能否还原一次具体修改，说清先后顺序为什么值得改？',
      strength: '把前后开场讲成了两个能想象的画面，交代了脚本与剪辑的分工。',
      gap: '对改后表现只给了观察方法，还缺改稿前实际看见的流失信号。',
      action: '把旧顺序和新顺序各说一遍，再指出应该回看的那个演示节点。',
      full: '我改的是一条庭院设备功能演示片的开头。旧版先拍机器、介绍功能，最后才让观众看到在庭院里怎么用。跟剪辑同事回看流失位置时，我觉得这里有个顺序问题：观众还没认出跟自己有什么关系，就已经听了一段产品介绍。\n\n我在中英文脚本里把使用动作往前提。比如第一眼先给操作的手和现场，让人看懂正在做哪件事，再切机器，旁白到这时才解释它怎样帮忙。交给剪辑的是这版脚本和镜头顺序，同事据此剪成片。\n\n复盘时我想看的是新开头有没有把更多人带到第一次实际操作。光把人留过前三秒，如果大家仍在演示前离开，这次改稿就还没解决原来的问题。',
      compact: '原先片子按产品说明的顺序走，先认识机器，再看它能做哪件事。看过观众离开的位置，我在脚本上把这两步调了个头：开场先看到有人在庭院里操作，等观众知道他在做什么，再让机器出场，旁白跟着解释功能。我负责中英文脚本和镜头顺序，成片由剪辑同事完成。判断这次调整，我会比较两版到底有多少人看到了关键操作。',
    },
    en: {
      quality: 'Visible edit', intent: 'Can she reconstruct one creative change and why the sequence mattered?',
      strength: 'The old and new sequences are easy to picture. The split between scriptwriter and editor is clear.',
      gap: 'The proposed comparison is useful. A specific observation from the original drop-off curve would strengthen it.',
      action: 'Describe each opening once and name the demo point you would inspect afterward.',
      full: 'I changed the opening of a garden-device demonstration. The original showed the machine, explained a feature and only then showed it being used. Looking at where viewers left with the editor, I realised we were asking people to listen to an introduction before they knew why it mattered.\n\nIn the bilingual script I moved the task forward. For example, I’d open on the hands and the job in the garden, cut to the device once the task was clear, and bring in the voice-over when it could explain what the device did. I handed over the script and shot order; the editor produced the cut.\n\nI’d judge the change by whether more people reached the first actual operation. Holding someone for three seconds does little if they still leave before seeing the function.',
      compact: 'The first cut followed the product manual: meet the machine, then see the task. After looking at where viewers left, I reversed that order in the bilingual script. Viewers would first see the work happening in the garden, then the device and an explanation of how it helped. I set the shots and voice-over; the editor made the film. The comparison I’d want is how many people in each version actually reached the operation.',
    },
  },
  {
    ratings: [5, 4, 4, 5, 5], skill: 'data',
    followUp: true,
    evidence: '比较有多少观众留到了那里。',
    zh: {
      quality: '指标贴合改动',
      intent: '候选人怎样判断自己改的镜头顺序有没有帮观众看到产品？',
      strength: '用同一个功能演示节点比较两版留存，区分了团队运营结果和单次改稿。',
      gap: '可以再交代比较时要尽可能固定流量来源和观众构成。',
      action: '用一句话说明两个版本的比较对象和目标事件。',
      full: '我会先回答一个跟这次改动直接相关的问题：看新版的人，有没有更大比例看到机器真正开始工作？我改的是讲解顺序，单看播放量不能回答这个问题。\n\n我会在两版里标出同一个动作，例如第一次实际操作。它在两条片子里可能出现在不同秒数，所以要对的是内容节点。再选相近渠道、相似受众和相同时长的观察窗口，各自用到达这个动作的人数除以开始观看的人数。前三秒留存也会看；如果它涨了，但到演示的人没多，说明开头吸引了人，过渡还需要重剪。\n\n简历里的流失率下降 22%、累计约 250 万自然播放，是团队在整个运营期的表现。那组数能交代项目规模。要报这一次改开头带来的变化，我还要看两版对应的留存曲线。',
      compact: '我不会用总播放直接评这次剪辑。旧版先讲机器、新版先讲使用，所以我会在两条片子里找到“第一次看到功能实际运行”的位置，用各自开始观看的人作分母，看有多少人到了那里。尽量选同来源、相近受众比较。如果前三秒多留住了人，到实际演示的比例却没变，我会和剪辑再看从开头过渡到操作的那几镜。运营期整体流失率下降 22%，累计约 250 万自然播放；要说其中多少由这个开头带来，还需要这两版单独的留存。',
    },
    en: {
      quality: 'Relevant measure',
      intent: 'How does she know that a change in shot order helped viewers see the product at work?',
      strength: 'Compares the same demo point across two versions and separates team figures from the effect of one edit.',
      gap: 'Hold the traffic source and viewer mix as similar as possible.',
      action: 'Describe the comparison audience and the target event in one sentence.',
      full: 'The question tied to my change is whether a larger share of viewers reached the actual operation in the new cut. I changed the sequence, so a total view count cannot answer it.\n\nI’d mark the same action in both cuts, even if it falls at a different second. For comparable viewers from similar sources over the same observation window, I’d divide the number reaching that action by the number who started each video. I’d also inspect three-second retention. If the opening holds more people but the demonstration reaches no more of them, I’d revisit the transition.\n\nAcross the team’s work, drop-off fell 22% and organic views reached about 2.5 million. Those figures describe the scale and period. I’d need the two retention curves to report what this particular edit achieved.',
      compact: 'I’d compare the same event in both cuts: the first time the device actually works. I’d use video starters as the denominator, choose similar viewers from comparable sources and check both early retention and arrival at the demo. If early retention improved and demo reach stayed flat, I would review the shots between the opening and the first operation with the editor. The 22% overall decrease in drop-off and roughly 2.5 million organic views were team-period results. The two cuts need their own comparison.',
    },
  },
  {
    ratings: [5, 5, 4, 5, 4], skill: 'business',
    evidence: '我会先听几位目标用户讲最近一次怎么处理这件事',
    zh: {
      quality: '人群选择有据',
      intent: '挑选出海首批目标用户时依据什么，还需要验证什么？',
      strength: '把自己的三组素材经验接到了新市场中真实的使用习惯和现有办法。',
      gap: '可以说明哪些反馈会让自己放弃原先选的人群。',
      action: '先定一个能支持首选人群、也能推翻它的观察。',
      full: '我会先找需求已经存在的人。与其先按年龄去圈一大群人，我更想知道：他上一次做这件家务时是怎么解决的，哪一步最费力？\n\n之前做家居硬件上市验证，我们整理过园艺、环保和饮食习惯等不同诉求。我参与梳理反馈，跟设计一起做了三组素材。这个经验让我知道，同一个设备可以讲很多好处，但第一版最好只检验一个判断，否则有人点进来，也很难解释他为什么感兴趣。\n\n换到新市场，我会先听当地用户讲最近一次真实使用，再选现有办法最不方便、又能用一段演示讲清价值的那群人试。除了点击，还会看他们是否问使用条件、是否愿意登记。如果只觉得视频新鲜，却说不出自己会在什么时候用，我会重新考虑人群或卖点，再决定要不要扩大。',
      compact: '我会用两个条件选首批用户：日常确实有这个任务，而且产品改善的那一步能演示给他看。过去做上市测试，我整理过园艺、环保和饮食需求，和设计同事做过三组卖点素材。新市场里我会先问当地消费者上次是怎样完成这项家务的，拿最具体的一种困难做首轮测试。点击说明演示让人好奇，主动问使用条件或留下联系方式更接近真实使用意愿；我会结合两者再决定下一批投给谁。',
    },
    en: {
      quality: 'Grounded audience choice',
      intent: 'What supports her initial audience choice in a new country, and how will she test it?',
      strength: 'Connects a previous three-creative test with local users’ routines and workarounds.',
      gap: 'Say what evidence would make her change her first audience choice.',
      action: 'Choose an observation that could support or challenge the audience hypothesis.',
      full: 'I’d start with people who already have the problem. Before selecting an age group, I’d ask how they last did this household task and which step took effort.\n\nIn prelaunch work we organised needs around gardening, environmental interests and cooking habits. I helped analyse the feedback and worked with a designer on three sets of creative. One device could support several benefits, but testing one clear proposition at a time made it easier to understand what a click meant.\n\nIn a new country I’d listen to recent local examples, choose a group with an inconvenient workaround and test a demonstration of that particular improvement. I’d look beyond clicks for questions about use or willingness to register. If viewers liked the video but could not name an occasion when they would use the product, I’d revisit the audience or message before scaling.',
      compact: 'I’d choose an audience already doing the task and an improvement the product can visibly demonstrate. In earlier launch testing I helped organise gardening, environmental and cooking needs and produced three creative approaches with a designer. In a new market I’d hear how local users last did the job, select one specific difficulty and test that proposition. Clicks show curiosity; product-use questions and registrations give me a stronger basis for choosing whom to reach next.',
    },
  },
  {
    ratings: [5, 5, 4, 5, 5], skill: 'communication',
    evidence: 'Show us the job you usually do by hand. Then try the device on the same job.',
    zh: {
      quality: '简报可执行',
      intent: '能否写出海外创作者可以执行、仍允许个人表达的体验简报？',
      strength: '用英文给出可拍的任务和对照，清楚说明产品主张需先核实。',
      gap: '可以加一项看成片时用来验收的观众反应。',
      action: '准备一句开拍指令、一个必须展示的动作和一条事实校验要求。',
      full: '我写体验简报，会先把拍给谁看、看完应该明白哪一个使用差别说清。比如庭院设备，我会给达人一句能照着拍的英文指令：“Show us the job you usually do by hand. Then try the device on the same job.” 观众先看到他平时怎样做，再看到这次设备具体替他做了哪一步。\n\n拍哪块庭院、怎么形容感受，让达人自己选，这样才像他的真实体验。我会先跟产品同事核实功能，把不能承诺的效果写清楚。看初剪时我会回到这两个镜头：前后拍的是同一件事吗？静音看一遍也能明白差别吗？这比在简报里给他写满形容词有用。',
      compact: '我希望达人看完简报就知道第一镜怎么拍。以庭院设备为例，我会请他先做一次平时手工完成的任务，再用设备做同一件事。达人按自己的实际体验描述变化，品牌这边提供已经核实的功能和使用条件。初稿回来，我主要检查前后场景可不可比、画面有没有把差别交代清楚。',
    },
    en: {
      quality: 'Usable creator brief',
      intent: 'Can she give a creator executable direction while leaving room for their own voice?',
      strength: 'The English example sets up a filmable comparison and separates it from verification of product claims.',
      gap: 'Choose a viewer reaction that would help assess the finished piece.',
      action: 'Prepare one filming instruction, one required action and one fact check.',
      full: 'I’d name the audience and one difference the viewer should understand. For a garden device I might write, “Show us the job you usually do by hand. Then try the device on the same job.” That gives the creator a first shot and lets viewers see the specific step the equipment changes.\n\nThe creator chooses their setting and describes their own experience. I’d clear supported claims with the product team first. On the rough cut I’d ask whether the two shots really show the same job, and whether the change is clear with the sound off. That gives both sides something concrete to review.',
      compact: 'I’d give the creator a filmable task, leave the location and reaction to them, and supply the verified capabilities and conditions. For garden equipment, do the same job by hand and with the device. On review I’d check that the comparison is fair and the viewer can see what changed.',
    },
  },
  {
    ratings: [5, 4, 4, 5, 5], skill: 'motivation',
    evidence: '店里的买手，还得考虑店员能不能很快给顾客讲明白。',
    zh: {
      quality: '理解两类受众', intent: '是否真正读懂品牌业务，以及从内容端进入团队能承担什么？',
      strength: '从家居与庭院产品、上市验证和展会职责出发，具体解释了终端使用者与零售买手各自关心什么。',
      gap: '把两类受众落到同一项功能上举一个例子，会更直观。',
      action: '任选一个已知产品场景，分别写出顾客和买手各会问的一句话。',
      full: '我了解到你们做家居和庭院智能产品，海外组既要验证新品卖点，也要做展会和销售跟进。我理解这意味着同一项功能要给两类人讲明白。比如一台能替人完成某步庭院工作的设备，家庭用户会问：“我家里那种情况用得上吗？”买手更可能问：“店员能不能用很短的一段演示，把这个差别讲给顾客？”\n\n这也解释了我为什么适合从内容端切入。我写过中英文功能演示，能把用户的原话整理成一个可拍的场景。我想跟销售去听买手回访，把他们觉得最难解释的那一步带回下一版简报。',
      compact: '我对岗位的理解，是让当地使用者看懂产品，也让销售和买手有东西可讲。做过中英文演示脚本后，我知道观众往往要先认出自己的使用场景才会继续看。我能先从这类场景和简报做起。至于经销商评估一款产品时最缺什么材料，我希望通过展后的回访去了解。',
    },
    en: {
      quality: 'Understands both audiences', intent: 'Has she understood the business, and where would her content experience help?',
      strength: 'She connects the smart home and garden range, launch tests and trade shows to different questions from households and retail buyers.',
      gap: 'Using one feature to illustrate both perspectives would make the distinction more tangible.',
      action: 'Choose a familiar use case and write one question each from a household and a retail buyer.',
      full: 'You work on smart home and garden products, and the overseas team tests launch messages as well as supporting shows and sales follow-up. I see two audiences for the same feature. A household looking at a garden device may ask whether it works for the task they have at home. A buyer may ask whether store staff could show a customer the difference in a short demonstration.\n\nI can contribute on the content side. I have written bilingual demos and can turn a user’s words into a scene that can actually be filmed. I’d like to hear buyers on follow-up calls and bring their hardest question into the next brief.',
      compact: 'My understanding is that households need to recognise a job they do and retail buyers need an explanation their staff can use. Bilingual demo scripts are where I could contribute first. Following up after a show would help me learn what distributors still need before they will consider stocking the product.',
    },
  },
  {
    ratings: [5, 4, 5, 5, 4], skill: 'data', sourceStory: 1,
    evidence: '我先看活动带来多少可跟进的线索。',
    zh: {
      quality: '能判断指标远近', intent: '给销售汇报时，知道哪项活动结果还不足以说明生意效果吗？',
      strength: '把曝光、报名和六十五条销售线索放到了相应环节，也说明了门票的吸引力。',
      gap: '注册页的优化细节可以少讲一点，把时间让给展后想拿到的验证信息。',
      action: '用二十秒解释为什么销售要在六十五条线索之后再看一次演示预约。',
      full: '我会分三步看展会获客。先看有没有触达，项目累计约 13.9 万次曝光，但门票抽奖也能吸引人，这个数只能说明传播规模。再看人愿不愿意进一步了解：我参与社媒和邮件预热、渠道链接跟踪，也协助测过报名按钮和页面结构。注册转化率相对提升 109%，对应的是从访问到登记这一步。\n\n最接近生意的是团队最后拿到的 65 条销售线索。要决定下次还投不投，我会跟销售对这些线索的来源和后续回复，看看哪些带来了产品演示或合作讨论。页面登记变顺了和最终促成销售，是需要分别回答的两个问题。',
      compact: '我会先向销售汇报 65 条线索，再解释它们来自怎样的活动。13.9 万次曝光包含对门票感兴趣的人，我负责参与预热和链接跟踪，也协助测试报名页，注册转化率相对提升 109%。这说明登记环节改善了。判断线索值不值得继续买，还要看展后能联系到谁、谁真的愿意约演示。',
    },
    en: {
      quality: 'Reads the funnel', intent: 'Does she know which result falls short of showing commercial value?',
      strength: 'She places impressions, registration and the 65 sales leads at the appropriate stages and recognizes the draw’s appeal.',
      gap: 'Less detail on page optimization would leave more time for the post-show check.',
      action: 'Explain in twenty seconds why sales should check demo bookings after the 65 leads.',
      full: 'I’d review the show in three steps. We reached about 139,000 impressions, but a ticket draw also draws attention, so that tells me the scale of reach. I helped with social and email promotion, channel-tagged links and tests of the sign-up button and layout. Registration conversion rose 109% relative to its earlier level, which says something about the visit-to-registration step.\n\nThe closest result to sales was the team’s 65 leads. Before recommending another investment, I’d match their sources to sales replies, demo requests and partnership discussions. A smoother registration page and a sales opportunity answer different questions.',
      compact: 'I’d lead with the 65 sales leads. The 139,000 impressions included interest in tickets. I helped with promotion, tracking and page tests, and registration conversion rose 109% in relative terms. To judge commercial value I’d look at which leads sales reached and which actually wanted a demonstration.',
    },
  },
  {
    ratings: [5, 4, 5, 5, 4], skill: 'business',
    followUp: true,
    evidence: '对方留下的是不是一个能接着谈的需求。',
    zh: {
      quality: '线索分级清楚',
      intent: '面对展会线索，如何判断哪些值得销售优先投入时间？',
      strength: '用渠道合作和预约演示说明高意向是什么，也考虑了同一公司的多个联系人。',
      gap: '可以约定展后一段时间检查有多少重点线索真正转成有效沟通。',
      action: '为展后优先跟进的线索设一个能收到销售反馈的检查点。',
      full: '我会让销售先联系已经说清楚需求、也知道该找谁的线索。比如对方问了零售合作条件，或希望约设备演示，我会把机构、用途、对方问的原话和建议下一步一起交过去。同一家公司几个人分别登记，我会放在一起，避免重复联系。\n\n只参加了抽奖、还没说具体需求的人，我会先发封邮件，看看他想了解的是产品还是活动。展后一段时间再跟销售对一次，看看优先跟进的人有没有回复、约成演示。下次能不能继续用这套排序，要看实际联系的结果。',
      compact: '销售时间有限，我优先交他拿到就能开始谈的线索，例如明确问合作条件或想预约演示的人，连公司、需求原话和下一步一起交清。其余只登记抽奖的先用邮件确认兴趣。再看销售实际联系和约见的结果，修正下一场活动的优先级。',
    },
    en: {
      quality: 'Clear lead priorities',
      intent: 'Which event leads warrant sales time first?',
      strength: 'Uses retail terms and demo requests as intent signals and considers contacts at the same organisation.',
      gap: 'Set a follow-up point to check how often prioritised leads become real conversations.',
      action: 'Agree one sales feedback milestone for priority leads.',
      full: 'I’d prioritise leads with a clear requirement and a contact sales can reach. If someone asked about retail terms or requested a demo, I’d hand over their organisation, intended use, exact question and a next step. I’d group contacts at the same company so sales did not approach them independently.\n\nI’d first email prize-draw entrants who gave no specific need to find out what interested them. After a follow-up period I’d check which priority leads actually replied or booked a demo and use that to revise the criteria.',
      compact: 'Give sales leads they can act on immediately, such as a retail-terms enquiry or a demo request. Include the organisation, the person’s words and the next step. Clarify interest from draw entrants by email, then check actual replies and meetings to improve the next prioritisation.',
    },
  },
  {
    ratings: [5, 4, 4, 5, 4], skill: 'business',
    evidence: '我会先做小范围的达人合作。',
    zh: {
      quality: '资源优先级明确',
      intent: '上市早期，达人试用和付费触达各能解决什么问题？',
      strength: '根据是否已有当地有效素材选择先投入的渠道，说清了何时开始放大。',
      gap: '可补充决定追加前还要检查的试用或登记成本。',
      action: '为首轮达人合作写下一项内容目标和一项商业检查。',
      full: '我先判断团队眼下缺的是一条当地人看得懂的演示，还是已经有有效素材，只差让更多人看见。硬件刚进入一个市场，如果连当地人怎么描述这件家务都没弄清，我更愿意先找少量平时就在拍这类任务的达人试用。让他们按自己的习惯操作，我既能拿到真实演示，也能听到评论里在担心什么。\n\n要不要从达人试用转向付费广告，我会看观众能否说出产品解决了哪一步，有没有到产品页或留下具体问题，也比较获得这些有效访问或登记的成本。有可用素材、又能接住后续兴趣，再放大触达。',
      compact: '如果缺的是当地用户能信的演示，我会先试少量匹配的达人，听真实使用问题，再选合适的片子做付费分发。反过来，如果已经有验证过的本地素材，我会更早投广告。决定加不加钱，看的是带来多少相关访问、登记或询问，以及为这些结果花了多少。',
    },
    en: {
      quality: 'Clear spending priority',
      intent: 'What business need does each channel address in the early launch?',
      strength: 'Bases the channel decision on local creative readiness and identifies when distribution can scale.',
      gap: 'Add a trial or registration cost to inspect before increasing spend.',
      action: 'Set one content goal and one commercial check for a creator pilot.',
      full: 'I’d ask what is missing: a demonstration local users understand, or reach for creative already shown to work. In a new hardware market I’d start with a few creators who already do the task. Watching them use the device naturally and reading their viewers’ questions would show us which explanation is credible.\n\nBefore scaling through paid media, I’d check whether viewers understand the job, reach the product page or leave specific questions, and look at the cost of meaningful visits or registrations. If good local creative already exists, I’d move to distribution earlier.',
      compact: 'Start with a few relevant creators if the immediate need is a credible local demonstration. If tested local creative is already available, use paid reach sooner. I’d decide on further spend using relevant visits, registrations and enquiries and what each cost.',
    },
  },
  {
    ratings: [5, 5, 4, 5, 4], skill: 'data',
    evidence: '我先看观众有没有看到产品真正工作的那一段。',
    zh: {
      quality: '诊断贴近业务',
      intent: '播放量增长没有变成询盘，怎么找到真正的问题？',
      strength: '先查关键演示有没有被看见，再检查到站和询问入口，顺序清晰。',
      gap: '可以把主要来源按目标受众拆开，避免低意向流量遮住内容问题。',
      action: '用一种流量来源跟一次从观看到询价的完整路径。',
      full: '我会跟着同一批观众从播放往下查。先分开主要国家和来源，看他们到底有没有看到产品真正工作的那一段。开头有人看、演示前大批离开，我会先找剪辑看承诺和后面画面接不接得上。\n\n如果人看到了演示，我再看有多少去产品页，页面里能不能找到试用或询价入口，实际提交后销售有没有收到。我会从主要渠道自己走一遍这条路。这样能把受众不匹配、视频没讲明白和询问路径不好用这几种原因分开，先改人掉得最多的那一步。',
      compact: '我会先看主流量来源里有多少人看到功能演示，再追这些人到产品页和询价入口。演示前掉人，找内容和剪辑核对开头；有人点过去却留不下询盘，就自己从移动端走一遍提交，和销售对一下接收记录。播放好只能说明有人进来，不能告诉我问题出在哪。',
    },
    en: {
      quality: 'Commercial diagnosis',
      intent: 'How would she locate the gap between video views and actual product enquiries?',
      strength: 'Starts with whether the demo was seen and follows the path into the product page and enquiry entry point.',
      gap: 'Separate the main sources by target audience to distinguish weak intent from a weak message.',
      action: 'Trace one traffic source from the video to a completed enquiry.',
      full: 'I’d follow the same viewers beyond the view. First I’d separate main markets and sources and see who actually reached the product in operation. If viewers leave before the demo, I’d review the transition from the opening promise with the editor.\n\nAmong people who reached the demo I’d check visits to the product page, whether the enquiry entry point can be found and whether sales receives a submitted form. I’d walk the path from the main source myself. That distinguishes poor audience fit, an unclear video and a broken contact path and tells us what to fix first.',
      compact: 'Check whether viewers from the main source reach the demo, then trace product-page visits and enquiries. A loss before the demo calls for an edit. Visits without enquiries call for trying the form and checking what sales receives. Views alone cannot locate the problem.',
    },
  },
  {
    ratings: [5, 4, 5, 4, 4], skill: 'communication', sourceStory: 3,
    evidence: '把用户需求和参与意愿整理成图表，供团队跟商户交流。',
    zh: {
      quality: '有面向不同听众的交付', intent: '有没有实际制作消费者内容和合作方材料的经验，能否讲清两者各帮谁做决定？',
      strength: '清楚区分自己制作的短片和调研图表，给了可核对的结果，并准确说到合作意向。',
      gap: '商户拿到图表后具体想回答什么问题，还可以讲得更明确。',
      action: '分别用一句话回答“观众看短片后做什么”和“商户看图表后决定什么”。',
      full: '我在公益设计工作室做过同一个项目的两种材料。对可能来参加活动的人，我亲手写、拍、剪了一支短片，让他尽快看懂到现场能做什么、值不值得来。短片上线后超过 3 万次播放，这能说明传播范围。\n\n商户考虑合作时，想弄清的是会来什么人、他们对哪些活动感兴趣。我设计并回收了 100 多份问卷，把需求和参与意愿整理成图表，给团队跟商户谈合作时用。最后有 20 多家商户表示合作意向，签约数我没有掌握。两种材料讲的是同一个活动，但前者帮助观众决定要不要参加，后者帮助商户判断有没有合作价值。',
      compact: '面向公众，我交付的是自己写、拍、剪的宣传短片，超过 3 万次播放；面向商户，我把 100 多份问卷里的用户需求和参与意愿整理成图表，支持团队谈合作。观众想知道现场值不值得来，商户想判断来的人与自己的业务是否匹配。20 多家商户表达了意向，这和最终签约是两步。',
    },
    en: {
      quality: 'Evidence for two audiences', intent: 'Has she made real consumer and partner materials, and what decision did each support?',
      strength: 'Her film and survey charts are clear deliverables. She accurately describes merchant interest and her own work.',
      gap: 'She could name the specific question a merchant would bring to the chart.',
      action: 'State the action a viewer might take and the decision a merchant might make, one sentence each.',
      full: 'At a community design studio I produced two different things for the same project. For people considering the event, I wrote, filmed and edited a short that helped them decide what they could do there and whether they wanted to come. It passed 30,000 views, a measure of reach.\n\nMerchants deciding whether to partner needed to know who might attend and what interested those people. I designed a survey, collected over 100 responses and charted demand and willingness to participate for the team’s conversations. More than 20 merchants expressed interest. I do not have a signed-partner count. One piece supported an attendance decision, the other a business decision.',
      compact: 'For the public I wrote, shot and edited a short that passed 30,000 views. For merchants I charted demand and participation intent from over 100 survey responses so the team could discuss audience fit. More than 20 merchants expressed interest, which is a different result from signed partnerships.',
    },
  },
]

export const integratedDemoReview = integratedTranscript.split(/\n(?=面试官：)/).slice(1).map((turn, index) => {
  const [question, answer] = turn.trim().replace(/^面试官：/, '').split('\n候选人：')
  const note = integratedReview[index]?.zh
  return { question, answer, recordOnly: !note, quality: note?.quality ?? '',
    assessment: note ? note.strength + note.gap : '', reference: note?.full ?? '', action: note?.action ?? '' }
})

export const integratedEnglishTurns = Array.from(
  integratedEnglishTranscript.matchAll(/^Interviewer: (.+)\nCandidate: (.+)$/gmu),
  ([, question, answer]) => ({ question, answer }),
)

export const integratedReviewSummary = [
  { title:'回答优点 / Strengths', text:'许澄能把视频改稿讲到具体镜头，也能写出海外达人可以执行的英文要求。做展会复盘时，她把曝光、登记和可交给销售的具体需求区分开来。', englishText:'Xu Cheng described a concrete edit and gave a creator a usable English brief. Her trade-show review distinguished reach and registration from a specific lead that sales can act on.' },
  { title:'主要失分点 / Missed opportunities', text:'短视频改稿的贡献还需要同类受众的留存比较。预算题说明了为什么先做本地演示，还可以给出从达人试用转向付费分发的成本条件。', englishText:'The contribution of one edit still needs a retention comparison with similar viewers. The launch budget answer could add a cost condition for moving from creator trials to paid distribution.' },
  { title:'面试官信号 / Interviewer signals', text:'经理问了谁真正需要这款硬件、创作者要拍什么才能讲明白，也追问了登记和浏览怎样变成销售机会。回答需要体现候选人如何用消费者和销售反馈决定下一步。', englishText:'The manager wants to know who needs the device, what a creator should show and whether a view or registration becomes a sales opportunity. The applicant needs to connect consumer and sales feedback to a next step.' },
]
