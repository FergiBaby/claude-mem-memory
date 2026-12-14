import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionMeasureInput } from 'claude-code'

import type { Usage } from '../types'

const usage = atom({ plugin: 'prompt-bar', key: 'usage' } as const, null)
const now = atom({ plugin: 'prompt-bar', key: 'now' } as const, 0)
const isBusy = atom({ plugin: 'prompt-bar', key: 'isBusy' } as const, false)

const toUsage = (m: Pick<SessionMeasureInput, 'context' | 'rateLimits' | 'promptCache'>): Usage => ({
  context: m.context.percent,
  fiveHour: m.rateLimits.find(r => r.kind === 'five_hour')?.percentUsed,
  sevenDay: m.rateLimits.find(r => r.kind === 'seven_day')?.percentUsed,
  cacheExpiresAt: m.promptCache?.isWarm ? m.promptCache.expiresAt : undefined,
})

export const ring = (p: number) => '○◔◑◕●'[Math.min(4, Math.max(0, Math.round(p / 25)))]!
const tone = (p: number) => (p >= 85 ? 'error' : p >= 60 ? 'warning' : 'success')

export const cacheLabel = (expiresAt: number | undefined, t: number) =>
  expiresAt !== undefined && expiresAt > t ? `warm ${Math.ceil((expiresAt - t) / 60_000)}m` : 'cold'

const MASTER = (draft: string) => `Rewrite the draft prompt below into a stronger, more ambitious prompt for Claude Code, an AI coding agent.
Keep the author's intent and every concrete detail (names, paths, constraints). Make the goal and the definition of done explicit, raise the ambition where it serves the goal, ask for verification (tests or checks), and cut vagueness.
Reply with the rewritten prompt only: no preamble, no quotes, no commentary.

<draft>
${draft}
</draft>`

async function master($: EngineInterface) {
  if (await read($, isBusy)) return
  const draft = (await $.prompt.read()).text
  if (!draft.trim()) {
    $.ui.toast('Type a draft first, then press Master prompt.')
    return
  }
  await update($, isBusy, () => true)
  try {
    const r = await $.model.complete({ model: 'opus', prompt: MASTER(draft) })
    if (!r.isAnswered || !r.text.trim()) {
      $.ui.toast('Master prompt failed; your draft is unchanged.')
      return
    }
    // Never overwrite what the person typed while the call ran.
    if ((await $.prompt.read()).text !== draft) {
      $.ui.toast('Draft changed while rewriting; left it as is.')
      return
    }
    await $.prompt.fill({ text: r.text.trim(), mode: 'replace' })
  } finally {
    await update($, isBusy, () => false)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const u = await $.session.usage()
    await update($, usage, () => toUsage(u))
    // Redraws the cache countdown; reads no API.
    $.clock.every(30_000, async () => {
      const t = await $.clock.now()
      await update($, now, () => t)
    })
    return result
  })

  on('session.measure', async ($, e, next) => {
    await update($, usage, () => toUsage(e))
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const u = await read($, usage)
    const t = (await read($, now)) || (await $.clock.now())
    const busy = await read($, isBusy)
    const { Box, Button, Text } = $.ui.resolve(e)

    const meter = (label: string, p: number | undefined) =>
      p === undefined ? (
        <Text dimColor>{label} –  </Text>
      ) : (
        <Text color={tone(p)}>
          {ring(p)} {label} {Math.round(p)}%{'  '}
        </Text>
      )
    const cache = cacheLabel(u?.cacheExpiresAt, t)

    return (
      <Box flexDirection="row">
        {meter('ctx', u?.context)}
        {meter('5h', u?.fiveHour)}
        {meter('7d', u?.sevenDay)}
        <Text color={cache === 'cold' ? 'subtle' : 'suggestion'}>cache {cache}  </Text>
        <Button key="master" label={busy ? 'Rewriting…' : 'Master prompt'} onPress={() => master($)} />
      </Box>
    )
  })
}
