export type BotSummary = { id: string; name: string; agent: string }
export type BotTree = { root: BotSummary; children: BotSummary[] }
export const PARENTS_KEY = 'sub-bots.parents'

export function groupUnderParents(bots: BotSummary[], parents: Record<string, string>): BotTree[] {
  const byId = new Map(bots.map((bot) => [bot.id, bot]))
  return bots
    .filter((bot) => !parents[bot.id] || !byId.has(parents[bot.id]))
    .map((root) => ({
      root,
      children: bots.filter((bot) => parents[bot.id] === root.id && bot.id !== root.id)
    }))
}
