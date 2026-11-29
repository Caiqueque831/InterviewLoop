import { createAiHandler } from './ai.mjs'

export default {
  fetch(request, env) {
    const allowRequest = env.AI_VISITOR_LIMIT && env.AI_SHARED_LIMIT ? async incoming => {
      const ip = incoming.headers.get('CF-Connecting-IP')
      if (!ip) return false
      if (!(await env.AI_VISITOR_LIMIT.limit({ key: ip })).success) return false
      return (await env.AI_SHARED_LIMIT.limit({ key: 'interviewloop' })).success
    } : undefined
    return createAiHandler(env, { publicDeployment: true, allowRequest })(request)
  },
}
