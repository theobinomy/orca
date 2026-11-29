import { useState, type ReactNode } from 'react'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type {
  AgentLaunchSettings,
  AgentLaunchSettingsMutation
} from '../../../../../../shared/agent-launch/choices/agent-launch-settings'
import type { AgentSessionModelCatalogResult } from '../../../../../../shared/agent-session/agent-session-wire'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import { agentModelDefaultsPreview } from '../../../../../../shared/agent-launch/choices/agent-model-defaults-preview'
import { AgentChoiceFields } from '@/components/agent/launch-settings/AgentChoiceControls'
import { useAgentSettingsModelCatalog } from '@/components/agent/launch-settings/use-agent-settings-model-catalog'
import { useAgentLaunchFieldWrite } from '@/components/agent/launch-settings/use-agent-launch-field-write'
import { AgentChoiceMenu } from '@/components/agent/launch-settings/AgentChoiceMenu'
import { SettingsGroup } from '../../section-layout/SettingsGroup'
import { Button } from '../../../ui/button'
import { SubscriptionPacePreview } from './SubscriptionPacePreview'
import { useTranslate } from '@/i18n/use-translate'
import { getAgentSessionOptionLaunchCatalog } from '../../../../../../shared/agent-session/options/agent-session-option-catalog'
import type { AgentDetectionTarget } from '@/lib/agent-session/launch/inventory/useDetectedAgents'

type ModelDefaultsProps = {
  settings: AgentLaunchSettings
  agents: readonly { id: TuiAgent; label: string }[]
  hostName: string
  mutate: (mutation: AgentLaunchSettingsMutation) => Promise<void>
}

export function AgentModelDefaultsSettings({
  detectionTarget,
  ...props
}: ModelDefaultsProps & {
  detectionTarget: AgentDetectionTarget
}): React.JSX.Element | null {
  const [selected, setSelected] = useState<TuiAgent | null>(null)
  const agents = props.agents.filter(({ id }) => getAgentSessionOptionLaunchCatalog(id))
  const agent = agents.find(({ id }) => id === selected)?.id ?? agents[0]?.id
  if (!agent) {
    return null
  }
  return (
    <HostModelDefaults
      key={agent}
      {...props}
      agents={agents}
      agent={agent}
      onAgentChange={setSelected}
      catalogTarget={
        detectionTarget.kind === 'ssh'
          ? null
          : detectionTarget.kind === 'runtime'
            ? { kind: 'environment', environmentId: detectionTarget.environmentId }
            : { kind: 'local' }
      }
    />
  )
}

function HostModelDefaults({
  catalogTarget,
  ...props
}: ModelDefaultsProps & {
  agent: TuiAgent
  onAgentChange: (agent: TuiAgent) => void
  catalogTarget: RuntimeClientTarget | null
}) {
  const { catalog, usesSeedModels } = useAgentSettingsModelCatalog(props.agent, catalogTarget)
  return (
    <AgentModelDefaultsSettingsView {...props} catalog={catalog} usesSeedModels={usesSeedModels} />
  )
}

export function AgentModelDefaultsSettingsView({
  settings,
  agents,
  hostName,
  mutate,
  agent,
  onAgentChange,
  catalog,
  usesSeedModels,
  subscriptionPace
}: ModelDefaultsProps & {
  agent: TuiAgent
  onAgentChange: (agent: TuiAgent) => void
  catalog?: AgentSessionModelCatalogResult
  usesSeedModels: boolean
  subscriptionPace?: ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  const { pending, write } = useAgentLaunchFieldWrite()
  const preview = agentModelDefaultsPreview(agent, settings, 'posix')
  const choices = settings.agentChoices?.defaults[agent]
  const launchRules = (settings.launchRules ?? []).filter(
    ({ match }) => match.agent === undefined || match.agent === agent
  )
  const listedModel =
    catalog?.origin !== 'unknown'
      ? catalog?.models.find(({ id }) => id === choices?.model)
      : undefined
  const unsupportedEffort =
    choices?.options?.effort &&
    listedModel &&
    listedModel.effortsKnown !== false &&
    !listedModel.efforts.some(({ value }) => value === choices.options?.effort)
  const providerDefault = t(
    'settings.agents.models.providerDefault',
    'Provider default · unknown until launch'
  )
  const reset = () =>
    write('reset', () =>
      mutate({
        type: 'launch-choices',
        agent,
        patch: { model: null, options: { effort: null } }
      })
    )
  return (
    <SettingsGroup
      id="agents-models-effort"
      title={t('settings.agents.models.title', 'Models & effort')}
      description={t(
        'settings.agents.models.description',
        'Defaults for future eligible launches on {{host}}.',
        { host: hostName }
      )}
    >
      <div data-settings-row className="space-y-3 py-3">
        <AgentChoiceMenu
          label={t('settings.agents.models.agent', 'Agent')}
          value={agent}
          choices={agents.map(({ id, label }) => ({ value: id, label }))}
          row
          disabled={pending}
          onChange={(value) => {
            const picked = agents.find(({ id }) => id === value)
            if (picked) {
              onAgentChange(picked.id)
            }
          }}
        />
        <AgentChoiceFields
          agent={agent}
          value={choices}
          disabled={pending}
          layout="rows"
          optionIds={['effort']}
          liveCatalog={catalog}
          usesSeedModels={usesSeedModels}
          latestModelsOnly
          onSelect={(patch) =>
            write(JSON.stringify(patch), () => mutate({ type: 'launch-choices', agent, patch }))
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {t('settings.agents.models.host', 'Settings from {{host}}', { host: hostName })}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={pending || (!choices?.model && !choices?.options?.effort)}
            onClick={reset}
          >
            {t('settings.agents.models.reset', 'Reset model & effort')}
          </Button>
        </div>
      </div>
      <div
        data-settings-row
        className="space-y-2 py-3 text-xs text-muted-foreground"
        aria-live="polite"
      >
        <p className="font-medium text-foreground">
          {t('settings.agents.models.preview', 'Future launch preview')}
        </p>
        <dl className="grid min-w-0 grid-cols-1 gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-4">
          <dt>{t('settings.agents.models.savedModel', 'Host model default')}</dt>
          <dd className="break-words">{preview.defaults?.model ?? providerDefault}</dd>
          <dt>{t('settings.agents.models.savedEffort', 'Host effort default')}</dt>
          <dd className="break-words">{preview.defaults?.options?.effort ?? providerDefault}</dd>
          <dt>{t('settings.agents.models.terminal', 'Terminal defaults')}</dt>
          <dd className="break-words">
            {preview.terminalUnknown
              ? t(
                  'settings.agents.models.customCommand',
                  'Unknown · custom command or arguments need review'
                )
              : [preview.terminal.model ?? providerDefault, preview.terminal.options?.effort]
                  .filter(Boolean)
                  .join(' · ')}
          </dd>
        </dl>
        {launchRules.length ? (
          <div data-agent-launch-rules className="space-y-1">
            <p className="font-medium text-foreground">
              {t('settings.agents.models.rules', 'Launch rules (used before these defaults)')}
            </p>
            <ol className="list-decimal pl-4">
              {launchRules.map((rule) => (
                <li key={rule.id} className="break-words">
                  {rule.id} ·{' '}
                  {rule.match.surface ?? t('settings.agents.models.anyLaunch', 'any launch')}
                  {' → '}
                  {[rule.model, rule.effort].filter(Boolean).join(' · ')}
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        {unsupportedEffort ? (
          <p>
            {t(
              'settings.agents.models.unsupportedEffort',
              'The saved effort is not offered by this host’s model list. The provider may reject or adapt it; review the selection before launching.'
            )}
          </p>
        ) : null}
        {preview.hasArguments ? (
          <p>
            {t(
              'settings.agents.models.arguments',
              'Agent arguments also contribute to terminal defaults. Review them in the agent row below.'
            )}
          </p>
        ) : null}
        {subscriptionPace ?? <SubscriptionPacePreview />}
        <p>
          {t(
            'settings.agents.models.overrides',
            'Explicit task, bot and automation choices keep their precedence. New chats can inherit remembered picks where no host default is set.'
          )}
        </p>
        <p>
          {t(
            'settings.agents.models.timing',
            'Existing sessions and accepted queued inputs keep their choices. Active runs and retries are not updated.'
          )}
        </p>
        <p>
          {t(
            'settings.agents.models.admission',
            'Choosing defaults does not approve a launch or verify spending limits. Launch admission is separate.'
          )}
        </p>
      </div>
    </SettingsGroup>
  )
}
