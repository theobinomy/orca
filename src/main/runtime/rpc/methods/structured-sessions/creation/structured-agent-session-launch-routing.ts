import {
  applyAgentLaunchRoute,
  routeAgentLaunch,
  type AgentLaunchSurface
} from '../../../../../../shared/agent-launch/rules/agent-launch-rules'
import { recordAgentLaunchRoute } from '../../../../../agent-launch/agent-launch-route-ledger'
import type { OrcaRuntimeService } from '../../../../orca-runtime'

/** How launch rules see a create. Absent: a chat whose explicit picks are its `options`. */
export type StructuredLaunchRouting = {
  surface?: AgentLaunchSurface
  override?: Readonly<Record<string, string>>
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
  // Adopted and forked conversations keep their own model.
  if (create.resumeFrom || create.forkFrom) {
    return picked
  }
  const surface = create.launchRouting?.surface ?? 'chat'
  const override = create.launchRouting ? create.launchRouting.override : create.options
  const rules = create.runtime.requireStore().getSettings().agentLaunchRules
  const route = routeAgentLaunch(rules, create.agent, surface, override)
  if (route) {
    const { sessionId } = create.envelope
    recordAgentLaunchRoute({ ...route, agent: create.agent, surface, sessionId, workspace })
  }
  return applyAgentLaunchRoute(picked, override, route)
}
