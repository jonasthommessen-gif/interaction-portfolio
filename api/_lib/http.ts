import type { VercelRequest, VercelResponse } from '@vercel/node'

export function allowMethods(
  req: VercelRequest,
  res: VercelResponse,
  methods: string[],
): boolean {
  const method = req.method || 'GET'
  if (methods.includes(method)) return true
  res.setHeader('Allow', methods.join(', '))
  res.status(405).json({ error: 'Method not allowed' })
  return false
}

export function readJsonBody<T>(req: VercelRequest): T {
  if (req.body == null) return {} as T
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as T
    } catch {
      return {} as T
    }
  }
  return req.body as T
}

export function serverError(res: VercelResponse, err: unknown) {
  console.error(err)
  const message = err instanceof Error ? err.message : 'Internal server error'
  res.status(500).json({ error: message })
}
