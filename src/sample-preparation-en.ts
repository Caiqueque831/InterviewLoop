import { alternateIntroduction } from './sample-intro-alternative'
import { sampleEnglishStories } from './demo-data'
import { directionOptions, type SampleDirections, type SamplePreparation } from './sample-preparation'

const intro: SamplePreparation = {
  question: 'Could you introduce yourself in about two minutes?', focus: 'Show how your research informs brand planning, then explain how you tailor a campaign to its audience and track conversion.', storyIndex: 0, jdIndex: 0,
  outline: [
    'Consumer research and brand planning: use Ogilvy’s tasting and interview feedback alongside competitor messages to choose a benefit worth promoting.',
    'Membership growth and channel operations: use the Kugou campaign to explain segment-specific offers and how prompt clicks and membership activations inform different decisions.',
  ],
  script: [
    'Hello, I’m Lin He. I’m applying for the marketing and operations trainee role. What draws me to it is the chance to follow a customer insight all the way through a campaign and see whether it holds up when people decide what to buy.',
    'The first skill I would bring is turning consumer feedback into something a planner can use. At Ogilvy, I compared competing drinks by flavour and ingredients, helped run blind tastings and interviews, and pulled together the preferences people expressed after tasting the drinks. On a beer account, I tracked six competing brands and prepared a monthly report on their social content and audience responses. If a planner asked why a particular benefit deserved attention, I could bring both the customer’s reasoning and the messages already on the market to that conversation.',
    'My second strength is adapting a campaign to the audience and checking what happens after the click. At Tencent Music, I made different ads for users who were interested in paying for a Kugou membership. For people still deciding, I helped design a lower-priced bundle with a specific benefit. I also worked on the wording of payment prompts. Across the project, the click-through rate on those prompts rose by 30%, and the number of membership activations rose by 20%.',
    'I’d like to bring those skills to a membership campaign here, from choosing a benefit customers care about to working with the channel team on what to change after the first results come in. Thank you.'
  ].join('\n\n'),
  task: 'In two minutes, support each of two role requirements with one action you took, then name a task you could take on.',
}
export const fullIntro: SamplePreparation = {
  ...intro, storyIndex: 3,
  script: [
    'Hello, I’m Lin He, a marketing graduate applying for the marketing and operations trainee role. Two parts of this job stood out to me: finding out why customers choose a product, and working with channel teams to turn that interest into an enquiry or a purchase.',
    'My first strength is consumer research that informs a decision. At Ogilvy, I compared competing drinks, helped run blind tastings and interviews, and summarized which flavours people preferred for the planning team. On a beer account, I tracked six competing brands and prepared a monthly report on their social content and audience responses. I learned to bring two things to a discussion about positioning: what customers valued and what they were already hearing from other brands.',
    'My second strength is following a campaign through to conversion. At Tencent Music, I tailored membership ads to users’ willingness to pay, designed a benefits bundle and worked on four payment prompts. Across the project, the click-through rate on those prompts rose by 30%, and membership activations rose by 20%. At NIO, I wrote about questions customers asked in the showroom and followed up on enquiries. My best-performing post drew around 40 to 50 enquiries, about 65% of which yielded valid contact details.',
    'At TCL, coordinating records and deadlines across two apprenticeship programmes gave me practice with handovers. I’d put those skills to work on a product launch here: help the team choose a benefit customers care about, bring it to market with channel colleagues, and use actual enquiries and conversions to recommend what to change next. Thank you.'
  ].join('\n\n'),
}

const directions: SampleDirections = {
  jd: {role:[
    {question:'How do you understand the marketing and operations trainee role at a consumer brand?',focus:'Connect customer insight, campaign execution and business outcomes.',jdIndex:0,
      script:'I understand the role as helping the team answer three connected questions. Who has a reason to care about this product? How should the benefit be explained, and at which touchpoint? Once the message is live, what would show that someone took the next step? Research has to produce a decision the team can use. Content has to express the benefit clearly. Operations also needs to agree with the channel or store team on how enquiries will be handled. I would report where in that journey each result was measured.',task:'Use one product to explain what research, communications and operations each deliver.'},
    {question:'What does this position contribute when the brand, content and customer-facing teams have different responsibilities?',focus:'Explain how the role connects the evidence and decisions held by different teams.',jdIndex:3,
      script:'Researchers hear why customers choose a product. The content team decides which benefit customers see first. People in the store hear the next question, and find out whether a customer will take an appointment. The trainee can help all three work on the same issue. For a launch, that means clarifying who the message is for, keeping its meaning consistent across channels and agreeing on which enquiries deserve follow-up. A review should show both the immediate response to the content and what the frontline team could actually verify afterwards.',task:'Explain what content and frontline colleagues can each verify after a campaign.'},
  ]},
  motivation: {
    why:[
      {question:'Why are you applying for a marketing and operations trainee role?',focus:'Name the part of marketing work you enjoy and why you want to keep doing it.',jdIndex:0,storyIndex:0,
        script:'I want this marketing and operations trainee role because I enjoy working out how to make a product feel relevant to someone. At KuGou my favourite part of membership promotion was writing the few words that explained a benefit. If I were here to sing, what would this feature make easier for me? I like having to listen closely enough to answer that in plain language. In this role I could stay with one product from consumer research through to the store and learn how shoppers describe it in their own words. I want that contact with customers to shape the way I write.'},
      {question:'What makes you want to follow brand research through to marketing operations?',focus:'Explain what you still wanted to know after the research was handed over.',jdIndex:1,storyIndex:1,
        script:'I want to know whether someone who picks a tea in a blind tasting would choose it again when buying lunch. At Ogilvy my favourite part of beverage research was listening to people explain their choice. Once I handed the report over, I rarely got to see the product again. Working on marketing operations inside a brand appeals to me because I could follow it from the first interviews into stores. I want to come back to my next research question with an actual shopper in mind.'},
    ],
    career:[
      {question:'How do you see your career in marketing and operations developing?',focus:'Describe responsibilities you can earn over the short, medium and long term.',jdIndex:3,storyIndex:0,
        script:'In the short term, I want to independently review a channel campaign. My membership promotion experience gives me a starting point. I would identify who each placement reaches, where clicks and openings are measured, and what decision the review can support.\n\nIn the medium term, I want to own a marketing project. I would take a benefit suggested by interviews or customer feedback, agree on budget and measures with content and channel colleagues, then explain the trade-offs I made.\n\nIn the long term, I want to allocate resources across channels. I would look at reach and cost alongside the quality of customer enquiries, whether they received follow-up and whether the findings transfer to the next campaign.',
        followUps:[{question:'You want to “independently review a channel campaign”. What would you check first?',answer:'I would confirm the customer action the campaign aimed to change and which event the report actually records. Viewing a membership benefit, clicking a prompt and opening a membership are different events. The audience and event need to match the question.'},{question:'When you “allocate resources across channels”, how would you compare social content and a store?',answer:'I would agree on a shared downstream outcome, such as a contact the business can follow up. I would compare spending as well as results, and account for the store’s capacity and differences in channel reach before deciding where the next budget goes.'}],task:'Name a deliverable at each stage and explain how you would know it was complete.'},
      {question:'What would show you are ready to take responsibility for a brand campaign?',focus:'Identify concrete work that demonstrates independence.',jdIndex:3,
        script:'I would want to show three things. First, I can explain why an audience should care about a benefit and support that choice with interviews, behaviour or channel feedback. Second, I can translate it into copy, placements and named responsibilities so that the live campaign matches the brief. Finally, I can collect comparable figures and report membership openings or valid contacts separately from clicks. Once I can deliver that whole sequence and explain what should change next time, I would ask for more responsibility.'},
    ],
    fit:[
      {question:'Which strength would you bring and which skill do you want to develop?',focus:'Provide evidence for a strength and a practical way to build the next skill.',jdIndex:1,storyIndex:1,
        script:'I can draw a useful customer question out of different sources. At Ogilvy I helped organize feedback on tastes and ingredients from beverage research. In competitor reports I separately examined content formats and audience interactions. One source informed a view of preferences and the other showed how brands communicated. I want to get better at testing whether a particular message changes business outcomes. For a future campaign I would agree on the audience, comparison period and downstream measure before launch.'},
      {question:'Which habit from cross-functional work would you bring to a marketing team?',focus:'Identify a working practice that transfers to campaign delivery.',jdIndex:3,storyIndex:3,
        script:'I clarify handovers early. During talent programme operations at TCL, I tracked exams, participant lists and project milestones. I also worked on shared application templates and the process for submitting materials across departments. The operations register gave colleagues one place to check progress. On a marketing project I would agree with content and business colleagues on the deliverable, owner and date, then identify the items they must confirm together before launch.'},
    ],
  },
  scenarios:{
    diagnose:[
      {question:'Suppose a membership campaign gets a higher click-through rate but no more membership openings. What do you check?',focus:'Reconcile events, audiences and stages of the payment journey.',jdIndex:0,
        script:'I would first check whether the reports cover the same channels and dates, whether the click denominator is impressions or people reached, and whether openings are counted by order or member. I would split traffic by entry point and membership status to see whether the mix changed. If one placement generated plenty of clicks but few openings, I would follow its journey through the benefit explanation to the payment page. That would tell me which message or handover deserves a focused comparison.'},
      {question:'Suppose a product post brings in enquiries, yet store visits do not rise. Where would you look?',focus:'Distinguish enquiries, contactable leads, bookings and actual visits.',jdIndex:2,
        script:'I would check the period and whether enquiries count messages or distinct people. Then I would separate those who supplied contact details and ask the store which were reached, booked and actually attended. Replies may have missed a question about a feature, timing or price, or the store may have had few slots available. If an online lead cannot yet be matched to a store record, my first change would be to record the source consistently. That lets the team locate the largest gap before increasing spend.'},
    ],
    tradeoff:[
      {question:'If budget covers just one change, would you expand membership ad reach or revise copy at the payment prompt?',focus:'Choose a bottleneck and specify how you would test the decision.',jdIndex:0,
        script:'If the intended audience already clicks through, rarely opens a membership and repeatedly asks what a benefit includes, I would clarify the prompt first. Buying more reach would bring more people to the same point. I would compare openings and the share of clickers who open a membership among comparable audiences, while watching for cancellations or complaints. If users understand the benefit and conversion after the click is steady, but too few intended users see it, I would put the budget into the most relevant placements instead.'},
      {question:'If a beverage brand can lead with only one benefit, how would you choose between flavour and ingredients?',focus:'Explain what research can inform the choice and how you would validate it.',jdIndex:1,
        script:'I would start with the audience and the drinking occasion. A blind tasting can reveal which flavour people prefer. Interviews or a questionnaire can explore whether an ingredient is important to their purchase decision. I would develop two messages for the same audience, each emphasizing one benefit, and compare them under similar creative and channel conditions. I would look beyond clicks to further interest or purchase. A message attracting many clicks but weak follow-through may have promised something the product does not deliver.'},
    ],
    deliver:[
      {question:'Suppose the content team is ready to launch but stores have not agreed on lead follow-up. How would you proceed?',focus:'Set ownership for enquiries, appointments and feedback before releasing more traffic.',jdIndex:3,
        script:'I would agree on what we want the customer to do. If that is a store experience, the stores must confirm available slots, who replies to enquiries and how bookings reach the person on duty. The content team can finish the message and assets in parallel. I would launch the confirmed slots first. Once the campaign is live, both teams can reconcile valid enquiries, bookings and arrivals. If leads are waiting for a response, I would adjust follow-up capacity or the pace of release before spending more on traffic.'},
      {question:'What if different channels disagree on the definition of a valid lead right before launch?',focus:'Turn a business definition into a workable rule the teams can share.',jdIndex:2,
        script:'I would ask the channel and frontline teams to classify a few anonymized enquiries together. We need to distinguish a general question, a usable contact and a confirmed booking, then handle repeat messages consistently. I would agree on the few fields needed for this campaign and leave room to flag uncertain cases. After the first handover, both teams would review a small set of records. If disagreements cluster around one situation, I would add a worked example before the final campaign review.'},
    ],
  },
  questions:{
    goals:[{question:'What deliverable matters most in a trainee’s first campaign, and what would tell the team it went well?',focus:'',script:'',jdIndex:0},{question:'Which audience or channel decision should a trainee be able to explain independently by the end of probation?',focus:'',script:'',jdIndex:0}],
    challenge:[{question:'The last time the team changed a product message, what customer feedback led you to reconsider it?',focus:'',script:'',jdIndex:1},{question:'Which step between a content click and a qualified enquiry or purchase does the team most want to understand?',focus:'',script:'',jdIndex:2}],
    team:[{question:'How do content, channel and frontline colleagues review a campaign together, and what part does the trainee own?',focus:'',script:'',jdIndex:3},{question:'When research and frontline sales feedback point in different directions, how does the team choose what to test next?',focus:'',script:'',jdIndex:1}],
  },
}

const alternativeCases = [
  {
    question: 'Why did you choose a low-priced benefit bundle for some prospective Kugou members?',
    focus: 'Explain the hesitation the bundle addressed and how you would decide whether to repeat it.',
    script: [
      'People who reached the membership prompt weren\'t necessarily trying to make the same decision. Someone already interested in subscribing wanted to find a relevant benefit. Someone still hesitating needed a reason to pay at all. At Kugou Changchang I worked on tailoring the offer and creative to those two situations.',
      'First, I identified higher-intent users from their behaviour. When planning a creative, I would start with the service that interested that audience and decide what they needed to see at a glance. We produced variants for targeted distribution across five or more placements, including feed and splash screens.',
      'Second, for lower-intent users I worked on a low-priced bundle combining membership and benefits. Simply emphasising a discount could get a glance, but the person still needed to understand what they could use. I would express the benefit through a practical situation, then check whether the price and basic conditions were easy to explain in one sentence.',
      'Third, I looked at the transition from campaign creative to the product. We added four payment prompts, and I revised banner and pop-up copy. Someone entering from a creative should recognise the offer that caught their attention and understand the next step.',
      'Across the project, membership activations rose 20% and payment-prompt click-through rose 30%. To decide whether the bundle was worth another round, I would follow the people who actually saw it through to activation before choosing whether to change the benefit, price or prompt.',
    ].join('\n\n'),
    followUps: [
      { question: 'If the bundle attracted clicks but few activations, where would you look first?', answer: 'I would follow the same path as the user and check whether the price and conditions on the next screen matched the benefit in the creative. I would then connect clicks from that audience to actual activations before changing one element.' },
      { question: 'Would you first change the words or the contents of the bundle?', answer: 'If users could not explain what the benefit did, I would clarify the copy. If they understood it but said it had little value for them, I would revisit the benefit. Changing both at once would make it harder to learn which change helped.' },
    ],
  },
  {
    question: 'How did you turn a month\'s social activity from six competitors into something Ogilvy\'s planners could use?',
    focus: 'Explain how you selected activity, compared competitors and supported a planner’s decisions.',
    script: [
      'At Ogilvy I tracked six competitors\' marketing activity across platforms such as Weibo and Douyin for a beer brand. Every brand posted regularly. A chronological list would leave the planner to do the analysis all over again. My deliverable was a monthly competitor report.',
      'First, I would decide what the report needed to answer: what did each post communicate, what format carried that message, and what drew a response? That gave me a reason to include or exclude an item. A collaboration and a product post could belong in the same report while serving different purposes.',
      'Second, I organised the competitors\' activity by content direction, format and interaction. When comparing brands, I would start with similar themes and look at how each treated them. One campaign with unusually high engagement was worth examining, but I would look at what recurred before calling something a monthly trend.',
      'Third, when preparing the handover I would put the communication pattern worth discussing first, then connect it to the brand and content that supported it. A planner interested in the idea could retrace the observation to the original campaign and judge its relevance for our brand.',
      'The outcome was a report that could be compared from month to month. My rule for choosing an example is to ask what decision it helps a colleague make. That question helps me decide how prominently an interesting post belongs in the report.',
    ].join('\n\n'),
    followUps: [
      { question: 'When is a high-engagement post worth including?', answer: 'I would check its relevance to the brand’s communication task and examine whether people responded to the brand message, a campaign mechanic or a passing topic. A single strong post can illustrate an idea without establishing a trend for the month.' },
      { question: 'If a planner wanted to copy the idea, what would you ask first?', answer: 'I would ask whether the part they wanted was the topic, the format or the interaction mechanic. Once that was clear, we could compare our own audience and channel and decide whether it addressed our brand\'s problem.' },
    ],
  },
  {
    question: 'How did a question you heard in the NIO showroom become a worthwhile social post?',
    focus: 'Turn a showroom question into a specific topic and follow up on the enquiries it attracts.',
    script: [
      'In the NIO showroom, customers could sit in the car. On Xiaohongshu they often had only a few pictures and a short description. My work spanned the store account and customer enquiries. The risk in choosing a topic was listing everything I knew about a car while missing the reason someone had searched for it.',
      'First, I looked for a use case behind the questions customers raised. When somebody asked about the rear seat, I would ask who normally sat there and whether their concern was space or getting in and out. A broad feature topic then became a question a reader might actually want to follow up on.',
      'Second, I translated the feature into an experience. I would give each post one question to answer, describe the practical difference first and add the relevant specifications. If something really needed to be tried in person, I could tell the reader what to look for during a visit.',
      'Third, when replying online or following up by phone, I picked up the original concern, explored the person\'s needs and discussed a suitable model or test drive. Reviewing a post meant looking at how many enquiries it started and how many people wanted to stay in touch.',
      'The strongest post generated roughly 40–50 enquiries, about 65% of which became usable leads. For the next topic decision, I would track enquiries and valid leads at post level, then follow the same people into actual drives to learn whether the content led to an in-person experience.',
    ].join('\n\n'),
    followUps: [
      { question: 'How would you choose which showroom question to cover first?', answer: 'I would pick a recurring question that a post could partly resolve and that a customer could explore further in person. That gives the reader something useful immediately and gives the advisor a concrete topic to pick up.' },
      { question: 'What if a post had limited reach but generated specific enquiries?', answer: 'I would see whether those enquiries represented a recurring need among our intended customers and compare similar topics on enquiries and usable leads. If they kept leading to further conversations, I would try presenting the same use case more clearly.' },
    ],
  },
  {
    question: 'How did your TCL programme tracker help you decide which handover needed attention?',
    focus: 'Use a participant list to show how you identified a handover that could delay the next task.',
    script: [
      'In TCL\'s talent programme, participant lists, examination arrangements and departmental submissions came into play at different milestones. The useful test for my tracker was whether I could answer a manager asking, “Can we move ahead with this exam?” A broad percentage complete did not tell us what was holding up the next step.',
      'First, I worked backwards from the deliverable. Scheduling an exam required an agreed participant list, which depended on submissions from business teams. I would trace that relationship to find what was still undecided and identify the colleague who could clarify it.',
      'Second, I helped standardise the application template and submission process. A shared format gave us something concrete to check. For a roster, I would make sure its programme and milestone were clear so the recipient could tell what task it was ready for. Progress in the tracker then referred to an actual handover.',
      'Third, I compiled operating data and milestone updates into reports. When following up, I would explain which downstream task depended on a specific submission and what the receiving team still needed. That gave the recipient of my message a practical next action.',
      'I helped deliver two apprenticeship cohorts. The project reported a 50% improvement in coordination efficiency. To understand which handover took less time, I would compare its records across two comparable rounds. The habit I took away is to write progress with the next colleague\'s decision in mind.',
    ].join('\n\n'),
    followUps: [
      { question: 'What would you do if the tracker said “submitted” but the recipient could not use the material?', answer: 'I would check the same document with the recipient to identify the next task and the precise missing information. Then I would go back to the sender, update the milestone, and add that requirement to the instructions for similar submissions.' },
      { question: 'How would you assess whether this clarification improved coordination?', answer: 'I would take the same kind of handover and compare requests for additional information and the time from receipt to acceptance. I would also check the volume in the periods being compared so that a lighter caseload did not look like an improvement in the process.' },
    ],
  },
]

export function samplePreparationOptionsEn(section: string, recipe: string, storyIndex: number): SamplePreparation[] {
  if (section === 'intro' && ['short','standard','long'].includes(recipe)) return [storyIndex === 3 ? fullIntro : intro, alternateIntroduction(false, 'en')]
  if (section !== 'cases') return directionOptions(section, recipe, directions)
  const story = sampleEnglishStories[storyIndex], alternative = alternativeCases[storyIndex]
  if (!story || !alternative || recipe !== 'star' && !recipe.startsWith('skill:')) return []
  const first = {question:story.question, focus:story.focus, script:story.detail, storyIndex, jdIndex:storyIndex, followUps:story.followUps,
    task:'Explain your contribution, the outcome and how you would apply the method again.'}
  return [first, {...first, ...alternative}]
}
