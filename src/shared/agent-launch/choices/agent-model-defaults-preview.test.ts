import { expect, it } from 'vitest'
import { agentModelDefaultsPreview } from './agent-model-defaults-preview'
import {
  agentLaunchSettingsMutationUpdates,
  projectAgentLaunchSettings
} from './agent-launch-settings'
import type { AgentLaunchSettingsSource } from './agent-launch-settings'

it('saves and resets future model defaults without replacing other launch fields or prior compiled choices', () => {
  const before: AgentLaunchSettingsSource = {
    agentPermissionDefault: 'own',
    agentLaunchChoices: {
      codex: { model: 'gpt-6-luna', options: { effort: 'low', serviceTier: 'default' } }
    },
    agentDefaultArgs: { codex: '--add-dir workspace' }
  }
  const accepted = agentModelDefaultsPreview(
    'codex',
    projectAgentLaunchSettings(before, 'linux'),
    'posix'
  )
  const saved = {
    ...before,
    ...agentLaunchSettingsMutationUpdates(
      before,
      {
        type: 'launch-choices',
        agent: 'codex',
        patch: { model: 'gpt-6.2-sol', options: { effort: 'high' } }
      },
      'linux'
    )
  }
  expect(
    agentModelDefaultsPreview('codex', projectAgentLaunchSettings(saved, 'linux'), 'posix').applied
  ).toEqual({ model: 'gpt-6.2-sol', effort: 'high' })
  expect(accepted.applied).toEqual({ model: 'gpt-6-luna', effort: 'low', serviceTier: 'default' })
  expect(before.agentLaunchChoices?.codex).toEqual({
    model: 'gpt-6-luna',
    options: { effort: 'low', serviceTier: 'default' }
  })
  const reset = {
    ...saved,
    ...agentLaunchSettingsMutationUpdates(
      saved,
      {
        type: 'launch-choices',
        agent: 'codex',
        patch: { model: null, options: { effort: null } }
      },
      'linux'
    )
  }
  expect(
    agentModelDefaultsPreview('codex', projectAgentLaunchSettings(reset, 'linux'), 'posix').applied
  ).toEqual({})
  expect(reset.agentDefaultArgs?.codex).toBe('--add-dir workspace')
  expect(reset.agentPermissionDefault).toBe('own')
})

it('does not claim a custom command resolves to the saved model', () => {
  const preview = agentModelDefaultsPreview(
    'codex',
    projectAgentLaunchSettings(
      {
        agentPermissionDefault: 'own',
        agentLaunchChoices: { codex: { model: 'gpt-6-luna', options: { effort: 'low' } } },
        agentCmdOverrides: { codex: 'company-codex --model private' }
      },
      'linux'
    ),
    'posix'
  )
  expect(preview.terminalUnknown).toBe(true)
})
