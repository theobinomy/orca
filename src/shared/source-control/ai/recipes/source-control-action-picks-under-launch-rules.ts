// A source-control action's saved model and effort are not named for one launch.
import {
  matchAgentLaunchRule,
  type AgentLaunchRule,
  type AgentLaunchRuleSettings
} from '../../../agent-launch/rules/agent-launch-rules'
import {
  ROUTED_LAUNCH_KEYS,
  withoutModelFlags,
  type RoutedLaunchKey
} from '../../../agent-launch/rules/without-saved-model-flags'
import { analyzeAgentChoiceArgs } from '../../../agent-launch/choices/agent-choice-args'
import type { TuiAgent } from '../../../agent-launch/catalog/tui-agent'
import type { AgentLaunchProfileSettings } from '../../../agent-launch/choices/tui-agent-launch-defaults'
import type { AgentLaunchInputViews } from '../../../agent-launch/choices/agent-launch-choices'
import type { SelectedSourceControlActionRecipe } from './source-control-action-selection'

export type ActionLaunchProjectionInput = ({ basePrompt: string } | { renderedPrompt: string }) & {
  settings?: (AgentLaunchProfileSettings & AgentLaunchRuleSettings) | null
  /** For a client holding the host's rules without the rest of its launch settings. */
  launchRules?: AgentLaunchRuleSettings['agentLaunchRules']
  /** The action as saved. What this launch changed from it beats the launch rules. */
  savedRecipe?: SelectedSourceControlActionRecipe
}

/** One selection's launch inputs, with its arguments trimmed as they are sent. */
export function actionLaunchViews(views: AgentLaunchInputViews, actionArgs: string | undefined) {
  const { agentArgs, ...options } = views
  return {
    ...options,
    ...('agentArgs' in views ? { agentArgs: agentArgs?.trim() } : {}),
    ...(actionArgs !== undefined ? { actionAgentArgs: actionArgs.trim() } : {})
  }
}

export type ActionLaunchPicks = {
  sessionOptions?: Readonly<Record<string, string>>
  chatSessionOptions?: Readonly<Record<string, string>>
  agentArgs?: string
  /** The action's own arguments, before Agent Settings text is composed onto them. */
  actionAgentArgs?: string
}

function picked(agent: TuiAgent, launch: ActionLaunchPicks, key: RoutedLaunchKey) {
  const fromArgs = analyzeAgentChoiceArgs(agent, launch.actionAgentArgs ?? '').occurrences.findLast(
    (entry) => entry.key === key
  )?.value
  return launch.chatSessionOptions?.[key] ?? launch.sessionOptions?.[key] ?? fromArgs
}

/** Drops every saved model and effort where a launch rule matches. A value this launch changed from
 *  the saved action is named for this launch and stays; without `saved`, everything is saved. */
export function actionLaunchUnderLaunchRules<T extends ActionLaunchPicks>(
  launch: T,
  agent: TuiAgent,
  rules: readonly AgentLaunchRule[] | undefined,
  saved?: ActionLaunchPicks
): T {
  if (
    !matchAgentLaunchRule(rules, agent, 'chat') &&
    !matchAgentLaunchRule(rules, agent, 'terminal')
  ) {
    return launch
  }
  const dropped = ROUTED_LAUNCH_KEYS.filter(
    (key) => !saved || picked(agent, launch, key) === picked(agent, saved, key)
  )
  const options = (values: Readonly<Record<string, string>>) =>
    Object.fromEntries(
      Object.entries(values).filter(([key]) => !dropped.some((entry) => entry === key))
    )
  const { sessionOptions, chatSessionOptions, agentArgs, actionAgentArgs } = launch
  return {
    ...launch,
    ...(sessionOptions ? { sessionOptions: options(sessionOptions) } : {}),
    ...(chatSessionOptions ? { chatSessionOptions: options(chatSessionOptions) } : {}),
    ...(agentArgs !== undefined ? { agentArgs: withoutModelFlags(agent, agentArgs, dropped) } : {}),
    ...(actionAgentArgs !== undefined
      ? { actionAgentArgs: withoutModelFlags(agent, actionAgentArgs, dropped) }
      : {})
  }
}

/** The submitted action's launch inputs as the rules the caller holds will run them. */
export function routedActionLaunch<T extends ActionLaunchPicks>(
  submitted: SelectedSourceControlActionRecipe,
  agent: TuiAgent,
  input: ActionLaunchProjectionInput,
  views: (recipe: SelectedSourceControlActionRecipe) => T
): T {
  return actionLaunchUnderLaunchRules(
    views(submitted),
    agent,
    input.launchRules ?? input.settings?.agentLaunchRules,
    input.savedRecipe && views(input.savedRecipe)
  )
}
