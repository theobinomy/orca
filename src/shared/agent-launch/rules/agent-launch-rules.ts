// Ordered match -> model/effort rules for fresh launches; the first match wins.
import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import defaults from './default-agent-launch-rules.json'

export const AGENT_LAUNCH_SURFACES = ['bot-home', 'chat', 'terminal'] as const
export type AgentLaunchSurface = (typeof AGENT_LAUNCH_SURFACES)[number]

const Text = lazyZodSchema(() => z.string().trim().min(1).max(200))

export const AgentLaunchRuleSchema = lazyZodSchema(() =>
  z
    .object({
      id: Text,
      match: z
        .object({ agent: Text.optional(), surface: z.enum(AGENT_LAUNCH_SURFACES).optional() })
        .strict(),
      model: Text,
      effort: Text.optional()
    })
    .strict()
)

export const AgentLaunchRulesSchema = lazyZodSchema(() =>
  z
    .array(AgentLaunchRuleSchema)
    .max(100)
    .refine((rules) => new Set(rules.map((rule) => rule.id)).size === rules.length, {
      message: 'Rule ids must be unique'
    })
)

export type AgentLaunchRule = z.infer<typeof AgentLaunchRuleSchema>

export type AgentLaunchRuleSettings = {
  /** Ordered model/effort routing for fresh launches (`orca agent rules`). */
  agentLaunchRules?: AgentLaunchRule[]
}

export const DEFAULT_AGENT_LAUNCH_RULES: AgentLaunchRule[] = AgentLaunchRulesSchema.parse(defaults)

export type AgentLaunchRoute = {
  /** 'override' when this launch's own pick differs from what the rule would have chosen. */
  source: 'rule' | 'override'
  ruleId: string
  model: string
  effort?: string
}

export function matchAgentLaunchRule(
  rules: readonly AgentLaunchRule[] | undefined,
  agent: string,
  surface: AgentLaunchSurface
): AgentLaunchRule | undefined {
  return rules?.find(
    ({ match }) =>
      (match.agent === undefined || match.agent === agent) &&
      (match.surface === undefined || match.surface === surface)
  )
}

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value : undefined

/** What a launch runs: its own model/effort first, then the matching rule. A rule's effort never
 *  rides along with another model. Undefined when no rule matches. */
export function routeAgentLaunch(
  rules: readonly AgentLaunchRule[] | undefined,
  agent: string,
  surface: AgentLaunchSurface,
  override?: Readonly<Record<string, unknown>>
): AgentLaunchRoute | undefined {
  const rule = matchAgentLaunchRule(rules, agent, surface)
  if (!rule) {
    return undefined
  }
  const model = text(override?.model) ?? rule.model
  const effort = text(override?.effort) ?? (model === rule.model ? rule.effort : undefined)
  return {
    source: model === rule.model && effort === rule.effort ? 'rule' : 'override',
    ruleId: rule.id,
    model,
    ...(effort ? { effort } : {})
  }
}

/** `seed` is what the launch would start on without rules; `override` is its explicit picks. */
export function applyAgentLaunchRoute(
  seed: Readonly<Record<string, string>> | undefined,
  override: Readonly<Record<string, string>> | undefined,
  route: AgentLaunchRoute | undefined
): Readonly<Record<string, string>> | undefined {
  if (!route) {
    return seed
  }
  const { effort: seededEffort, ...rest } = seed ?? {}
  // A saved effort for another model must not follow the routed one.
  const kept = seed?.model === route.model && seededEffort ? { effort: seededEffort } : {}
  return {
    ...rest,
    ...kept,
    ...override,
    model: route.model,
    ...(route.effort ? { effort: route.effort } : {})
  }
}
