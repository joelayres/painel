import { NextRequest } from 'next/server'
import { expect, test, vi } from 'vitest'

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}))
const { middleware } = await import('../middleware')

test('a tela de entrada não exige login', async () => {
  const r = await middleware(new NextRequest('https://app/entrar'))
  expect(r.headers.get('location')).toBeNull()
})

test('o painel exige login', async () => {
  const r = await middleware(new NextRequest('https://app/'))
  expect(r.headers.get('location')).toBe('https://app/entrar')
})

test('o detalhe da vaga exige login', async () => {
  const r = await middleware(new NextRequest('https://app/vagas/abc'))
  expect(r.headers.get('location')).toBe('https://app/entrar')
})

test('rotas do Portal da Gestão não exigem login (resumo tem segredo; entrada tem token)', async () => {
  const resumo = await middleware(new NextRequest('https://app/api/portal/resumo?email=a@x.com'))
  expect(resumo.headers.get('location')).toBeNull()
  const entrada = await middleware(new NextRequest('https://app/entrar/portal?t=abc'))
  expect(entrada.headers.get('location')).toBeNull()
})

test('leitura do Financeiro não exige login (tem segredo próprio)', async () => {
  const r = await middleware(new NextRequest('https://app/api/financeiro/vagas'))
  expect(r.headers.get('location')).toBeNull()
})

test('leitura do Efetivo (Portal) não exige login (tem segredo próprio)', async () => {
  const r = await middleware(new NextRequest('https://app/api/efetivo/vagas'))
  expect(r.headers.get('location')).toBeNull()
})

test('login único: no domínio do contrato apaga os cookies de sessão antigos; fora dele, não', async () => {
  const pedido = (url: string) => {
    const r = new NextRequest(url)
    r.cookies.set('sb-kgcvifjsolvnntpftnda-auth-token', 'velho')
    r.cookies.set('sb-sudeste-sessao', 'novo')
    return r
  }
  const apagados = (r: Response) => r.headers.getSetCookie().filter((c) => /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(c)).map((c) => c.split('=')[0])
  expect(apagados(await middleware(pedido('https://portal.sudeste-timenow.com.br/entrar')))).toEqual(['sb-kgcvifjsolvnntpftnda-auth-token'])
  expect(apagados(await middleware(pedido('http://localhost:3000/entrar')))).toEqual([])
})
