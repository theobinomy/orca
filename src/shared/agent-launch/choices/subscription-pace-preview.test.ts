import { expect, it } from 'vitest'
import {
  subscriptionPacePreview,
  type SubscriptionPaceObservation
} from './subscription-pace-preview'

const observation: SubscriptionPaceObservation = {
  generatedAt: '2001-01-04T12:00:00Z',
  provider: {
    provider: 'codex',
    accountKey: 'fixture-A',
    source: 'fixture',
    state: { status: 'fresh', stale: false, refreshedAt: '2001-01-04T12:00:00Z' },
    windows: [
      {
        id: 'code_review_weekly',
        kind: 'weekly',
        resetsAt: '2001-01-09T00:00:00Z',
        percentUsed: 10,
        pace: { status: 'behind', elapsedPercent: 20, burnMultiple: 0.5, reservePercentPoints: 10 }
      },
      {
        id: 'weekly',
        kind: 'weekly',
        resetsAt: '2001-01-08T00:00:00Z',
        percentUsed: 50.5,
        pace: {
          status: 'on_pace',
          elapsedPercent: 50,
          burnMultiple: 1.01,
          reservePercentPoints: -0.5
        }
      }
    ]
  }
}
const binding = {
  provider: 'codex',
  accountKey: 'fixture-A',
  accountVerified: true,
  clockVerified: true
} as const

it('selects the exact account/window and retains the supplier factor and display deadband without recalculation', () => {
  const preview = subscriptionPacePreview(observation, binding)
  expect(preview.factor).toBe(1.01)
  expect(preview.window?.id).toBe('weekly')
  expect(preview.window?.pace?.status).toBe('on_pace')
  expect(preview.window?.pace?.reservePercentPoints).toBe(-0.5)
  expect(
    subscriptionPacePreview(observation, { ...binding, accountKey: 'other' }).factor
  ).toBeUndefined()
  expect(
    subscriptionPacePreview(observation, { ...binding, provider: 'claude' }).factor
  ).toBeUndefined()
  expect(
    subscriptionPacePreview(observation, { ...binding, accountVerified: false }).factor
  ).toBeUndefined()
  expect(
    subscriptionPacePreview(observation, { ...binding, clockVerified: false }).factor
  ).toBeUndefined()
})

it('withholds factors for stale, reset-expired, ambiguous, missing and zero-elapsed observations', () => {
  const stale = structuredClone(observation)
  stale.provider.state.stale = true
  expect(subscriptionPacePreview(stale, binding).factor).toBeUndefined()
  const expired = structuredClone(observation)
  expired.generatedAt = '2001-01-08T00:00:00Z'
  expect(subscriptionPacePreview(expired, binding).factor).toBeUndefined()
  const duplicate = structuredClone(observation)
  duplicate.provider.windows.push(duplicate.provider.windows[1])
  expect(subscriptionPacePreview(duplicate, binding).factor).toBeUndefined()
  const missing = structuredClone(observation)
  missing.provider.windows = [missing.provider.windows[0]]
  expect(subscriptionPacePreview(missing, binding).factor).toBeUndefined()
  const zero = structuredClone(observation)
  zero.provider.windows[1].pace = {
    ...zero.provider.windows[1].pace,
    status: 'on_pace',
    elapsedPercent: 0
  }
  expect(subscriptionPacePreview(zero, binding).factor).toBeUndefined()
  const absentPace = structuredClone(observation)
  absentPace.provider.windows[1].pace = undefined
  expect(subscriptionPacePreview(absentPace, binding).factor).toBeUndefined()
  const invalidClock = structuredClone(observation)
  invalidClock.provider.state.refreshedAt = 'invalid'
  expect(subscriptionPacePreview(invalidClock, binding).factor).toBeUndefined()
})

it('uses Claude shared seven_day rather than an Opus-only allowance', () => {
  const claude = structuredClone(observation)
  claude.provider.provider = 'claude'
  claude.provider.windows[0].id = 'seven_day_opus'
  claude.provider.windows[0].kind = 'model'
  claude.provider.windows[1].id = 'seven_day'
  const selected = subscriptionPacePreview(claude, { ...binding, provider: 'claude' })
  expect(selected.factor).toBe(1.01)
  expect(selected.window?.id).toBe('seven_day')
  claude.provider.windows = [claude.provider.windows[0]]
  expect(subscriptionPacePreview(claude, { ...binding, provider: 'claude' }).factor).toBeUndefined()
})
