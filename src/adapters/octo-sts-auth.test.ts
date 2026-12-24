import type { OctoStsTokenCache } from '@fohte/service-kit/octo-sts'
import { OctoStsError } from '@fohte/service-kit/octo-sts'
import { errAsync, okAsync } from 'neverthrow'
import { describe, expect, it, vi } from 'vitest'

import { createOctoStsAuthStrategy } from '#adapters/octo-sts-auth'

describe('createOctoStsAuthStrategy', () => {
  function makeCache(tokens: string[]): OctoStsTokenCache {
    const stream = [...tokens]
    return {
      getToken: vi.fn(() => {
        const t = stream.shift()
        if (t === undefined) throw new Error('no more tokens')
        return okAsync(t)
      }),
    }
  }

  it('injects token as authorization header on every request', async () => {
    const cache = makeCache(['tok-1'])
    const { hook } = createOctoStsAuthStrategy(cache)()
    const request = vi.fn(async () => ({ data: 'ok' }))
    await hook(request, 'GET /x', { foo: 1, headers: { 'x-y': 'z' } })
    expect(request).toHaveBeenCalledWith('GET /x', {
      foo: 1,
      headers: { 'x-y': 'z', authorization: 'token tok-1' },
    })
  })

  it('propagates the request error without retrying', async () => {
    const cache = makeCache(['tok'])
    const { hook } = createOctoStsAuthStrategy(cache)()
    const err = Object.assign(new Error('unauthorized'), { status: 401 })
    const request = vi.fn(async () => {
      throw err
    })
    await expect(hook(request, 'GET /x', {})).rejects.toBe(err)
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('throws the token exchange error without calling request', async () => {
    const exchangeError = new OctoStsError('exchange failed', undefined)
    const cache: OctoStsTokenCache = {
      getToken: vi.fn(() => errAsync(exchangeError)),
    }
    const { hook } = createOctoStsAuthStrategy(cache)()
    const request = vi.fn(async () => ({ data: 'ok' }))
    await expect(hook(request, 'GET /x', {})).rejects.toBe(exchangeError)
    expect(request).not.toHaveBeenCalled()
  })
})
