// Cadastro de quem entra no painel: cria o login (sem senha; entra por código no e-mail) e o perfil.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/tipos'

type Sb = SupabaseClient<Database, 'painel'>
import { z } from 'zod'
import { criarOuReaproveitarLogin, sincronizarBloqueio } from '@/lib/auth/loginCompartilhado'
import type { Perfil } from '@/lib/auth/perfil'
import { validar } from '@/lib/validacao/vaga'

export const PERFIS_USUARIO = ['rh', 'analista', 'gestor', 'cliente'] as const

export const esquemaUsuario = z.object({
  nome: z.string({ error: 'Informe o nome.' }).trim().min(1, 'Informe o nome.'),
  email: z.string({ error: 'Informe o e-mail.' }).trim().toLowerCase().pipe(z.email('E-mail inválido.')),
  perfil: z.enum(PERFIS_USUARIO, { error: 'Escolha o perfil.' }),
  clienteId: z.string().nullish().transform((v) => v || null),
}).superRefine((d, ctx) => {
  if (d.perfil === 'cliente' && !d.clienteId) ctx.addIssue({ code: 'custom', path: ['clienteId'], message: 'Escolha o cliente.' })
}).transform((d) => ({ ...d, clienteId: d.perfil === 'cliente' ? d.clienteId : null }))

export type PerfilUsuario = Perfil
export const ROTULO_PERFIL: Record<PerfilUsuario, string> = { rh: 'Administrador', analista: 'Analista de RH', gestor: 'Gestor Timenow', cliente: 'Cliente' }


export async function cadastrarUsuario(admin: Sb, entrada: unknown): Promise<{ ok: true } | { ok: false; erros: Record<string, string> }> {
  const r = validar(esquemaUsuario, entrada)
  if (!r.ok) return r
  const d = r.dados
  const { data: existente } = await admin.from('usuarios').select('id').eq('email', d.email).maybeSingle()
  if (existente) return { ok: false, erros: { email: 'E-mail já cadastrado.' } }
  // O login é o mesmo do Portal e do Financeiro (e de quem foi removido antes): o que já existe é reaproveitado.
  const login = await criarOuReaproveitarLogin(admin, d.email)
  if (!login) return { ok: false, erros: { email: 'Não foi possível criar o acesso deste e-mail.' } }
  const { error: e2 } = await admin.from('usuarios').insert({ usuario_id: login.id, nome: d.nome, email: d.email, perfil: d.perfil, cliente_id: d.clienteId })
  if (e2) {
    if (login.criado) await admin.auth.admin.deleteUser(login.id)
    return { ok: false, erros: { _: 'Não foi possível salvar. Tente de novo.' } }
  }
  // Login reaproveitado pode estar bloqueado (removido antes): agora está ativo aqui, então libera.
  if (!login.criado) await sincronizarBloqueio(admin, login.id)
  return { ok: true }
}

export async function alterarUsuario(admin: Sb, id: string, entrada: { nome: string; perfil: PerfilUsuario; clienteId: string | null; ativo: boolean }): Promise<{ ok: true } | { ok: false; erros: Record<string, string> }> {
  const { data: atual } = await admin.from('usuarios').select('usuario_id').eq('id', id).single()
  const { error } = await admin.from('usuarios').update({ nome: entrada.nome.trim(), perfil: entrada.perfil, cliente_id: entrada.perfil === 'cliente' ? entrada.clienteId : null, ativo: entrada.ativo }).eq('id', id)
  if (error) return { ok: false, erros: { _: 'Não foi possível salvar. Tente de novo.' } }
  // Inativo aqui só bloqueia o login se não estiver ativo no Portal nem no Financeiro.
  if (atual?.usuario_id) {
    if (!(await sincronizarBloqueio(admin, atual.usuario_id))) return { ok: false, erros: { _: 'A situação foi gravada, mas o bloqueio do acesso falhou. Tente de novo.' } }
  }
  return { ok: true }
}
