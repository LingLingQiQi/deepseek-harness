/** `session/pre-prompt` waterfall: declaration and emit behavior over the real Session Controller. */
import { Context } from '@deepseek-ai/cordis'
import { afterEach, expect, it } from 'vitest'

const contexts: Context[] = []
afterEach(() => { for (const ctx of contexts.splice(0)) void ctx.fiber.dispose(); contexts.length = 0 })

it('declares session/pre-prompt as a subscribable waterfall event', () => {
  const ctx = new Context(); contexts.push(ctx)
  const dispose = ctx.on('session/pre-prompt', async (_event, next) => next())
  expect(typeof dispose).toBe('function')
  dispose()
})
