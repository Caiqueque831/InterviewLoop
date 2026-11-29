import type { Language } from './model'
import type { SamplePreparation } from './sample-preparation'

export function alternateIntroduction(integrated: boolean, language: Language): SamplePreparation {
  const english = language === 'en'
  if (integrated) return {
    question: english ? 'In two minutes, introduce yourself through an assignment you would like to own on an overseas launch.' : '用两分钟介绍一下自己。海外新品上市，你最想接哪部分工作？',
    focus: english ? 'Connect message testing and the sales handoff to the assignment you want to own.' : '用卖点测试和线索跟进讲清自己想负责的工作。',
    jdIndex: 1, introSources: [0, 1],
    script: english ? [
      'Hello, I’m Xu Cheng. I studied communications. On an overseas launch I’d like to own the product demo brief, starting with the person watching it. I enjoy writing, but the part I like most is finding out which question the demo actually needs to answer.',
      'On a home-device launch I helped sort feedback from potential users. Gardening, environmental concerns and eating habits gave people different reasons to consider the same product. I worked with design on three sets of visuals. If the garden scene drew clicks, my next question was whether those people went on to ask about using the device. That distinction helped me make an audience and message recommendation the team could test.',
      'My trade-show experience taught me to follow that question past the video. I helped organise social posts and email, then used tagged links to follow visitors to email registration. That gave us a place to test changes to the button and page structure. The campaign produced 65 leads for sales. My own contribution was tracing how people got to the form and helping test what we asked them to do there.',
      'I could start by writing one market’s brief with a designer and agreeing with the local sales team on what counts as a useful enquiry. The questions people ask after the demo would give me material for the next version.'
    ].join('\n\n') : [
      '面试官您好，我叫许澄，本科学的是新闻传播。在海外新品上市里，我最想接的工作是写产品演示简报。我喜欢写内容，但更吸引我的是动笔之前的那个问题：当地顾客看完这段演示，应该能判断什么？',
      '在一个家用设备的上市项目里，我帮团队整理潜在用户的反馈。同一个产品，有人在意它放在花园里怎么用，有人关心环保，还有人从日常饮食考虑。我们据此和设计一起做了三组素材。判断一组画面值不值得继续投，我会从点击往后看：被吸引来的人还想不想了解使用条件？这比单说哪一组画面更好看，更能帮助团队选首轮推广的人群和卖点。',
      '后来参与海外展会，我跟到了内容发出去之后的环节。我参与安排社媒和邮件内容，用带渠道标记的链接追踪访问到邮箱登记的流失，再和同事测试按钮文案和页面结构。展会团队最终交给销售六十五条线索。我在其中负责的是找出人在哪一步停了，和同事一起验证这个地方能怎么改。',
      '如果加入团队，我能先把一个市场的用户问题写成设计可以执行的简报，上线前和当地销售约定什么样的咨询值得跟进。下一轮改稿，就有顾客真正问过的问题可用。'
    ].join('\n\n'),
  }
  return {
    question: english ? 'In two minutes, introduce yourself through the marketing work you could take on first.' : '请用两分钟介绍一下自己。如果入职，你能先接手哪项营销工作？',
    focus: english ? 'Explain how consumer research informs an offer and how you assess the response.' : '从消费者调研讲到会员权益，说明第一项能接手的工作。',
    jdIndex: 0, introSources: [0, 1],
    script: english ? [
      'Hello, I’m Lin He, and I’m applying for the marketing and operations trainee role. The first assignment I would feel comfortable taking on is preparing a membership offer. I’ve worked both on finding out what a customer cares about and on deciding how to explain an offer at the point where someone can act on it.',
      'At Ogilvy I helped with research for a drinks project. I compared competing flavours and ingredients and helped with blind tastings, questionnaires and interviews. The useful part for the planners was being able to put what people said next to what they actually preferred when tasting the drinks. That gave us a concrete reason to discuss one benefit over another.',
      'At Tencent Music the same question came up in a different form. A listener already interested in membership needed a clear explanation of a benefit, while someone still deciding might find a lower-priced bundle easier to try. I worked on creative versions and wording at the payment entry points. Across the project, prompt click-through rose by 30% and activations by 20%. Those measures answer different questions, so I would look at them separately when choosing the next change.',
      'For a first campaign here I would be ready to gather the most frequent customer questions, propose one offer and work with the channel team to check what people do after they click.'
    ].join('\n\n') : [
      '面试官您好，我叫林禾，今天应聘市场营销与运营培训生。如果让我选入职后可以先接的一项工作，我想从会员权益推广做起。我过去做过两件和它直接相关的事，一是弄清顾客到底在意什么，二是把这个理由写到他做决定的地方。',
      '在奥美参与饮品前期调研时，我对照了竞品的口味和成分，又协助做盲测、问卷和访谈。整理给策划同事时，我最关心的是一个具体问题：顾客口头上在意的卖点，和他喝完以后真正选的口味能不能对上？讨论一个产品该主打什么，有了这两份材料，大家就能说清各自的判断依据。',
      '到了腾讯音乐，我把这个习惯用在酷狗唱唱的会员推广上。对已经表现出付费兴趣的用户，我做不同版本的权益素材；对还在犹豫的人，我参与设计低价权益礼包，也调整付费入口的文案。项目里引导点击率提升了30%，会员开通量提升了20%。前一个数说明入口有没有吸引人，后一个数才说明有多少人最终开通。下一轮改什么，我会先看两步之间的问题。',
      '所以接到一次会员活动，我可以先和一线同事整理顾客最常问的问题，选出一项值得推的权益，再跟渠道同事一起看用户点进去以后有没有继续。这是我想在这个岗位上做扎实的工作。'
    ].join('\n\n'),
  }
}
