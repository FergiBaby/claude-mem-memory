export type Usage = {
  context?: number
  fiveHour?: number
  sevenDay?: number
  cacheExpiresAt?: number
}

declare module 'claude-code' {
  interface PluginState {
    'prompt-bar': { usage: Usage | null; now: number; isBusy: boolean }
  }
}
