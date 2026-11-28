import type { TuiAgent } from '../catalog/tui-agent'
import type { AgentLaunchSettings } from './agent-launch-settings'
import { projectAgentLaunchProfile } from './agent-launch-profile'
import { reconcileAgentChoiceArgs } from './agent-choice-reconciliation'
import { tokenizeStartupCommand, type AgentStartupShell } from '../startup/tui-agent-startup-shell'

/** Preview only the host's defaults; a dispatch's own selection is resolved by its launch route. */
export function agentModelDefaultsPreview(
  agent: TuiAgent,
  settings: AgentLaunchSettings,
  shell: AgentStartupShell
) {
  const defaults = settings.agentChoices?.defaults[agent]
  const profile = projectAgentLaunchProfile(
    agent,
    { agentLaunchChoices: settings.agentChoices?.defaults, agentPermissionDefault: 'own' },
    { target: 'terminal', userArgs: settings.agentChoices?.userArgs[agent] ?? '', shell }
  )
  const parsed = tokenizeStartupCommand(profile.args, shell)
  const terminal = reconcileAgentChoiceArgs({
    agent,
    choices: {},
    userArgs: profile.args,
    keys: new Set(['model', 'effort']),
    mode: 'load'
  }).choices
  return {
    defaults,
    terminal,
    terminalUnknown:
      !parsed.ok ||
      Boolean(settings.agentCmdOverrides[agent]) ||
      Boolean(settings.agentChoices?.userArgs[agent]?.trim()),
    hasArguments: Boolean(settings.agentChoices?.userArgs[agent]?.trim()),
    applied: profile.launch.appliedValues
  }
}
