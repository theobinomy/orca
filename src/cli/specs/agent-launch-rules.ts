import type { CommandSpec } from '../discovery/command-spec'
import { CLI_GLOBAL_FLAGS as GLOBAL_FLAGS } from '../../shared/cli/cli-argument-boundary'

const RULE_NOTES = [
  'Rules route the model and effort of fresh launches on this host. The first rule whose `match` fits wins. A model or effort named for one launch beats the rules; the rules beat saved bot and chat picks, which beat the defaults. Running turns, resumed and forked conversations keep theirs.'
]

export const AGENT_LAUNCH_RULE_COMMAND_SPECS: CommandSpec[] = [
  {
    path: ['agent', 'rules'],
    summary: 'Show the launch model/effort routing rules',
    usage: 'orca agent rules [--json]',
    allowedFlags: [...GLOBAL_FLAGS],
    notes: RULE_NOTES,
    examples: ['orca agent rules --json']
  },
  {
    path: ['agent', 'rules', 'set'],
    summary: 'Replace the launch routing rules from a JSON file, or restore the predefined ones',
    usage: 'orca agent rules set (--file <path> | --reset) [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'file', 'reset'],
    notes: [
      ...RULE_NOTES,
      'The file is a JSON array, or {"rules": [...]} as `orca agent rules --json` prints under result. Each rule: {"id": "...", "match": {"agent": "codex", "surface": "bot-home" | "chat" | "terminal"}, "model": "...", "effort": "..."}; both match keys are optional. An empty array turns routing off.'
    ],
    examples: ['orca agent rules set --file rules.json', 'orca agent rules set --reset']
  },
  {
    path: ['agent', 'rules', 'log'],
    summary: 'List which rule picked each recent launch, newest last',
    usage: 'orca agent rules log [--limit <count>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'limit'],
    notes: [
      '`override`: the launch ran another model or effort than the rule. `kept`: an existing conversation was opened and keeps its model. `unrouted`: the terminal command named no model.'
    ],
    examples: ['orca agent rules log --limit 50 --json']
  },
  {
    path: ['chat', 'model'],
    summary: "Set one chat's model or effort, from its next turn",
    usage: 'orca chat model [--session <id>] [--model <id>] [--effort <level>] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'session', 'model', 'effort'],
    notes: [
      '--session takes the chat session id `orca agent launch` prints. Run inside a chat, it defaults to that chat; with --environment it is required.'
    ],
    examples: ['orca chat model --session <sessionId> --model gpt-6.2-sol --effort medium']
  },
  {
    path: ['bot', 'model'],
    summary: "Set or clear a bot's saved model and effort, used where no launch rule matches",
    usage: 'orca bot model --bot <name> [--model <id>] [--effort <level>] [--clear] [--json]',
    allowedFlags: [...GLOBAL_FLAGS, 'bot', 'model', 'effort', 'clear'],
    notes: [
      "Applies to the bot's new conversations; open ones keep theirs. With no --model, --effort or --clear it shows the current pick."
    ],
    examples: [
      'orca bot model --bot ranger --model gpt-6.2-sol --effort medium',
      'orca bot model --bot ranger --clear'
    ]
  }
]
