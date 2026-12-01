# Sub-bots Tabs

Lists this host's bots and opens a bot's home when its tab is selected. The owner can supply a child-id to parent-id object in this plugin's private `sub-bots.parents` storage; without one, each bot is a separate root. This example does not create relationships or modify bot records. Refresh after changing the map or bot list.

Requires host API 1.11, `bots:read`, `storage:own`, and the existing `workspace:write` navigation capability.

The example uses a trusted worker for `workspace:write`, as Orca's existing navigation methods do.
