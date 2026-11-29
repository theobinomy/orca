import { DEFAULT_AGENT_LAUNCH_RULES } from '../../../../../../shared/agent-launch/rules/agent-launch-rules'
import { SubscriptionPacePreview } from './SubscriptionPacePreview'
import { useState } from 'react'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { AgentModelDefaultsSettingsView } from './AgentModelDefaultsSettings'
import {
  agentLaunchSettingsMutationUpdates,
  projectAgentLaunchSettings
} from '../../../../../../shared/agent-launch/choices/agent-launch-settings'
import type { AgentLaunchSettingsSource } from '../../../../../../shared/agent-launch/choices/agent-launch-settings'
import type { TuiAgent } from '../../../../../../shared/agent-launch/catalog/tui-agent'
import type { AgentSessionModelCatalogResult } from '../../../../../../shared/agent-session/agent-session-wire'

const catalog: AgentSessionModelCatalogResult = {
  origin: 'probe',
  fetchedAt: 1795900000000,
  models: [
    {
      id: 'gpt-6.2-sol',
      label: 'GPT-6.2-Sol',
      isDefault: false,
      efforts: [
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' }
      ]
    },
    {
      id: 'gpt-6.2-astra',
      label: 'GPT-6.2-Astra',
      isDefault: false,
      efforts: [
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' }
      ]
    },
    {
      id: 'gpt-6.1-terra',
      label: 'GPT-6.1 Terra',
      isDefault: false,
      efforts: [
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' }
      ]
    },
    {
      id: 'gpt-6-luna',
      label: 'GPT-6-Luna',
      isDefault: false,
      efforts: [{ value: 'low', label: 'Low' }]
    },
    {
      id: 'gpt-6.1-sol',
      label: 'GPT-6.1-Sol',
      isDefault: false,
      efforts: [
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' }
      ]
    }
  ]
}

function IsolatedDefaults({
  customCommand = false,
  saved = false,
  pace,
  unsupportedEffort = false
}: {
  customCommand?: boolean
  saved?: boolean
  pace?: 'cached' | 'stale' | 'expired' | 'zero' | 'unverified'
  unsupportedEffort?: boolean
}) {
  const [agent, setAgent] = useState<TuiAgent>('codex')
  const [source, setSource] = useState<AgentLaunchSettingsSource>({
    agentPermissionDefault: 'own',
    agentLaunchRules: DEFAULT_AGENT_LAUNCH_RULES,
    agentLaunchChoices: saved
      ? {
          codex: {
            model: unsupportedEffort ? 'gpt-6-luna' : 'gpt-6.2-sol',
            options: { effort: 'high' }
          }
        }
      : {},
    agentCmdOverrides: customCommand ? { codex: 'company-codex --model private' } : {},
    agentDefaultArgs: {}
  })
  return (
    <div className="settings-view-shell p-5">
      <AgentModelDefaultsSettingsView
        agent={agent}
        onAgentChange={setAgent}
        settings={projectAgentLaunchSettings(source, 'linux')}
        agents={[{ id: 'codex', label: 'Codex' }]}
        hostName={customCommand ? 'Build host' : 'This computer'}
        catalog={catalog}
        usesSeedModels={false}
        subscriptionPace={
          pace ? (
            <SubscriptionPacePreview
              observation={{
                generatedAt: '2001-01-04T12:00:00Z',
                provider: {
                  provider: 'codex',
                  accountKey: 'fixture-account-A',
                  source: 'hypothetical quota-axi fixture',
                  state: {
                    status: pace === 'stale' ? 'stale' : 'fresh',
                    stale: pace === 'stale',
                    refreshedAt: '2001-01-04T12:00:00Z'
                  },
                  windows: [
                    {
                      id: 'weekly',
                      kind: 'weekly',
                      percentUsed: 75,
                      resetsAt:
                        pace === 'expired' ? '2001-01-04T12:00:00Z' : '2001-01-08T00:00:00Z',
                      pace: {
                        status: 'ahead',
                        elapsedPercent: pace === 'zero' ? 0 : 50,
                        burnMultiple: 1.5,
                        reservePercentPoints: -25,
                        cycleBasis: 'window_seconds',
                        cycleSeconds: 604800
                      }
                    }
                  ]
                }
              }}
              binding={{
                provider: 'codex',
                accountKey: 'fixture-account-A',
                accountVerified: pace !== 'unverified',
                clockVerified: true
              }}
            />
          ) : undefined
        }
        mutate={async (mutation) =>
          setSource((current) => ({
            ...current,
            ...agentLaunchSettingsMutationUpdates(current, mutation, 'linux')
          }))
        }
      />
    </div>
  )
}

const paint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
async function chooseModel(frame: HTMLElement) {
  const model = frame.querySelector<HTMLButtonElement>('button[aria-label^="Model:"]')
  if (!model) {
    throw new Error('Missing model picker')
  }
  model.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  await paint()
  const option = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')).find(
    (row) => row.textContent?.trim() === 'GPT-6.2-Sol'
  )
  if (!option) {
    throw new Error('Missing fixture model')
  }
  option.click()
  await paint()
  await paint()
  if (!frame.textContent?.includes('gpt-6.2-sol')) {
    throw new Error('Future model preview did not update')
  }
}

export const desktop = defineFixture({
  width: 720,
  render: () => <IsolatedDefaults saved pace="cached" />
})
export const mobile = defineFixture({ width: 390, render: () => <IsolatedDefaults saved /> })
export const stalePace = defineFixture({
  width: 390,
  render: () => <IsolatedDefaults saved pace="stale" />
})
export const expiredPace = defineFixture({
  width: 390,
  render: () => <IsolatedDefaults saved pace="expired" />
})
export const zeroElapsedPace = defineFixture({
  width: 390,
  render: () => <IsolatedDefaults saved pace="zero" />
})
export const unverifiedAccountPace = defineFixture({
  width: 390,
  render: () => <IsolatedDefaults saved pace="unverified" />
})
export const unknown = defineFixture({
  width: 390,
  render: () => <IsolatedDefaults customCommand />
})
export const saveModel = defineFixture({
  width: 720,
  render: () => <IsolatedDefaults />,
  interact: chooseModel
})
export const saveEffort = defineFixture({
  width: 720,
  render: () => <IsolatedDefaults />,
  interact: async (frame) => {
    await chooseModel(frame)
    const effort = frame.querySelector<HTMLButtonElement>('button[aria-label^="Reasoning effort:"]')
    if (!effort) {
      throw new Error('Missing effort picker')
    }
    effort.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
    await paint()
    const option = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')
    ).find((row) => row.textContent?.trim() === 'High')
    if (!option) {
      throw new Error('Missing fixture effort')
    }
    option.click()
    await paint()
    await paint()
    if (!frame.textContent?.includes('gpt-6.2-sol · high')) {
      throw new Error('Future effort preview did not update')
    }
  }
})
export const unsupported = defineFixture({
  width: 390,
  render: () => <IsolatedDefaults saved unsupportedEffort />
})
export const reset = defineFixture({
  width: 390,
  render: () => <IsolatedDefaults saved />,
  interact: async (frame) => {
    const reset = Array.from(frame.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Reset model & effort')
    )
    if (!reset) {
      throw new Error('Missing reset control')
    }
    reset.click()
    await paint()
    await paint()
    if (frame.textContent?.includes('gpt-6.2-sol')) {
      throw new Error('Reset left a stale future model preview')
    }
  }
})
