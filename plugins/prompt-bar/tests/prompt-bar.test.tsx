import { expect, test } from 'claude-code/testing'

import { cacheLabel, ring } from '../hooks/register'

const BAR = {
  plugin: 'prompt-bar',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 3, bodyColumns: 100, scroll: { offset: 0, bodyRows: 3 }, view: {} },
} as const

const NOW = 1_000_000_000

test('ring and cache label', () => {
  expect([0, 25, 50, 75, 100].map(ring).join('')).toBe('○◔◑◕●')
  expect(cacheLabel(NOW + 37 * 60_000 - 1, NOW)).toBe('warm 37m')
  expect(cacheLabel(NOW - 1, NOW)).toBe('cold')
  expect(cacheLabel(undefined, NOW)).toBe('cold')
})

test('the bar shows the measured figures on every surface', async ($, on) => {
  on('clock.now', () => ({ value: NOW }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  await $.session.measure({
    context: { tokens: 84_000, window: 200_000, percent: 42 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 63.5 },
      { kind: 'seven_day', percentUsed: 91 },
    ],
    promptCache: { isWarm: true, expiresAt: NOW + 59 * 60_000, ttl: '1h' },
    changed: ['context'],
  } as never)

  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAR, surface })
    expect((await ui.find({ type: 'Text', text: /ctx/ }))?.text).toContain('◑ ctx 42%')
    expect((await ui.find({ type: 'Text', text: /5h/ }))?.text).toContain('64%')
    expect((await ui.find({ type: 'Text', text: /7d/ }))?.text).toContain('● 7d 91%')
    expect((await ui.find({ type: 'Text', text: /cache/ }))?.text).toContain('cache warm 59m')
    expect(await ui.find({ type: 'Button', key: 'master' })).toBeDefined()
    await ui.unmount()
  }
})

test('cold before any request', async ($, on) => {
  on('clock.now', () => ({ value: NOW }))
  const ui = await $.ui.mount({ ...BAR, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /cache/ }))?.text).toContain('cache cold')
  await ui.unmount()
})

test('Master prompt rewrites the draft in the box', async ($, on) => {
  let box = 'fix the login bug'
  const asked: string[] = []
  on('clock.now', () => ({ value: NOW }))
  on('prompt.read', () => ({ value: { text: box, cursor: box.length } }))
  on('model.complete', (_, e) => {
    asked.push(JSON.stringify(e))
    return { value: { isAnswered: true, text: '  Find and fix the login bug, add a test.  ', usage: {} } } as never
  })
  on('prompt.fill', (_, e) => {
    box = e.text
    return { isFilled: true, text: e.text, cursor: e.text.length }
  })

  const ui = await $.ui.mount({ ...BAR, surface: 'desktop' })
  await ui.press({ key: 'master' })
  expect(asked.length).toBe(1)
  expect(asked[0]).toContain('fix the login bug')
  expect(box).toBe('Find and fix the login bug, add a test.')
  await ui.unmount()
})

test('Master prompt makes no model call on an empty draft', async ($, on) => {
  let calls = 0
  on('clock.now', () => ({ value: NOW }))
  on('prompt.read', () => ({ value: { text: '  ', cursor: 0 } }))
  on('model.complete', () => {
    calls += 1
    return { value: { isAnswered: true, text: 'x', usage: {} } } as never
  })
  const ui = await $.ui.mount({ ...BAR, surface: 'terminal' })
  await ui.press({ key: 'master' })
  expect(calls).toBe(0)
  await ui.unmount()
})

test('a draft edited during the rewrite is not overwritten', async ($, on) => {
  let box = 'first draft'
  let filled = false
  on('clock.now', () => ({ value: NOW }))
  on('prompt.read', () => ({ value: { text: box, cursor: 0 } }))
  on('model.complete', () => {
    box = 'first draft, plus more typing'
    return { value: { isAnswered: true, text: 'rewritten', usage: {} } } as never
  })
  on('prompt.fill', (_, e) => {
    filled = true
    return { isFilled: true, text: e.text, cursor: 0 }
  })
  const ui = await $.ui.mount({ ...BAR, surface: 'desktop' })
  await ui.press({ key: 'master' })
  expect(filled).toBe(false)
  await ui.unmount()
})
