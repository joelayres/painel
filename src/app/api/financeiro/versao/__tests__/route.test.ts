import { afterEach, beforeEach, expect, test, vi } from 'vitest'

let resposta: { data: { alterado_em: string } | null; error: { message: string } | null }
const tabelas: string[] = []
vi.mock('@/lib/supabase/admin', () => ({
  criarClienteAdmin: () => ({ from: (t: string) => { tabelas.push(t); const q = { select: () => q, eq: () => q, maybeSingle: async () => resposta }; return q } }),
}))
const { GET } = await import('../route')
const chamar = (auth: string | null = 'Bearer segredo') => GET(new Request('http://x/api/financeiro/versao', { headers: auth ? { Authorization: auth } : {} }))

beforeEach(() => {
  tabelas.length = 0
  process.env.FINANCEIRO_SEGREDO = 'segredo'
  resposta = { data: { alterado_em: '2026-12-06T13:00:00.123+00:00' }, error: null }
})
afterEach(() => { delete process.env.FINANCEIRO_SEGREDO })

test('sem segredo 404; errado 401; certo devolve a hora da última alteração, sem cache', async () => {
  delete process.env.FINANCEIRO_SEGREDO
  expect((await chamar()).status).toBe(404)
  process.env.FINANCEIRO_SEGREDO = 'segredo'
  expect((await chamar('Bearer x')).status).toBe(401)
  const r = await chamar()
  expect(r.status).toBe(200)
  expect(r.headers.get('cache-control')).toBe('no-store')
  expect(await r.json()).toEqual({ versao: 1, alteradoEm: '2026-12-06T13:00:00.123+00:00' })
  expect(tabelas).toEqual(['versao_dados'])
})

test('falha ao ler: 500', async () => {
  resposta = { data: null, error: { message: 'x' } }
  expect((await chamar()).status).toBe(500)
})
