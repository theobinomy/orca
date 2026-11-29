import { expect, it } from 'vitest'
import { resolveAgentStartupPlanInputs } from '../startup/agent-startup-plan-inputs'
import { buildAgentResumeStartupPlan } from '../startup/tui-agent-resume-startup'
import {
  AgentLaunchRulesSchema,
  applyAgentLaunchRoute,
  DEFAULT_AGENT_LAUNCH_RULES,
  routeAgentLaunch
} from './agent-launch-rules'

const rules = DEFAULT_AGENT_LAUNCH_RULES

it('routes a bot Home chat to sol and every other Codex launch to terra, first match winning', () => {
  expect(AgentLaunchRulesSchema.parse(rules)).toEqual(rules)
  expect(routeAgentLaunch(rules, 'codex', 'bot-home')).toEqual({
    source: 'rule',
    ruleId: 'codex-bot-home',
    model: 'gpt-6.2-sol',
    effort: 'medium'
  })
  for (const surface of ['chat', 'terminal'] as const) {
    expect(routeAgentLaunch(rules, 'codex', surface)).toEqual({
      source: 'rule',
      ruleId: 'codex-default',
      model: 'gpt-6.1-terra',
      effort: 'high'
    })
  }
  expect(routeAgentLaunch(rules, 'claude', 'chat')).toBeUndefined()
  expect(AgentLaunchRulesSchema.safeParse([rules[0], rules[0]]).success).toBe(false)
})

it("lets a launch's own picks win and never pairs the rule effort with another model", () => {
  expect(routeAgentLaunch(rules, 'codex', 'chat', { model: 'gpt-6-luna' })).toEqual({
    source: 'override',
    ruleId: 'codex-default',
    model: 'gpt-6-luna'
  })
  expect(routeAgentLaunch(rules, 'codex', 'chat', { effort: 'low' })).toMatchObject({
    source: 'override',
    model: 'gpt-6.1-terra',
    effort: 'low'
  })
  const own = { model: 'gpt-6-luna' }
  expect(
    applyAgentLaunchRoute(
      { model: 'gpt-6.2-sol', effort: 'ultra', fastMode: 'true' },
      own,
      routeAgentLaunch(rules, 'codex', 'chat', own)
    )
  ).toEqual({ model: 'gpt-6-luna', fastMode: 'true' })
})

it('compiles rules into a fresh terminal launch over saved defaults, and never into a resume', () => {
  const base = {
    agent: 'codex' as const,
    settings: {
      agentLaunchRules: rules,
      agentLaunchChoices: { codex: { model: 'gpt-6.2-sol', options: { effort: 'low' } } },
      agentPermissionDefault: 'own' as const
    },
    platform: 'linux' as const,
    isRemote: false,
    shell: undefined
  }
  expect(resolveAgentStartupPlanInputs(base).sessionOptions).toMatchObject({
    model: 'gpt-6.1-terra',
    effort: 'high'
  })
  expect(
    resolveAgentStartupPlanInputs({ ...base, sessionOptions: { model: 'gpt-6-luna' } })
      .sessionOptions
  ).toEqual({ model: 'gpt-6-luna' })
  const resumed = buildAgentResumeStartupPlan({
    agent: 'codex',
    providerSession: { key: 'session_id', id: 'running-thread' },
    cmdOverrides: {},
    platform: 'linux'
  })
  expect(resumed?.launchCommand).toContain('running-thread')
  expect(resumed?.launchCommand).not.toContain('gpt-6')
})
