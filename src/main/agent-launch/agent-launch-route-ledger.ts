// Which launch rule picked each launch, kept beside the profile for `orca agent rules log`.
import { appendFile, readFile, rename, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  routeAgentLaunch,
  type AgentLaunchRule,
  type AgentLaunchSurface
} from '../../shared/agent-launch/rules/agent-launch-rules'
import { analyzeAgentChoiceArgs } from '../../shared/agent-launch/choices/agent-choice-args'
import type { TuiAgent } from '../../shared/agent-launch/catalog/tui-agent'
import { isRestoreSpawnIntent } from '../../shared/terminal/pty/admission/spawn-admission-contract'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'

const MAX_LEDGER_BYTES = 1_000_000

export type AgentLaunchRouteEntry = {
  at: string
  agent: string
  surface: AgentLaunchSurface
  /** 'kept': an existing conversation kept its own model. 'unrouted': the command named none. */
  source: 'rule' | 'override' | 'kept' | 'unrouted'
  ruleId?: string
  model?: string
  effort?: string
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

/** The model and effort a launch command names, as the agent's CLI reads them. */
export function readLaunchCommandPicks(
  agent: TuiAgent,
  command: string
): { model?: string; effort?: string } {
  const picks: { model?: string; effort?: string } = {}
  for (const { key, value } of analyzeAgentChoiceArgs(agent, command).occurrences) {
    if ((key === 'model' || key === 'effort') && typeof value === 'string') {
      picks[key] = value
    }
  }
  return picks
}

/** Logs a fresh agent terminal from the command it runs, whoever composed it. */
export function recordAgentTerminalSpawn(
  rules: readonly AgentLaunchRule[] | undefined,
  spawn: {
    launchAgent?: TuiAgent
    command?: string
    worktreeId?: string
    spawnIntent?: unknown
    resumeOrigin?: unknown
    resumeProviderSession?: unknown
  },
  result: { isReattach?: boolean }
): void {
  const { launchAgent: agent, command } = spawn
  if (
    !agent ||
    !command ||
    result.isReattach ||
    spawn.resumeOrigin !== undefined ||
    spawn.resumeProviderSession !== undefined ||
    isRestoreSpawnIntent(spawn.spawnIntent)
  ) {
    return
  }
  const picks = readLaunchCommandPicks(agent, command)
  const route = routeAgentLaunch(rules, agent, 'terminal', picks)
  if (!route) {
    return
  }
  const ran = picks.model
    ? { ...picks, source: route.source }
    : { ...picks, source: 'unrouted' as const }
  recordAgentLaunchRoute({
    ...ran,
    agent,
    surface: 'terminal',
    ruleId: route.ruleId,
    ...(spawn.worktreeId ? { workspace: spawn.worktreeId } : {})
  })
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
