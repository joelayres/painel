import { expect, test } from 'vitest'
import { cookieSessaoAntigo, opcoesCookieSessao } from '../cookieSessao'

test('no domínio do contrato a sessão vale para todos os subdomínios', () => {
  for (const host of ['portal.sudeste-timenow.com.br', 'financeiro.sudeste-timenow.com.br', 'painel.sudeste-timenow.com.br:443', 'sudeste-timenow.com.br']) {
    expect(opcoesCookieSessao(host)).toEqual({ name: 'sb-sudeste-sessao', domain: '.sudeste-timenow.com.br' })
  }
})

test('fora do domínio (localhost, vercel.app, imitação) o cookie fica só no endereço aberto', () => {
  for (const host of ['localhost:3000', 'portal-timenow2.vercel.app', 'sudeste-timenow.com.br.golpe.com', 'xsudeste-timenow.com.br', null]) {
    expect(opcoesCookieSessao(host)).toEqual({ name: 'sb-sudeste-sessao' })
  }
})

test('cookies de sessão antigos são reconhecidos; o novo e os outros, não', () => {
  expect(cookieSessaoAntigo('sb-kgcvifjsolvnntpftnda-auth-token')).toBe(true)
  expect(cookieSessaoAntigo('sb-kgcvifjsolvnntpftnda-auth-token.0')).toBe(true)
  expect(cookieSessaoAntigo('sb-abc-auth-token-code-verifier')).toBe(true)
  expect(cookieSessaoAntigo('sb-sudeste-sessao')).toBe(false)
  expect(cookieSessaoAntigo('sb-sudeste-sessao.1')).toBe(false)
  expect(cookieSessaoAntigo('veio_do_portal')).toBe(false)
  expect(cookieSessaoAntigo('tema')).toBe(false)
})
