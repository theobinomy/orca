import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { readInjectedAgentSessionId } from '../../shared/agent-session/lifecycle/launch/agent-session-caller-env'
import type { AgentLaunchRule } from '../../shared/agent-launch/rules/agent-launch-rules'
import { getOptionalStringFlag, getPresentStringFlag } from '../arguments/flags'
import { findBot, callBots } from '../bots/bot'
import type { CommandHandler } from '../dispatch/dispatch'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'

type RulesResult = { rules: AgentLaunchRule[] }

type LoggedLaunch = {
  at: string
  agent: string
  surface: string
  ruleId?: string
  source: string
  model?: string
  effort?: string
  sessionId?: string
}

const modelLine = (model?: string, effort?: string): string =>
  [model ?? 'default model', effort].filter(Boolean).join(' ')

function describeSource({ source, ruleId }: LoggedLaunch): string {
  return source === 'rule'
    ? `rule ${ruleId}`
    : source === 'override'
      ? `override of ${ruleId}`
      : source === 'kept'
        ? 'existing conversation, model kept'
        : `not routed: the command named no model for ${ruleId}`
}

function formatRules({ rules }: RulesResult): string {
  return rules.length
    ? rules
        .map(
          (rule) =>
            `${rule.id}: ${rule.match.agent ?? 'any agent'}, ${rule.match.surface ?? 'any launch'} -> ${modelLine(rule.model, rule.effort)}`
        )
        .join('\n')
    : 'No launch rules: launches use the host defaults.'
}

async function readRulesFile(path: string): Promise<unknown> {
  try {
    const parsed: unknown = JSON.parse(await readFile(resolve(path), 'utf8'))
    // The host validates the rules; this only unwraps the printed form.
    return typeof parsed === 'object' && parsed && 'rules' in parsed ? parsed.rules : parsed
  } catch (error) {
    throw new RuntimeClientError(
      'invalid_argument',
      `Could not read rules from ${path}: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}

export const AGENT_LAUNCH_RULE_HANDLERS: Record<string, CommandHandler> = {
  'agent rules': async ({ client, json }) => {
    printResult(await client.call<RulesResult>('agentLaunchRules.get'), json, formatRules)
  },
  'agent rules set': async ({ flags, client, json }) => {
    const file = getOptionalStringFlag(flags, 'file')
    if (Boolean(file) === flags.has('reset')) {
      throw new RuntimeClientError('invalid_argument', 'Pass exactly one of --file or --reset.')
    }
    const rules = file ? await readRulesFile(file) : null
    printResult(
      await client.call<RulesResult>('agentLaunchRules.set', { rules }),
      json,
      formatRules
    )
  },
  'agent rules log': async ({ flags, client, json }) => {
    const limit = getOptionalStringFlag(flags, 'limit')
    const result = await client.call<{ launches: LoggedLaunch[] }>(
      'agentLaunchRules.log',
      limit ? { limit: Number(limit) } : {}
    )
    printResult(result, json, ({ launches }) =>
      launches.length
        ? launches
            .map(
              (entry) =>
                `${entry.at} ${entry.agent} ${entry.surface} -> ${modelLine(entry.model, entry.effort)} (${describeSource(entry)})${entry.sessionId ? ` ${entry.sessionId}` : ''}`
            )
            .join('\n')
        : 'No routed launches recorded.'
    )
  },
  'chat model': async ({ flags, client, json }) => {
    const model = getPresentStringFlag(flags, 'model')
    const effort = getPresentStringFlag(flags, 'effort')
    // An empty --session must not fall back to this chat; the injected id is local-only.
    const sessionId =
      getPresentStringFlag(flags, 'session') ??
      (client.isRemote ? undefined : readInjectedAgentSessionId())
    if (!sessionId || (!model && !effort)) {
      throw new RuntimeClientError(
        'invalid_argument',
        sessionId ? 'Pass --model or --effort.' : 'Missing required --session.'
      )
    }
    const result = await client.call<{ options: Record<string, string> }>(
      'agentLaunchRules.setChatModel',
      { sessionId, ...(model ? { model } : {}), ...(effort ? { effort } : {}) }
    )
    printResult(
      result,
      json,
      ({ options }) =>
        `Chat now uses ${modelLine(options.model, options.effort)} from its next turn.`
    )
  },
  'bot model': async ({ flags, client, json }) => {
    const selector = getOptionalStringFlag(flags, 'bot')
    if (!selector) {
      throw new RuntimeClientError('invalid_argument', 'Missing required --bot.')
    }
    const model = getPresentStringFlag(flags, 'model')
    const effort = getPresentStringFlag(flags, 'effort')
    const clear = flags.has('clear')
    if (clear && (model || effort)) {
      throw new RuntimeClientError('invalid_argument', '--clear takes no --model or --effort.')
    }
    const bot = await findBot(client, selector)
    // Another model starts its options afresh, so an old effort never follows it.
    const kept = model && model !== bot.launch?.model ? {} : bot.launch?.options
    const options = { ...kept, ...(effort ? { effort } : {}) }
    const nextModel = model ?? bot.launch?.model
    if (clear || model || effort) {
      await callBots(client, 'bots.update', {
        botId: bot.id,
        updates: {
          launch: clear
            ? null
            : {
                ...(nextModel ? { model: nextModel } : {}),
                ...(Object.keys(options).length ? { options } : {})
              }
        }
      })
    }
    const { result, ...response } = await callBots<{
      bots: { id: string; launch?: { model?: string; options?: Record<string, string> } }[]
    }>(client, 'bots.list')
    const launch = result.bots.find((entry) => entry.id === bot.id)?.launch
    printResult({ ...response, result: { bot: bot.name, launch: launch ?? null } }, json, () =>
      launch
        ? `${bot.name} has saved ${modelLine(launch.model, launch.options?.effort)}; a matching launch rule outranks it.`
        : `${bot.name} has no saved pick.`
    )
  }
}
