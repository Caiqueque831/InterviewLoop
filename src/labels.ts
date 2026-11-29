import type { Experience, Section, Status } from './model'

export const statusLabels: Record<Status, string> = {
  pending: '待准备 / To prepare',
  preparing: '准备中 / Preparing',
  reviewPending: '待复盘 / To review',
  reviewed: '已复盘 / Reviewed',
}
export const sectionLabels: Record<Section, string> = {
  jd: '岗位解读 / JD Analysis',
  intro: '自我介绍 / Self-introduction',
  cases: '项目案例及追问 / Case Deep Dive',
  motivation: '动机题 / Motivation',
  scenarios: '业务情景题 / Business Scenarios',
  questions: '反问 / Questions for Interviewer',
}
export const experienceLabels: Record<Experience['kind'], string> = {
  education: '教育 / Education',
  internship: '实习 / Internship',
  project: '项目 / Project',
  skill: '技能 / Skill',
  achievement: '成果 / Achievement',
}
