import { structuredLaunchSeedOptions } from '../../native-chat/input/session-options/native-chat-session-option-defaults'
import type { AgentType } from '../../agent-status/contracts/agent-status-types'
import {
  applyAgentLaunchRoute,
  routeAgentLaunch,
  type AgentLaunchRuleSettings
} from './agent-launch-rules'

/** A new chat's seed as the host's launch rules will start it, so its picker shows the same. */
export function routedChatSeedOptions(
  settings:
    | (Parameters<typeof structuredLaunchSeedOptions>[0] & AgentLaunchRuleSettings)
    | null
    | undefined,
  agent: AgentType
) {
  return applyAgentLaunchRoute(
    structuredLaunchSeedOptions(settings, agent),
    undefined,
    routeAgentLaunch(settings?.agentLaunchRules, agent, 'chat')
  )
}
