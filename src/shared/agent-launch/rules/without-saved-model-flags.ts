import { analyzeAgentChoiceArgs } from '../choices/agent-choice-args'
import type { TuiAgent } from '../catalog/tui-agent'

export const ROUTED_LAUNCH_KEYS = ['model', 'effort'] as const
export type RoutedLaunchKey = (typeof ROUTED_LAUNCH_KEYS)[number]

/** Saved arguments without the named flags, whatever value each carries. */
export function withoutModelFlags(
  agent: TuiAgent,
  args: string,
  keys: readonly RoutedLaunchKey[] = ROUTED_LAUNCH_KEYS
): string {
  const spans = analyzeAgentChoiceArgs(agent, args)
    .occurrences.filter(({ key }) => keys.some((dropped) => dropped === key))
    .sort((left, right) => right.start - left.start)
  return spans
    .reduce(
      (text, { start, end }) => `${text.slice(0, start).trimEnd()} ${text.slice(end).trimStart()}`,
      args
    )
    .trim()
}
