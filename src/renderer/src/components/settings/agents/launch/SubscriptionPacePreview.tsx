import { useTranslate } from '@/i18n/use-translate'
import { getIntlLocale } from '@/i18n/i18n'
import {
  subscriptionPacePreview,
  type SubscriptionPaceObservation
} from '../../../../../../shared/agent-launch/choices/subscription-pace-preview'

export function SubscriptionPacePreview({
  observation,
  binding
}: {
  observation?: SubscriptionPaceObservation
  binding?: Parameters<typeof subscriptionPacePreview>[1]
}): React.JSX.Element {
  const t = useTranslate()
  const preview = observation && binding ? subscriptionPacePreview(observation, binding) : undefined
  const window = preview?.window
  return (
    <div className="space-y-1 break-words">
      <p className="font-medium text-foreground">
        {t('settings.agents.models.pace', 'Weekly subscription pace')}
      </p>
      {observation ? (
        <>
          <p>
            {observation.provider.provider} · {observation.provider.accountKey}
          </p>
          {preview?.factor !== undefined ? (
            <>
              <p>
                {t(
                  'settings.agents.models.paceComparison',
                  '{{used}}% allowance used · {{elapsed}}% of window elapsed',
                  { used: window?.percentUsed, elapsed: window?.pace?.elapsedPercent }
                )}
              </p>
              <p>
                {t('settings.agents.models.paceFactor', 'Burn factor {{factor}}× · {{status}}', {
                  factor: preview.factor,
                  status: window?.pace?.status
                })}
              </p>
              <p>
                {t(
                  'settings.agents.models.paceReserve',
                  'Reserve {{reserve}} percentage points · advisory pace distance',
                  {
                    reserve: new Intl.NumberFormat(getIntlLocale(), {
                      signDisplay: 'always'
                    }).format(window?.pace?.reservePercentPoints ?? 0)
                  }
                )}
              </p>
            </>
          ) : (
            <p>
              {t('settings.agents.models.paceUnusable', 'No usable pace factor · {{reason}}', {
                reason: preview?.reason ?? 'unverified_account'
              })}
            </p>
          )}
          {window?.resetsAt ? (
            <p>
              {t('settings.agents.models.paceReset', 'Resets {{reset}}', {
                reset: window.resetsAt
              })}
            </p>
          ) : null}
          <p>
            {t('settings.agents.models.paceSource', 'Cached source {{source}} · {{status}}', {
              source: observation.provider.source,
              status: observation.provider.state.status
            })}
          </p>
          <p>
            {t('settings.agents.models.paceObserved', 'Underlying observation {{observed}}', {
              observed:
                observation.provider.state.refreshedAt ??
                t('settings.agents.models.unknownTime', 'unknown')
            })}
          </p>
          <p>
            {t('settings.agents.models.paceReport', 'Report clock {{generatedAt}}', {
              generatedAt: observation.generatedAt
            })}
          </p>
        </>
      ) : (
        <p>
          {t(
            'settings.agents.models.paceUnavailable',
            'Unavailable · no verified subscription window is connected to this preview.'
          )}
        </p>
      )}
    </div>
  )
}
