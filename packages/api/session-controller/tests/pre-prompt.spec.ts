/** `session/pre-prompt` waterfall: declaration and emit behavior over the real Session Controller. */
import { Context } from '@deepseek-ai/cordis'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import { mountAgentLoopTestDependencies } from '@deepseek-ai/dsh-agent-loop-testkit'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { SessionId } from '@deepseek-ai/dsh-session'
import { afterEach, expect, it, vi } from 'vitest'
import { MockAdapter, textResponse } from '../../../core/agent-loop/tests/mock-adapter.ts'
import type { SessionRequestId } from '../src/types.ts'
import { createSessionTestController } from './test-remote.ts'

const contexts: Context[] = []
afterEach(() => {
  vi.restoreAllMocks()
  for (const ctx of contexts.splice(0)) void ctx.fiber.dispose()
  contexts.length = 0
})

it('declares session/pre-prompt as a subscribable waterfall event', () => {
  const ctx = new Context(); contexts.push(ctx)
  const dispose = ctx.on('session/pre-prompt', async (_event, next) => next())
  expect(typeof dispose).toBe('function')
  dispose()
})

/** Boot a real Cordis Context with AgentLoop, a mock LLM adapter, and the production SessionController. */
async function boot() {
  const ctx = new Context(); contexts.push(ctx)
  await mountAgentLoopTestDependencies(ctx)
  await ctx.plugin(AgentLoop, { agents: [] })
  const adapter = new MockAdapter([textResponse('done')])
  ctx.effect(() => ctx.llm.registerAdapter(['mock'], adapter))
  const controller = await createSessionTestController(ctx, {
    defaultModelSelection: () => ({ provider: 'mock', model: 'mock' }),
    cwd: '/workspace',
  })
  const agent = await ctx.agentLoop.create(brandString<SessionId>('pre-prompt'), { provider: 'mock', model: 'mock' })
  return { ctx, controller, agent }
}

it('emits session/pre-prompt and short-circuits the default followup when a listener does not call next', async () => {
  const { ctx, controller, agent } = await boot()
  const followup = vi.spyOn(agent, 'followup').mockImplementation(() => {})
  const steer = vi.spyOn(agent, 'steer').mockImplementation(() => {})
  ctx.on('session/pre-prompt', async () => ({ accepted: true }))
  await controller.prompt(
    { requestId: brandString<SessionRequestId>('r1'), sessionId: agent.id, mode: 'queue', content: [{ type: 'text', text: 'hi' }] },
    new AbortController().signal,
  )
  expect(followup).not.toHaveBeenCalled()
  expect(steer).not.toHaveBeenCalled()
})

it('runs the default followup when a listener delegates via next', async () => {
  const { ctx, controller, agent } = await boot()
  const followup = vi.spyOn(agent, 'followup').mockImplementation(() => {})
  ctx.on('session/pre-prompt', async (_event, next) => next())
  await controller.prompt(
    { requestId: brandString<SessionRequestId>('r2'), sessionId: agent.id, mode: 'queue', content: [{ type: 'text', text: 'hi' }] },
    new AbortController().signal,
  )
  expect(followup).toHaveBeenCalledOnce()
})

it('runs the default followup when no listener is registered', async () => {
  const { controller, agent } = await boot()
  const followup = vi.spyOn(agent, 'followup').mockImplementation(() => {})
  await controller.prompt(
    { requestId: brandString<SessionRequestId>('r3'), sessionId: agent.id, mode: 'queue', content: [{ type: 'text', text: 'hi' }] },
    new AbortController().signal,
  )
  expect(followup).toHaveBeenCalledOnce()
})
