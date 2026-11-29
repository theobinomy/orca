import { expect, it } from 'vitest'
import { DEFAULT_AGENT_LAUNCH_RULES } from '../../../agent-launch/rules/agent-launch-rules'
import { resolveAgentStartupPlanInputs } from '../../../agent-launch/startup/agent-startup-plan-inputs'
import { projectSourceControlActionLaunch } from './source-control-action-launch-preferences'
import { sourceControlActionRecipeEntry } from './source-control-action-selection'
import type { SourceControlActionRecipe } from './source-control-ai-actions'

const recipe = (model: string): SourceControlActionRecipe => ({
  agentId: 'codex',
  agentArgs: '--search',
  launchPreferences: { agentId: 'codex', model, options: { effort: 'max' } }
})
const saved = recipe('gpt-6-luna')
const rules = DEFAULT_AGENT_LAUNCH_RULES
const settings = { agentLaunchRules: rules, agentPermissionDefault: 'own' as const }

function launch(
  submitted: SourceControlActionRecipe,
  extra: { savedRecipe?: SourceControlActionRecipe; launchRules?: typeof rules } = {
    launchRules: rules
  }
) {
  return projectSourceControlActionLaunch(submitted, 'codex', {
    renderedPrompt: 'fix it',
    ...(extra.launchRules ? { launchRules: extra.launchRules } : {}),
    ...(extra.savedRecipe ? { savedRecipe: sourceControlActionRecipeEntry(extra.savedRecipe) } : {})
  })
}

const runs = (projection: ReturnType<typeof launch>) =>
  resolveAgentStartupPlanInputs({
    agent: 'codex',
    settings,
    platform: 'linux',
    isRemote: false,
    shell: undefined,
    ...(projection.sessionOptions ? { sessionOptions: projection.sessionOptions } : {})
  }).sessionOptions

it('replaces a saved action model with the rule, from a saved start or an untouched dialog', () => {
  for (const projection of [
    launch(saved),
    launch(saved, { savedRecipe: saved, launchRules: rules })
  ]) {
    expect(projection.sessionOptions ?? {}).not.toHaveProperty('model')
    expect(projection.sessionOptions ?? {}).not.toHaveProperty('effort')
    expect(projection.chatSessionOptions ?? {}).not.toHaveProperty('model')
    expect(runs(projection)).toMatchObject({ model: 'gpt-6.1-terra', effort: 'high' })
  }
})

it('keeps a model changed for this launch, without the saved effort', () => {
  const projection = launch(recipe('gpt-6.2-astra'), { savedRecipe: saved, launchRules: rules })
  expect(runs(projection)).toEqual({ model: 'gpt-6.2-astra' })
})

it('keeps the saved pick where no rule applies', () => {
  expect(launch(saved, {}).sessionOptions).toMatchObject({ model: 'gpt-6-luna', effort: 'max' })
})

it('drops saved model flags from action arguments and keeps the others', () => {
  const projection = launch({
    agentId: 'codex',
    agentArgs: '--model gpt-5.5 --search -c model_reasoning_effort=low'
  })
  expect(JSON.stringify(projection)).not.toMatch(/gpt-5\.5|effort=low|"effort":"low"/)
  expect(projection.actionAgentArgs).toContain('--search')
})
