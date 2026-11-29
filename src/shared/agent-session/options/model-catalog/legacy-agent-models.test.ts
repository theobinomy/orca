import { expect, it } from 'vitest'
import { latestAgentModels } from './legacy-agent-models'

const advertised = [
  'gpt-6.2-sol',
  'gpt-6.2-astra',
  'gpt-6.1-terra',
  'gpt-6.1-sol',
  'gpt-6-astra',
  'gpt-6-sol',
  'gpt-6-luna',
  'gpt-5.6-sol',
  'gpt-5.6-terra',
  'gpt-5.6-luna'
].map((id) => ({ id }))

it('offers the newest advertised model per family and keeps a superseded saved one', () => {
  const ids = (saved?: string) => latestAgentModels('codex', advertised, saved).map(({ id }) => id)
  const latest = ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra', 'gpt-6-luna']
  expect(ids()).toEqual(latest)
  expect(ids('gpt-5.6-sol')).toEqual([...latest, 'gpt-5.6-sol'])
})
