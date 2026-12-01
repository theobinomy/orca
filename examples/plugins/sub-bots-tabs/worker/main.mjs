export default function activate(orca) {
  orca.panels.handle('bots.open', async ({ botId }) => orca.host.call('bots.open', { botId }))
}
