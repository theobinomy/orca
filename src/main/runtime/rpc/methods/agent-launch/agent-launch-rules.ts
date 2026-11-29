// Headless view and edit of launch routing rules and of one chat's model/effort.
import {
  createStructuredAgentSessionOperationId,
  structuredAgentSessionPayloadFingerprint
} from '../../../../../shared/agent-session/lifecycle/operations/structured-agent-session-mutation'
import { DEFAULT_AGENT_LAUNCH_RULES } from '../../../../../shared/agent-launch/rules/agent-launch-rules'
import {
  AgentLaunchChatPickParams,
  AgentLaunchRulesLogParams,
  AgentLaunchRulesSetParams
} from '../../../../../shared/rpc-contract/agent-launch/agent-launch-rules-params'
import { randomUUID } from 'node:crypto'
import { readAgentLaunchRoutes } from '../../../../agent-launch/agent-launch-route-ledger'
import { defineMethod } from '../../core'
import {
  requireStructuredSessionHost,
  structuredCallerFor
} from '../structured-sessions/creation/structured-agent-session-gate'
import type { OrcaRuntimeService } from '../../../orca-runtime'

function readRules(runtime: OrcaRuntimeService) {
  return { rules: runtime.requireStore().getSettings().agentLaunchRules ?? [] }
}

export const AGENT_LAUNCH_RULES_METHODS = [
  defineMethod({
    name: 'agentLaunchRules.get',
    permission: 'workspace',
    params: null,
    handler: (_params, { runtime }) => readRules(runtime)
  }),
  defineMethod({
    name: 'agentLaunchRules.set',
    permission: 'settings-write',
    params: AgentLaunchRulesSetParams,
    handler: (params, { runtime }) => {
      const store = runtime.requireStore()
      if (!store.updateSettings) {
        throw new Error('runtime_unavailable')
      }
      store.updateSettings(
        { agentLaunchRules: params.rules ?? DEFAULT_AGENT_LAUNCH_RULES },
        { notifyListeners: true }
      )
      return readRules(runtime)
    }
  }),
  defineMethod({
    name: 'agentLaunchRules.log',
    permission: 'workspace',
    params: AgentLaunchRulesLogParams,
    handler: async (params) => ({ launches: await readAgentLaunchRoutes(params.limit ?? 20) })
  }),
  defineMethod({
    // Applies from the chat's next turn, as a pick in its composer does; a running turn is untouched.
    name: 'agentLaunchRules.setChatModel',
    permission: 'workspace',
    params: AgentLaunchChatPickParams,
    handler: async (params, ctx) => {
      const host = requireStructuredSessionHost(ctx, params.sessionId)
      const picks = [
        ['model', params.model],
        ['effort', params.effort]
      ] as const
      let options: Readonly<Record<string, string>> | undefined
      for (const [key, value] of picks) {
        if (value === undefined) {
          continue
        }
        const record = host.deps.store.getRecord(params.sessionId)
        if (!record) {
          throw new Error('agent_session_identity_required')
        }
        const fields = { key, value }
        const result = await host.setOption(structuredCallerFor(ctx), {
          envelope: {
            sessionId: params.sessionId,
            clientOperationId: createStructuredAgentSessionOperationId(randomUUID),
            expectedRuntimeFence: record.lease.runtimeFence,
            payloadFingerprint: structuredAgentSessionPayloadFingerprint({
              method: 'agentSession.setOption',
              sessionId: params.sessionId,
              fields
            })
          },
          ...fields
        })
        if (!result.ok) {
          throw new Error(result.refusal.message)
        }
        options = result.value.options
      }
      return { sessionId: params.sessionId, options: options ?? {} }
    }
  })
]
