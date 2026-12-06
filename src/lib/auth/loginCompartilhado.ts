// Login compartilhado do banco único: Portal, Financeiro e Painel usam o mesmo Supabase Auth (banco do Portal).
// Arquivo idêntico nos três sistemas: mude nos três ao mesmo tempo.
// As funções do banco ficam no schema public do Portal e só o service_role (cliente admin) pode chamá-las.
import type { SupabaseClient } from '@supabase/supabase-js'

// Qualquer cliente admin, de qualquer schema.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = SupabaseClient<any, any, any>
const publico = (admin: Admin) => (admin as unknown as SupabaseClient).schema('public')

export async function idDoLogin(admin: Admin, email: string): Promise<string | null> {
  const { data, error } = await publico(admin).rpc('login_por_email', { p_email: email })
  if (error) throw new Error(`Não foi possível conferir o login: ${error.message}`)
  return (data as string | null) ?? null
}

// Cria o login do e-mail, ou reaproveita o que já existe (a pessoa já entra em outro dos três sistemas).
// criado: true só quando o login nasceu agora (só esse pode ser apagado se o cadastro falhar).
export async function criarOuReaproveitarLogin(admin: Admin, email: string): Promise<{ id: string; criado: boolean } | null> {
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true })
  if (!error && data.user) return { id: data.user.id, criado: true }
  if (error?.code !== 'email_exists' && !/already been registered|already exists/i.test(error?.message ?? '')) return null
  const id = await idDoLogin(admin, email)
  return id ? { id, criado: false } : null
}

// Bloqueia o login só se a pessoa não estiver ativa em nenhum dos três sistemas (e encerra as sessões); senão libera.
// Chamar depois de gravar o "ativo" no próprio sistema. false quando não foi possível acertar.
export async function sincronizarBloqueio(admin: Admin, usuarioId: string): Promise<boolean> {
  const { error } = await publico(admin).rpc('sincronizar_bloqueio_login', { p_usuario: usuarioId })
  return !error
}
