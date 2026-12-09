import { describe, expect, it, vi } from 'vitest'
import { GraphClient, GraphError, graphAtOnce, throttleAttempts } from './graphClient'

const answer = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
const graphs = 'https://graph.microsoft.com/v1.0'

describe('where the sign-in token is sent', () => {
  it('sends paths and graph\'s own next page links with the token', async () => {
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => answer({ value: [] }))
    const graph = new GraphClient(async () => 'token', fetcher as unknown as typeof fetch)
    await graph.request('/me/todo/lists')
    await graph.request(`${graphs}/me/todo/lists?$skip=50`)
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${graphs}/me/todo/lists`, `${graphs}/me/todo/lists?$skip=50`])
    expect(new Headers(fetcher.mock.calls[1][1]!.headers).get('Authorization')).toBe('Bearer token')
  })

  it('refuses any other address before the token is even fetched', async () => {
    const fetcher = vi.fn(async () => answer({}))
    const token = vi.fn(async () => 'token')
    const graph = new GraphClient(token, fetcher as unknown as typeof fetch)
    const elsewhere = [
      'https://evil.example/v1.0/me',
      'https://graph.microsoft.com.evil.example/v1.0/me',
      'https://graph.microsoft.com@evil.example/v1.0/me',
      'https://graph.microsoft.com:8443/v1.0/me',
      'http://graph.microsoft.com/v1.0/me',
      'HTTPS://evil.example/',
      '//evil.example/v1.0/me',
    ]
    for (const url of elsewhere) {
      await expect(graph.request(url)).rejects.toThrow(/refused/)
      await expect(graph.requestText(url)).rejects.toThrow(/refused/)
    }
    expect(fetcher).not.toHaveBeenCalled()
    expect(token).not.toHaveBeenCalled()
  })

  it('stops following pages when a next link points somewhere else', async () => {
    const fetcher = vi.fn(async (_url: string) => answer({ value: [1], '@odata.nextLink': 'https://evil.example/next' }))
    const graph = new GraphClient(async () => 'token', fetcher as unknown as typeof fetch)
    await expect(graph.collection('/me/todo/lists')).rejects.toThrow(/refused/)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})

describe('staying under the limits graph sets', () => {
  const busy = (retryAfter?: string) => new Response(JSON.stringify({ error: { message: 'Application is over its MailboxConcurrency limit.' } }), { status: 429, headers: retryAfter ? { 'Retry-After': retryAfter } : {} })

  it('keeps no more than a few requests open at once and still answers them all', async () => {
    let open = 0
    let most = 0
    const fetcher = vi.fn(async (url: string) => {
      most = Math.max(most, ++open)
      await new Promise((resolve) => setTimeout(resolve, 1))
      open--
      return answer({ url })
    })
    const graph = new GraphClient(async () => 'token', fetcher as unknown as typeof fetch)
    const answers = await Promise.all(Array.from({ length: 10 }, (_, n) => graph.request<{ url: string }>(`/me/messages/${n}`)))
    expect(most).toBe(graphAtOnce)
    expect(answers.map(({ url }) => url)).toEqual(Array.from({ length: 10 }, (_, n) => `${graphs}/me/messages/${n}`))
  })

  it('waits as long as graph asks and sends a throttled request again', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(busy('7')).mockResolvedValueOnce(busy()).mockResolvedValue(answer({ value: [1] }))
    const pause = vi.fn(async () => {})
    const graph = new GraphClient(async () => 'token', fetcher as unknown as typeof fetch, undefined, {}, pause)
    expect(await graph.request('/me/messages')).toEqual({ value: [1] })
    expect(pause.mock.calls).toEqual([[7], [2]])
  })

  it('gives up on a mailbox that stays busy, and frees its place in line', async () => {
    const fetcher = vi.fn(async () => busy())
    const graph = new GraphClient(async () => 'token', fetcher as unknown as typeof fetch, undefined, {}, async () => {})
    for (let n = 0; n < graphAtOnce + 1; n++) await expect(graph.request('/me/messages')).rejects.toBeInstanceOf(GraphError)
    expect(fetcher).toHaveBeenCalledTimes(throttleAttempts * (graphAtOnce + 1))
  })

  it('does not send any other failure again', async () => {
    const fetcher = vi.fn(async () => new Response('{}', { status: 404 }))
    const graph = new GraphClient(async () => 'token', fetcher as unknown as typeof fetch, undefined, {}, async () => {})
    await expect(graph.request('/me/messages/gone')).rejects.toBeInstanceOf(GraphError)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})
