import marketingJd from '../public/demo-materials/job-description.txt?raw'
import integratedJd from '../public/demo-materials/job-description-integrated.txt?raw'
import type { RoleTarget } from './model'
import { integratedInterviewId, sampleInterviewId } from './profile-role'
export { isRetiredSampleRole } from './profile-role'
import { integratedNames, sampleNames } from './sample-identity'

export const sampleTarget: Required<RoleTarget> = { company:sampleNames.company[0], role:sampleNames.role[0], jd:marketingJd.trim() }
export const integratedTarget: Required<RoleTarget> = { company:integratedNames.company[0], role:integratedNames.role[0], jd:integratedJd.trim() }

export const integratedDuties = [
  ['根据海外用户的使用场景编写英文社媒简报与演示脚本，结合观看留存和产品页访问优化内容。',
    'Write English social briefs and demo scripts around overseas use cases, then refine them using viewer retention and product-page visits.'],
  ['访谈目标用户，比较竞品定位，为新品选择优先人群和核心卖点，并用小规模素材测试验证判断。',
    'Interview target users, compare competitor positioning, and use small creative tests to validate the audience and message for a new product.'],
  ['策划海外展会的预热、现场引流与展后跟进，用渠道标记跟踪报名、有效线索和获客成本。',
    'Plan pre-show outreach, on-site acquisition and post-show follow-up. Use channel tags to track registrations, qualified leads and acquisition costs.'],
  ['与产品、创意、销售及外部合作方确认交付和排期，把用户反馈整理成团队下一轮能执行的调整。',
    'Agree deliverables and timelines with product, creative, sales and external partners, then turn user feedback into changes the team can act on.'],
] as const

type TargetFields = { role?: unknown; company?: unknown; jd?: unknown }
const clean = (value: unknown) => typeof value === 'string' ? value.replace(/\r\n?/gu, '\n').trim() : ''

export function sampleRoleIdForTarget(target?: TargetFields) {
  if (!target) return undefined
  const role = clean(target.role), jd = clean(target.jd), company = clean(target.company)
  for (const [id, entry] of [[sampleInterviewId, sampleTarget], [integratedInterviewId, integratedTarget]] as const) {
    if (role === entry.role && jd === entry.jd && (!company || company === entry.company)) return id
  }
}

