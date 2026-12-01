export {}

declare module 'orca' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- declaration merging
  interface PluginRequests {
    'bots.open': { input: { botId: string }; output: { opened: boolean } }
  }
}
