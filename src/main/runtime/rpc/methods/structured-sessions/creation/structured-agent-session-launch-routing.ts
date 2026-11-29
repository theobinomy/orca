import {
  applyAgentLaunchRoute,
  matchAgentLaunchRule,
  routeAgentLaunch,
  type AgentLaunchRule,
  type AgentLaunchSurface
} from '../../../../../../shared/agent-launch/rules/agent-launch-rules'
import { recordAgentLaunchRoute } from '../../../../../agent-launch/agent-launch-route-ledger'
import type { OrcaRuntimeService } from '../../../../orca-runtime'

/** How launch rules see a create. Absent: a chat whose explicit picks are its `options`.
 *  Present: only `override` was named for this launch; `options` are saved picks the rules outrank. */
export type StructuredLaunchRouting = {
  surface?: AgentLaunchSurface
  override?: Readonly<Record<string, string>>
}

/** Logs a chat opened on an existing conversation, whose model the rules leave alone. */
export function recordKeptStructuredLaunch(
  rules: readonly AgentLaunchRule[] | undefined,
  agent: string,
  sessionId: string,
  workspace: string
): void {
  const rule = matchAgentLaunchRule(rules, agent, 'chat')
  if (rule) {
    const kept = { source: 'kept' as const, ruleId: rule.id, surface: 'chat' as const }
    recordAgentLaunchRoute({ ...kept, agent, sessionId, workspace })
  }
}

/** The one place launch rules reach a chat; records which rule picked it. */
export function routeStructuredLaunchOptions(
  create: {
    runtime: Pick<OrcaRuntimeService, 'requireStore'>
    agent: string
    envelope: { sessionId: string }
    options?: Readonly<Record<string, string>>
    launchRouting?: StructuredLaunchRouting
    resumeFrom?: unknown
    forkFrom?: unknown
  },
  workspace: string,
  picked: Readonly<Record<string, string>> | undefined
): Readonly<Record<string, string>> | undefined {
  const { sessionId } = create.envelope
  const rules = create.runtime.requireStore().getSettings().agentLaunchRules
  // Adopted and forked conversations keep their own model.
  if (create.resumeFrom || create.forkFrom) {
    recordKeptStructuredLaunch(rules, create.agent, sessionId, workspace)
    return picked
  }
  const surface = create.launchRouting?.surface ?? 'chat'
  const override = create.launchRouting ? create.launchRouting.override : create.options
  const route = routeAgentLaunch(rules, create.agent, surface, override)
  if (route) {
    recordAgentLaunchRoute({ ...route, agent: create.agent, surface, sessionId, workspace })
  }
  return applyAgentLaunchRoute(picked, override, route)
}
