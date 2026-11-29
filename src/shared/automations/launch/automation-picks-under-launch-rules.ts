import {
  matchAgentLaunchRule,
  type AgentLaunchRule,
  type AgentLaunchRuleSettings,
  type AgentLaunchSurface
} from '../../agent-launch/rules/agent-launch-rules'
import { analyzeAgentChoiceArgs } from '../../agent-launch/choices/agent-choice-args'
import type { TuiAgent } from '../../agent-launch/catalog/tui-agent'
import type { Automation } from '../automation-definition'
import { automationCanonicalLaunchSetup } from './automation-canonical-launch-setup'

/** Saved arguments without any model or effort flag, whatever value each names. */
function withoutModelFlags(agent: TuiAgent, args: string): string {
  const spans = analyzeAgentChoiceArgs(agent, args)
    .occurrences.filter(({ key }) => key === 'model' || key === 'effort')
    .sort((left, right) => right.start - left.start)
  return spans
    .reduce(
      (text, { start, end }) => `${text.slice(0, start).trimEnd()} ${text.slice(end).trimStart()}`,
      args
    )
    .trim()
}

/** An automation's saved model and effort are not named for one launch, so a matching launch rule
 *  replaces them, wherever they are saved. The saved automation itself is left as it is. */
export function automationUnderLaunchRules(
  automation: Automation,
  rules: readonly AgentLaunchRule[] | undefined,
  surface: AgentLaunchSurface
): Automation {
  const agent = automation.agentId
  const { launchPreferences, agentArgs, extraAgentArgs, ...rest } =
    automationCanonicalLaunchSetup(automation)
  const savesLaunch = launchPreferences !== undefined || Boolean(agentArgs || extraAgentArgs)
  if (!savesLaunch || !matchAgentLaunchRule(rules, agent, surface)) {
    return automation
  }
  const { model: _model, options, ...preferences } = launchPreferences ?? {}
  const { effort: _effort, ...keptOptions } = options ?? {}
  const extras = extraAgentArgs ? withoutModelFlags(agent, extraAgentArgs) : ''
  const {
    launchSetup: _setup,
    surface: _surface,
    extraAgentArgs: _extra,
    launchPreferences: _choices,
    agentArgs: _args,
    ...definition
  } = automation
  return {
    ...definition,
    ...rest,
    ...(launchPreferences
      ? {
          launchPreferences: {
            ...preferences,
            ...(Object.keys(keptOptions).length ? { options: keptOptions } : {})
          }
        }
      : {}),
    // `null` stays "no arguments"; stripping to nothing means the same.
    ...(agentArgs !== undefined
      ? { agentArgs: agentArgs === null ? null : withoutModelFlags(agent, agentArgs) || null }
      : {}),
    ...(extras ? { extraAgentArgs: extras } : {})
  }
}

/** A dispatch request as the host's launch rules run it. */
export function underLaunchRules<T extends { automation: Automation }>(
  request: T,
  store: { getSettings: () => AgentLaunchRuleSettings },
  surface: AgentLaunchSurface
): T {
  const rules = store.getSettings().agentLaunchRules
  return { ...request, automation: automationUnderLaunchRules(request.automation, rules, surface) }
}
