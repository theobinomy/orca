// Which launch rule picked each fresh launch, kept beside the profile for `orca agent rules log`.
import { appendFile, readFile, rename, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  routeAgentLaunch,
  type AgentLaunchRoute,
  type AgentLaunchRule,
  type AgentLaunchSurface
} from '../../shared/agent-launch/rules/agent-launch-rules'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'

const MAX_LEDGER_BYTES = 1_000_000

export type AgentLaunchRouteEntry = AgentLaunchRoute & {
  at: string
  agent: string
  surface: AgentLaunchSurface
  sessionId?: string
  workspace?: string
}

const ledgerPath = (): string => join(getProfileUserDataPath(), 'agent-launch-routes.jsonl')

// One write at a time keeps lines whole and in launch order.
let writes: Promise<void> = Promise.resolve()

export function recordAgentLaunchRoute(entry: Omit<AgentLaunchRouteEntry, 'at'>): void {
  const line = `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`
  writes = writes
    .then(async () => {
      const path = ledgerPath()
      const size = await stat(path).then(
        (found) => found.size,
        () => 0
      )
      if (size > MAX_LEDGER_BYTES) {
        await rename(path, `${path}.1`)
      }
      await appendFile(path, line, 'utf8')
    })
    // A launch never fails because its log line could not be written.
    .catch((error: unknown) => console.warn('[agent-launch] could not record the route', error))
}

/** Records a terminal launch the host compiled, from the model and effort it ended up with. */
export function recordTerminalAgentLaunchRoute(
  rules: readonly AgentLaunchRule[] | undefined,
  agent: string,
  sessionOptions: Readonly<Record<string, unknown>> | undefined,
  workspace?: string
): void {
  // No model here means the launch's own arguments pin it, so no rule picked it.
  const route = sessionOptions?.model
    ? routeAgentLaunch(rules, agent, 'terminal', sessionOptions)
    : undefined
  if (route) {
    recordAgentLaunchRoute({
      ...route,
      agent,
      surface: 'terminal',
      ...(workspace ? { workspace } : {})
    })
  }
}

/** Newest last. */
export async function readAgentLaunchRoutes(limit: number): Promise<AgentLaunchRouteEntry[]> {
  await writes
  const text = await readFile(ledgerPath(), 'utf8').catch(() => '')
  return text
    .split('\n')
    .filter(Boolean)
    .slice(-limit)
    .flatMap((line) => {
      try {
        const entry: AgentLaunchRouteEntry = JSON.parse(line)
        return [entry]
      } catch {
        return []
      }
    })
}
