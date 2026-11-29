import type { Language } from './model'
import type { SamplePreparation } from './sample-preparation'

type Pair = readonly [string, string]
type Card = { duty: number; question: Pair; focus: Pair; answer?: Pair; task?: Pair }

const topics: Record<string, Card[]> = {
  role: [
    { duty:1, question:['你怎么理解消费科技品牌的海外整合营销岗位？','What does overseas integrated marketing deliver for a consumer technology brand?'],
      focus:['说清新品从用户研究到上市的具体交付。','Connect audience research to a practical launch deliverable.'],
      answer:['我理解这个岗位要帮产品团队定下三个具体选择：先向哪个市场的哪群人推广，演示哪个使用场景，以及顾客想进一步了解时交给谁。上市前先把用户反馈整理成可验证的卖点，再和设计、达人试拍不同表达。上线以后，同一个承诺要在视频、展会介绍和报名页里讲得通。复盘时除了看内容有没有人看，还要听销售说，收到的咨询有没有问到购买或试用。','The team helps product colleagues choose an initial audience, a use case worth demonstrating and a way to follow up interested buyers. Research leads to a message we can test with designers and creators. The same promise needs to hold in a video, a booth conversation and on the registration page. After launch I would look for enquiries about trying or buying the product as well as engagement.'],
      task:['用一次硬件新品上市说明团队要做的三个选择。','Rehearse three decisions the team makes before a device launches.'] },
    { duty:3, question:['海外新品上市时，总部市场和当地销售分别需要你交付什么？','What does headquarters need from this role, and what does the local sales team need?'],
      focus:['解释两类同事依靠哪些信息做决定。','Explain which decisions each partner needs to make.'],
      answer:['总部要判断哪段演示和哪类受众值得继续投入，我会准备分人群的测试记录，说明用户被什么吸引、在哪里放弃。当地销售要知道联系谁、对方看过什么、还有什么顾虑，所以跟进表里应保留线索来源和具体问题。销售反馈反过来可以帮助总部判断，是该改内容、补使用说明，还是该换一群人测试。','Headquarters needs audience-level test results to choose which message deserves another round. Local sales needs a contact, the demo that person saw and the question they still have. Linking the sales reply back to the test helps headquarters decide whether to rewrite the demo, explain a usage constraint or try a different audience.'] },
  ],
  diagnose: [
    { duty:2, question:['同一场海外展会，报名翻了一倍，当地销售却说可跟进的人更少。你先查哪一批？','Registrations for an overseas show doubled, but sales reports fewer useful leads. Which people would you look at first?'],
      focus:['分清登记与有效联系，用同一批人追查流失。','Distinguish registration from a useful sales conversation within one cohort.'],
      answer:['我会先选已经过了销售跟进期限的那一批，把抽奖、达人链接和预约演示几个来源拆开。先核对登记有没有重复、联系方式是否可用，再和销售读几条真实回复，看用户是为奖品而来，还是确实想了解产品。如果预约演示的线索仍然好，我会先保留那个入口，另外测试抽奖页的产品说明。下一轮用每条可跟进线索的成本和实际回复率判断是否继续。','I would start with people whose follow-up window has closed, split by giveaway, creator link and demo booking. I would check duplicate sign-ups and invalid contacts, then read actual replies with sales. If demo bookings still yield useful conversations, I would keep that route and test the product explanation on the giveaway page. Cost per contactable lead and actual reply rate would guide the next round.'] },
    { duty:0, question:['同一条英文产品演示在一个市场完播很好，换个市场后观众都在第三秒离开。先改哪里？','The same English demo holds viewers in one market but loses them at three seconds in another. What would you change first?'],
      focus:['先排查受众和字幕，再小范围测试开场。','Check audience and comprehension before testing a different opening.'],
      answer:['我先对齐流量来源、版位和视频长度，找两边相似的新观众做比较。接着请当地同事看第一屏：这个庭院场景认得出来吗，字幕读得完吗，产品为什么出现？我会保留后半段，只换开头，例如先给使用前后的画面。看前三秒留存能不能改善，也看后面真正进入产品页的人有没有增加。','I would compare similar first-time viewers from the same placement and traffic source. I would ask a local colleague whether the scene is recognisable, the subtitle readable and the device’s purpose clear. I would test one replacement opening, such as showing the garden before and after, keeping the rest fixed. Alongside early retention I would check how many people reached the product page.'] },
  ],
  tradeoff: [
    { duty:1, question:['海外新品发布前只够再测一轮。达人演示点击便宜，园艺用户演示的预约更多，你把预算给谁？','You can fund one more prelaunch test. A creator demo gets cheaper clicks, while a gardening demo gets more bookings. Which do you fund?'],
      focus:['用目标、线索质量和成本解释预算取舍。','Tie spend to the goal, lead quality and cost.'],
      answer:['如果这轮要找首批试用者，我会先看两边实际出席演示、符合试用条件的人各有多少，再算每位合格用户花了多少钱。园艺组预约多而且到场稳定，我会把这一轮给它，同时保留原投放作比较。如果预约主要是重复登记或免费赠品流量，我就先改报名说明，再决定是否放大。','If we need early testers, I would compare the number who attend and meet the trial criteria, then divide each channel’s spend by those people. I would fund the gardening demo if its bookings hold up through attendance, keeping the original as a comparison. If the extra bookings are duplicates or giveaway hunters, I would fix the invitation before increasing spend.'] },
    { duty:0, question:['发布会前只够重剪一条视频，保留全功能介绍还是只演示一个场景？','You can recut one video before launch. Would you keep all the features or show one use case?'],
      focus:['围绕观看人群和下一步动作选择内容。','Choose the edit for the audience and its next action.'],
      answer:['给第一次看到产品的人，我会先用一个场景。比如庭院设备，前三秒让人看到过去要手动做的哪一步，再演示它怎么完成。完整规格可以留在产品页，给准备比较型号的人。我会检查这批观众是否看到关键动作、是否点进产品页，以及咨询有没有集中在视频本该解释的问题上。','For first-time viewers I would show one recognisable task, such as a gardening job they currently do by hand, then show the device doing it. Detailed specifications belong on the product page for people comparing models. I would check whether viewers reached the key demonstration, visited that page and still asked questions the video should have answered.'] },
  ],
  deliver: [
    { duty:3, question:['海外展会明天开场，销售改了试用资格，达人视频里的预约承诺已经拍好。你怎样处理？','A day before an overseas show, sales changes trial eligibility after the creator has filmed the invitation. What do you do?'],
      focus:['先修正购买者将看到的承诺，再同步承接人。','Resolve the customer promise and the sales handoff.'],
      answer:['我先请销售确认哪些人仍能预约、已有预约怎么处理。只要资格还不确定，预约链接就先停发。能按时修正时，我会把视频结尾、报名页和现场话术一起改，请当地同事走完一次预约，确认收到的邮件也一致。已经登记的人由销售逐个说明安排，避免一个人从不同渠道得到两种答复。','I would ask sales who is still eligible and what happens to existing bookings. I would hold the link until that is settled, update the film’s call to action, the form and the booth script, and have a local colleague complete one booking through to the email. Sales would contact existing registrants with their options.'] },
    { duty:3, question:['三天后要给海外经销商演示，产品参数还在改，哪些内容可以今天定稿？','A distributor demo is in three days and a specification is still changing. What can you sign off today?'],
      focus:['安排稳定素材与待确认内容的负责人和截止时间。','Separate approved assets from claims awaiting a named owner.'],
      answer:['我会先和产品确认已验证的使用场景、操作流程和可公开的画面，这些可以今天交给设计。还在变的参数单独列出，约定由哪位产品同事在什么时间确认。到了印刷截点还没验证，就用现场演示已经能做到的动作。当天给经销商的讲稿和展后邮件再核对一次，确保同一项参数有同一个版本。','I would clear the demonstrated use case, operating sequence and approved footage with product so design can finish those assets. A named product owner would give a decision deadline for the unsettled specification. If it misses print, the deck would show the verified action. I would check the distributor script and follow-up email against the same approved information.'] },
  ],
  goals: [
    { duty:1, question:['新人第一次参与海外新品上市时，团队最希望我独立交付哪一个决定的依据？','On my first overseas launch, which decision would you expect me to provide evidence for independently?'], focus:['了解第一个项目的职责与验收标准。','Learn how the first assignment will be judged.'] },
    { duty:2, question:['评估展会获客时，你们更早能看到的是预约演示、销售接受线索，还是后续订单？','When evaluating a show, which signal reaches your team first: booked demos, leads accepted by sales, or orders?'], focus:['了解团队能追踪到哪一段业务结果。','Learn which downstream outcomes the team can see.'] },
  ],
  challenge: [
    { duty:0, question:['你们把总部的硬件演示带到新市场时，哪一部分最常需要当地团队重做？','When a global device demo enters a new market, which part most often needs local rework?'], focus:['具体了解本地化难点。','Understand where localisation requires judgment.'] },
    { duty:2, question:['从海外展会报名到销售跟进，你们现在最想改善哪个环节？','Between an overseas event sign-up and sales follow-up, which step most needs attention today?'], focus:['了解渠道衔接中实际存在的问题。','Identify a real gap in the channel handoff.'] },
  ],
  team: [
    { duty:3, question:['当地销售和总部内容团队对卖点有分歧时，你们通常用什么材料一起做决定？','When local sales and the central content team favour different messages, what evidence helps them decide together?'], focus:['了解决策方式和新人可以贡献的工作。','Understand how decisions are made and where a trainee can contribute.'] },
    { duty:3, question:['新人跟完一场海外展会后，通常会怎样参与销售复盘和下一轮内容调整？','After their first overseas event, how does a trainee work with sales on the follow-up and the next content test?'], focus:['了解任务交付之后的学习与协作。','Find out how the trainee learns from follow-through.'] },
  ],
}

export function integratedRoleQuestions(section:string, recipe:string, language:Language):SamplePreparation[] {
  const index = language === 'en' ? 1 : 0
  return (topics[recipe] ?? []).map(card => ({
    question:card.question[index], script:(card.answer ?? card.question)[index], focus:card.focus[index], jdIndex:card.duty,
    ...(section !== 'questions' && {task:(card.task ?? card.focus)[index]}),
  }))
}
