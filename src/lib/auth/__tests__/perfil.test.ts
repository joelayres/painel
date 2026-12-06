// @vitest-environment node
import { expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/servidor', () => ({ criarClienteServidor: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))

import { ehEquipe } from '../perfil'

test('ehEquipe: Administrador e Analista são da equipe', () => {
  expect(ehEquipe('rh')).toBe(true)
  expect(ehEquipe('analista')).toBe(true)
  expect(ehEquipe('gestor')).toBe(false)
  expect(ehEquipe('cliente')).toBe(false)
})

// Login único entre Portal, Financeiro e Painel: quem entrou mas não está ativo aqui vê o aviso, sem perder a sessão.
test('exigirSessao: sem perfil ativo vai para o aviso de sem acesso; sem login, para a entrada', async () => {
  const { criarClienteServidor } = await import('@/lib/supabase/servidor')
  const { redirect } = await import('next/navigation')
  const { exigirSessao, obterSessao } = await import('../perfil')
  let user: { id: string } | null = { id: 'u1' }
  const signOut = vi.fn()
  vi.mocked(criarClienteServidor).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user } }), signOut },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'r1', nome: 'X', perfil: 'gestor', ativo: false, cliente_id: null } }) }) }) }),
  } as never)
  expect(await obterSessao()).toBeNull()
  await exigirSessao()
  expect(redirect).toHaveBeenLastCalledWith('/entrar?erro=sem-acesso')
  expect(signOut).not.toHaveBeenCalled()
  user = null
  await exigirSessao()
  expect(redirect).toHaveBeenLastCalledWith('/entrar')
})
