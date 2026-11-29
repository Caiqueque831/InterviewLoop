// These prompts identify answers written before the enterprise sample was introduced.
// They are only displayed alongside an existing user-authored answer.
const questions = [
  ["请用两分钟介绍一下自己。","Could you introduce yourself in about two minutes?"],
  ["你如何用数据判断哪些门店应该优先调整补货？","How did you find the stores where changing the delivery time would matter most?"],
  ["门店希望整个区域都提前补货，仓配倾向于只改少数门店，你会如何选择？","Stores want earlier deliveries across the region. The warehouse favours a small pilot. Which would you choose?"],
  ["两方对交接流程的要求不一致时，你如何推动方案落地？","How did you decide which fields the store could stop filling in?"],
  ["为什么申请雾桥的区域运营培训生？","Why are you applying for the regional operations trainee role at Wuqiao?"],
  ["你怎么理解雾桥邻里商业的区域运营培训生？","How do you understand the regional operations trainee role at Wuqiao Neighborhood Retail?"],
  ["讲一次你通过小范围对照验证想法的经历。","How did you separate the effect of a second reminder from ordinary pickup behaviour?"],
  ["门店觉得交接表太长，仓配坚持不能少填，你会如何推进？","Store staff say a handover form is too long, but the warehouse wants to keep every field. How would you proceed?"],
  ["你对区域运营的职业规划是什么？","How do you see your career in regional operations developing?"],
  ["两家门店都说周末缺货严重，你会怎样判断先帮哪一家？","Two stores both report frequent weekend stockouts. How would you choose which to help first?"],
  ["周末体验日招募时，你怎么判断海报上最该写什么？后来有多少人真的到了店？","How did you decide what belonged on the workshop poster, and how many people actually showed up?"],
] as const
const original = [0,1,2,3,4,5,6,7,8,9]
const revised = [0,10,2,3,4,5,6,7,8,1]

export function legacyMockQuestion(version: number | undefined, index: number) {
  return questions[(version === 2 ? revised : original)[index]]
}
