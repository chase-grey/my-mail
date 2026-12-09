export type AccessTokenProvider = () => Promise<string>

type GraphCollection<T> = {
  value: T[]
  '@odata.nextLink'?: string
}

export class GraphError extends Error {
  constructor(
    public readonly status: number,
    public readonly responseBody: string,
  ) {
    const reason = graphReason(responseBody)
    super(reason ? `microsoft graph returned ${status}: ${reason}` : `microsoft graph returned ${status}`)
    this.name = 'GraphError'
  }
}

/** Graph says why in `error.message`; without it a 400 cannot be told apart from any other. */
function graphReason(responseBody: string): string | undefined {
  try {
    const message = (JSON.parse(responseBody) as { error?: { message?: unknown } }).error?.message
    return typeof message === 'string' && message.trim() ? message.trim().slice(0, 200) : undefined
  } catch {
    return undefined
  }
}

/** Graph allows one app four requests at a time against a mailbox. One is left for another device or tab. */
export const graphAtOnce = 3
export const throttleAttempts = 5
export const throttleWaitCap = 20

/** Seconds Graph asks to wait before the next try, or a short growing pause when it does not say. */
function throttleWait(response: Response, attempt: number): number {
  const asked = Number(response.headers.get('Retry-After'))
  return Math.min(asked > 0 ? asked : 2 ** (attempt - 1), throttleWaitCap)
}

export class GraphClient {
  private open = 0
  private readonly waiting: (() => void)[] = []

  constructor(
    private readonly getAccessToken: AccessTokenProvider,
    private readonly fetcher: typeof fetch = (input, init) => fetch(input, init),
    private readonly baseUrl = 'https://graph.microsoft.com/v1.0',
    /** Sent with every request. Mail uses it to ask for ids that survive folder moves. */
    private readonly defaultHeaders: Record<string, string> = {},
    private readonly pause: (seconds: number) => Promise<void> = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000)),
  ) {}

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await this.response(path, init)
    // A send or a delete is answered with no body at all, under more than one status.
    const text = await response.text()
    return (text ? JSON.parse(text) : undefined) as T
  }

  async requestText(path: string, init: RequestInit = {}): Promise<string> {
    const response = await this.response(path, init)
    return await response.text()
  }

  /** The bytes of a file, for a download. */
  async requestBlob(path: string, init: RequestInit = {}): Promise<Blob> {
    const response = await this.response(path, init)
    return await response.blob()
  }

  private async response(path: string, init: RequestInit): Promise<Response> {
    const url = this.url(path)
    const token = await this.getAccessToken()
    const headers = new Headers(init.headers)
    for (const [name, value] of Object.entries(this.defaultHeaders)) if (!headers.has(name)) headers.set(name, value)
    headers.set('Authorization', `Bearer ${token}`)
    if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

    // A 429 means the request was turned away untouched, so sending it again is safe whatever it does.
    for (let attempt = 1; ; attempt++) {
      const response = await this.inTurn(() => this.fetcher(url, { ...init, headers }))
      if (response.ok) return response
      if (response.status !== 429 || attempt >= throttleAttempts) throw new GraphError(response.status, await response.text())
      await this.pause(throttleWait(response, attempt))
    }
  }

  /** Runs a request once fewer than `graphAtOnce` are open; the rest wait in line. A request waiting out a 429 holds no place. */
  private async inTurn<T>(send: () => Promise<T>): Promise<T> {
    if (this.open >= graphAtOnce) await new Promise<void>((resolve) => this.waiting.push(resolve))
    else this.open++
    try {
      return await send()
    } finally {
      const next = this.waiting.shift()
      if (next) next()
      else this.open--
    }
  }

  async collection<T>(path: string, init: RequestInit = {}): Promise<T[]> {
    const values: T[] = []
    let next: string | undefined = path
    while (next) {
      const page: GraphCollection<T> = await this.request(next, init)
      values.push(...page.value)
      next = page['@odata.nextLink']
    }
    return values
  }

  /**
   * Where a request goes. Every request carries the sign-in token, so a whole address (a next page link Graph handed back)
   * is followed only when it is Graph's own; anything else is refused before the token is fetched.
   */
  private url(path: string): string {
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('//')) {
      if (!path.startsWith(`${new URL(this.baseUrl).origin}/`)) throw new Error('refused to send the microsoft sign-in to another address')
      return path
    }
    return `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`
  }
}
