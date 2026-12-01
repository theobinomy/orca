import { atom, Button, EmptyState, host, plugin, read, set, Stack, Tab, Tabs, Text } from 'orca'
import { groupUnderParents, PARENTS_KEY, type BotSummary } from './bots'

const bots = atom<BotSummary[]>([])
const parents = atom<Record<string, string>>({})
const error = atom('')

async function refresh(): Promise<void> {
  try {
    const [listing, saved] = await Promise.all([
      host.call('bots.list'),
      host.call('storage.get', { key: PARENTS_KEY })
    ])
    const value = saved.value
    const map: Record<string, string> = {}
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [child, parent] of Object.entries(value)) {
        if (typeof parent === 'string') {
          map[child] = parent
        }
      }
    }
    set(parents, map)
    set(bots, listing.bots)
    set(error, '')
  } catch {
    set(error, 'Could not load bots. Check the plugin permissions and try again.')
  }
}

export function setup(): void {
  void refresh()
}

export default function Panel() {
  const listing = read(bots)
  return (
    <Stack gap="md">
      <Button icon="refresh" onPress={refresh}>
        Refresh
      </Button>
      {read(error) ? <Text tone="danger">{read(error)}</Text> : null}
      {listing.length === 0 ? <EmptyState icon="bot" title="No bots yet" /> : null}
      {groupUnderParents(listing, read(parents)).map(({ root, children }) => (
        <Tabs
          key={root.id}
          label={`${root.name} bots`}
          defaultValue={root.id}
          onChange={(botId) => {
            void plugin
              .request('bots.open', { botId })
              .catch(() => set(error, 'Could not open that bot.'))
          }}
        >
          <Tab value={root.id} label={root.name} />
          {children.map((child) => (
            <Tab key={child.id} value={child.id} label={child.name} />
          ))}
        </Tabs>
      ))}
    </Stack>
  )
}
