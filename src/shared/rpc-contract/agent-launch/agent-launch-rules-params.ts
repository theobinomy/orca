import * as z from 'zod'
import { AgentLaunchRulesSchema } from '../../agent-launch/rules/agent-launch-rules'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

/** `rules: null` puts back the predefined rules; `[]` turns routing off. */
export const AgentLaunchRulesSetParams = lazyZodSchema(() =>
  z.object({ rules: AgentLaunchRulesSchema.nullable() }).strict()
)

export const AgentLaunchRulesLogParams = lazyZodSchema(() =>
  z.object({ limit: z.number().int().min(1).max(500).optional() }).strict()
)

export const AgentLaunchChatPickParams = lazyZodSchema(() =>
  z
    .object({
      sessionId: z.string().min(1).max(512),
      model: z.string().min(1).max(200).optional(),
      effort: z.string().min(1).max(200).optional()
    })
    .strict()
    .refine((value) => value.model !== undefined || value.effort !== undefined, {
      message: 'Pass a model or an effort'
    })
)
