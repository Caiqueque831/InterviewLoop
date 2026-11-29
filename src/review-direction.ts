export type ReviewDirection = 'candidate' | 'interviewer'
type ReviewTurn = { direction?: ReviewDirection; question?: string; answer?: string; speaker?: string; notesEvidence?: string[] }

export function isSelfIntroduction(question: string) {
  return /自我介[绍紹]|介[绍紹](?:一下|下)?(?:你|您)(?:自己|的(?:个人)?背景)|用.{0,12}介[绍紹](?:一下)?自己|tell (?:me|us) (?:a (?:bit|little) )?about yourself|introduct(?:ion|ory pitch)|introduce yourself|walk (?:me|us) through your (?:background|r[eé]sum[eé])/iu.test(question)
}

export function isInterviewInvitation(question: string) {
  const text = question.normalize('NFKC').replace(/\s+(?=[\p{Script=Han}])/gu, '').trim()
  const closing = /(?:还有|你还?有|您还?有|^有没有|^有)(?:什么|哪些|没有)?(?:其他|别的|更多)?(?:问题)?(?:想|要|需要)(?:再)?(?:问(?:问)?(?:我们|我|面试官)?|了解)(?:一下)?(?:的问题)?[的嘛吗呢?？。!！]*$/u
  const askInterviewer = /(?:还有|你还?有|您还?有|^有)(?:什么|哪些|没有)?(?:其他|别的)?问题(?:想问|要问)(?:我|我们|面试官)|(?:你|您)(?:还)?想问(?:我|我们|面试官)(?:一些)?(?:什么|哪些问题)|^(?:你|您)?还有(?:什么|其他|别的)?问题(?:吗|么|呢)?[?？。!！]*$/u
  const english = /(?:any|what|which) (?:other |more |remaining )?questions (?:do you have |would you like to ask )?(?:for (?:me|us|our team)|about (?:this|the|our) (?:role|team|company))|(?:anything|what else) (?:else )?(?:you(?:'d| would)? (?:like|want) to (?:ask|know)|would you like to (?:ask|know))|^(?:do you have |are there )?any (?:other )?questions\??$/iu
  const invitationToAsk = /(?:^|[.!?]\s+)what would you like to ask(?: (?:me|us|our team))?[?!.]*$/iu
  return closing.test(text) || askInterviewer.test(text) || english.test(text) || invitationToAsk.test(text)
}

/** Direction describes who is asking the substantive question, including a closing invitation. */
export function isReverseReviewQuestion(item: ReviewTurn): boolean {
  if (item.direction === 'candidate') return true
  if (item.direction === 'interviewer') return false
  const question = typeof item.question === 'string' ? item.question : ''
  const speaker = typeof item.speaker === 'string' ? item.speaker.trim() : ''
  if (/^(?:候选人|求职者|应聘者|candidate|applicant)(?:提问|反问)?$/iu.test(speaker)) return true
  const candidateLabel = /^\s*(?:(?:q(?:uestion)?\s*\d+|第[一二三四五六七八九十\d]+题|\(?[一二三四五六七八九十\d]+\)?)\s*[.、):|—–\-]*\s*)?(?:候选人(?:提问|反问)?|应聘者(?:提问|反问)?|candidate(?: question)?|applicant|反问(?:环节)?)(?:\s*\(?[一二三四五六七八九十\d]+\)?)?(?:$|[\s:|—–\-.、)])/iu
  const normalized = question.normalize('NFKC').trim()
  if (candidateLabel.test(normalized)) return true
  const quoted = item.notesEvidence?.[0]
  if (typeof quoted === 'string' && candidateLabel.test(quoted.normalize('NFKC'))) {
    const excerpt = quoted.normalize('NFKC').replace(candidateLabel, '').trim()
    if (excerpt && normalized.includes(excerpt)) return true
  }
  if (/^(?:面试官|招聘方|interviewer|recruiter)$/iu.test(speaker)) return isInterviewInvitation(question)
  if (/^(?:请问(?!(?:你|您)(?:是如何|如何理解|怎么理解|怎样理解|为什么申请|为什么选择|对.{0,8}的理解))|我(?:还想|想|想再)(?:请教|了解|问一下|确认))[^。！？?]*(?:贵(?:司|公司|部门)|咱们(?:团队|公司)|你们(?:团队|公司)|这个岗位|这个角色)|^(?:how (?:does|would) your team|what (?:are|would be) (?:your team's|the team's) priorities|could you tell me (?:more )?about (?:this|the) (?:role|team))/iu.test(question.trim())) return true
  return isInterviewInvitation(question)
}
