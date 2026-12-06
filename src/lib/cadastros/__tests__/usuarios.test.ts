// @vitest-environment node
import { expect, test, vi } from 'vitest'
import { alterarUsuario, cadastrarUsuario, esquemaUsuario, ROTULO_PERFIL } from '../usuarios'

function admin(opcoes: { existente?: boolean; banFalha?: boolean; emailNoAuth?: string }) {
  const inserts: unknown[] = []
  const updateUserById = vi.fn(async () => ({ error: null }))
  // Funções do login compartilhado (schema public do banco do Portal).
  const rpc = vi.fn(async (nome: string) => ({
    data: (nome === 'login_por_email' ? 'antigo' : true) as unknown,
    error: nome === 'sincronizar_bloqueio_login' && opcoes.banFalha ? { message: 'falhou' } : null,
  }))
  const cliente = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: opcoes.existente ? { id: 'x' } : null }), single: async () => ({ data: { usuario_id: 'auth-1' } }) }) }),
      insert: async (d: unknown) => { inserts.push(d); return { error: null } },
      update: () => ({ eq: async () => ({ error: null }) }),
    }),
    auth: {
      admin: {
        createUser: async () => (opcoes.emailNoAuth ? { data: { user: null }, error: { code: 'email_exists', message: 'already registered' } } : { data: { user: { id: 'novo' } }, error: null }),
        updateUserById,
        deleteUser: vi.fn(),
      },
    },
    schema: () => ({ rpc }),
  }
  return { cliente: cliente as never, inserts, updateUserById, rpc }
}

test('e-mail que já tem login (removido antes, ou do Portal/Financeiro) é reaproveitado e o bloqueio é acertado', async () => {
  const a = admin({ emailNoAuth: 'cliente@braskem.com.br' })
  expect(await cadastrarUsuario(a.cliente, { nome: 'Cliente', email: 'cliente@braskem.com.br', perfil: 'gestor' })).toEqual({ ok: true })
  expect(a.inserts).toEqual([{ usuario_id: 'antigo', nome: 'Cliente', email: 'cliente@braskem.com.br', perfil: 'gestor', cliente_id: null }])
  expect(a.rpc).toHaveBeenCalledWith('sincronizar_bloqueio_login', { p_usuario: 'antigo' })
  expect(a.updateUserById).not.toHaveBeenCalled()
})

test('falha no bloqueio do login é avisada', async () => {
  const a = admin({ banFalha: true })
  expect(await alterarUsuario(a.cliente, 'u1', { nome: 'X', perfil: 'gestor', clienteId: null, ativo: false })).toEqual({
    ok: false,
    erros: { _: 'A situação foi gravada, mas o bloqueio do acesso falhou. Tente de novo.' },
  })
})

test('esquema aceita Analista sem cliente e o rótulo do rh é Administrador', () => {
  const r = esquemaUsuario.safeParse({ nome: 'A', email: 'a@b.com', perfil: 'analista' })
  expect(r.success).toBe(true)
  expect(ROTULO_PERFIL.rh).toBe('Administrador')
  expect(ROTULO_PERFIL.analista).toBe('Analista de RH')
})

test('esquema exige cliente para o perfil cliente', () => {
  const r = esquemaUsuario.safeParse({ nome: 'A', email: 'a@b.com', perfil: 'cliente' })
  expect(r.success).toBe(false)
  if (!r.success) expect(r.error.issues[0]).toMatchObject({ message: 'Escolha o cliente.', path: ['clienteId'] })
})

test('esquema aceita gestor sem cliente e ignora cliente de outros perfis', () => {
  const r = esquemaUsuario.safeParse({ nome: 'A', email: 'a@b.com', perfil: 'gestor', clienteId: 'c1' })
  expect(r.success && r.data.clienteId).toBeNull()
  expect(ROTULO_PERFIL.gestor).toBe('Gestor Timenow')
})
