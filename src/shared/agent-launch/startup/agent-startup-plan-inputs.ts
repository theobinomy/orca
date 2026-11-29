import { matchAgentLaunchRule } from '../rules/agent-launch-rules'
import type { GlobalSettings } from '../../settings/global-settings-types'
import type { SessionOptionValue } from '../../native-chat/input/native-chat-session-options'
import type { TuiAgent } from '../catalog/tui-agent'
import {
  agentLaunchPermissionSettings,
  resolveTuiAgentLaunchEnv
} from '../choices/tui-agent-launch-defaults'
import { resolveStartupShell, type AgentStartupShell } from './tui-agent-startup-shell'
import { terminalSessionOptionInputs } from './tui-agent-launch-command'
import { resolveLocalWindowsAgentStartupShell } from '../../shell/launch/windows-terminal-shell'

/** The settings slice a launch reads; hosts pass their whole `GlobalSettings` row. */
export type AgentStartupSettings = Partial<
  Pick<
    GlobalSettings,
    | 'agentCmdOverrides'
    | 'agentDefaultArgs'
    | 'agentLaunchChoices'
    | 'agentLaunchRules'
    | 'agentDefaultEnv'
    | 'agentPermissionDefault'
    | 'agentPermissionOverrides'
    | 'terminalWindowsShell'
  >
>

/** Exactly the `buildAgentStartupPlan` / `buildAgentDraftLaunchPlan` inputs that settings decide. */
export type AgentStartupPlanInputs = {
  agent: TuiAgent
  cmdOverrides: Partial<Record<TuiAgent, string>>
  agentArgs: string | null
  agentEnv: Record<string, string>
  platform: NodeJS.Platform
  shell: AgentStartupShell | undefined
  isRemote: boolean
  sessionOptions?: Record<string, SessionOptionValue>
  sessionOptionsOverrideAgentArgs: boolean
  suppressStartupUpdatePrompt?: boolean
}

/** A matching rule replaces the host's model/effort defaults; the launch's own picks still win. */
function withLaunchRuleDefaults(agent: TuiAgent, settings: AgentStartupSettings) {
  const rule = matchAgentLaunchRule(settings.agentLaunchRules, agent, 'terminal')
  if (!rule) {
    return settings
  }
  const saved = settings.agentLaunchChoices?.[agent]
  const { effort: _effort, ...options } = saved?.options ?? {}
  return {
    ...settings,
    agentLaunchChoices: {
      ...settings.agentLaunchChoices,
      [agent]: {
        ...saved,
        model: rule.model,
        options: { ...options, ...(rule.effort ? { effort: rule.effort } : {}) }
      }
    }
  }
}

/** Share settings-to-launch mapping so hosts cannot omit precedence flags and let configured args override explicit model picks. Keep host, actual PTY shell and launch overrides as parameters. */
export function resolveAgentStartupPlanInputs(args: {
  agent: TuiAgent
  settings: AgentStartupSettings
  platform: NodeJS.Platform
  isRemote: boolean
  /** Replaces the configured default args for this launch; `null` is "no arguments". */
  agentArgs?: string | null
  /** An automation's saved extras, merged over the resolved args; invalid extras throw. */
  extraAgentArgs?: string
  /** Pass the actual PTY shell; omission is valid only when the Settings shell is what the PTY receives. */
  shell: AgentStartupShell | undefined
  sessionOptions?: Readonly<Record<string, SessionOptionValue>> | undefined
  sessionOptionsYieldToAgentArgs?: boolean
  /** Orca types into this launch after start (worker, automation, handoff), not a user. */
  suppressStartupUpdatePrompt?: boolean
}): AgentStartupPlanInputs {
  const { agent, platform, isRemote, sessionOptions } = args
  const settings = withLaunchRuleDefaults(
    agent,
    agentLaunchPermissionSettings(agent, args.settings, sessionOptions)
  )
  const shell =
    args.shell ??
    resolveLocalWindowsAgentStartupShell({
      platform,
      isRemote,
      terminalWindowsShell: settings.terminalWindowsShell
    })
  const options = terminalSessionOptionInputs({
    agent,
    settings,
    agentArgs: args.agentArgs,
    sessionOptions,
    yieldToAgentArgs: args.sessionOptionsYieldToAgentArgs,
    command: settings.agentCmdOverrides?.[agent],
    extraAgentArgs: args.extraAgentArgs,
    shell: resolveStartupShell(platform, shell)
  })
  return {
    agent,
    cmdOverrides: settings.agentCmdOverrides ?? {},
    agentArgs: options.agentArgs ?? null,
    agentEnv: resolveTuiAgentLaunchEnv(agent, settings, platform),
    platform,
    shell,
    isRemote,
    sessionOptionsOverrideAgentArgs: false,
    ...options,
    ...(args.suppressStartupUpdatePrompt ? { suppressStartupUpdatePrompt: true } : {})
  }
}
