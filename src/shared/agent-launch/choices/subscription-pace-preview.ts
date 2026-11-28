/** Selected quota-axi 0.1.53 provider row plus report clock; display only, never persisted here. */
export type SubscriptionPaceObservation = {
  generatedAt: string
  provider: {
    provider: 'claude' | 'codex'
    accountKey: string
    source: string
    state: { status: string; stale: boolean; refreshedAt?: string }
    windows: {
      id: string
      kind: string
      resetsAt?: string
      percentUsed?: number
      pace?: {
        status: string
        reason?: string
        elapsedPercent?: number
        burnMultiple?: number
        reservePercentPoints?: number
        cycleBasis?: string
        cycleSeconds?: number
      }
    }[]
  }
}

export function subscriptionPacePreview(
  observation: SubscriptionPaceObservation,
  binding: {
    provider: 'claude' | 'codex'
    accountKey: string
    accountVerified: boolean
    clockVerified: boolean
  }
) {
  const { provider, generatedAt } = observation
  const windows = provider.windows.filter(
    ({ id, kind }) =>
      kind === 'weekly' && id === (provider.provider === 'claude' ? 'seven_day' : 'weekly')
  )
  const window = windows.length === 1 ? windows[0] : undefined
  const validTime = (value: string | undefined) =>
    Boolean(value) && Number.isFinite(Date.parse(value ?? ''))
  const inRange = (value: number | undefined, min: number, max: number) =>
    value !== undefined && Number.isFinite(value) && value >= min && value <= max
  const unusableReason = () => {
    if (
      !binding.accountVerified ||
      binding.provider !== provider.provider ||
      binding.accountKey !== provider.accountKey
    ) {
      return 'unverified_account'
    }
    if (
      !binding.clockVerified ||
      !validTime(generatedAt) ||
      !validTime(provider.state.refreshedAt) ||
      Date.parse(provider.state.refreshedAt ?? '') > Date.parse(generatedAt)
    ) {
      return 'unverified_clock'
    }
    if (provider.state.stale || provider.state.status === 'stale') {
      return 'stale'
    }
    if (provider.state.status !== 'fresh') {
      return 'source_unavailable'
    }
    if (windows.length > 1) {
      return 'ambiguous_window'
    }
    if (!window) {
      return 'missing_window'
    }
    if (!validTime(window.resetsAt)) {
      return 'missing_cycle'
    }
    if (Date.parse(window.resetsAt ?? '') <= Date.parse(generatedAt)) {
      return 'expired_reset'
    }
    const pace = window.pace
    if (!pace) {
      return 'missing_pace'
    }
    if (pace.status === 'unknown') {
      return pace.reason ?? 'unknown'
    }
    if (!inRange(window.percentUsed, 0, 100)) {
      return 'invalid_usage'
    }
    if (pace.elapsedPercent === 0) {
      return 'cycle_start'
    }
    if (
      !['ahead', 'on_pace', 'behind'].includes(pace.status) ||
      !inRange(pace.elapsedPercent, 0, 100) ||
      !inRange(pace.burnMultiple, 0, Number.MAX_VALUE) ||
      !Number.isFinite(pace.reservePercentPoints)
    ) {
      return 'missing_pace'
    }
    return undefined
  }
  const reason = unusableReason()
  return { window, reason, factor: reason ? undefined : window?.pace?.burnMultiple }
}
