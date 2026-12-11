// Vagas admitidas para o Efetivo (Portal): cada uma vira uma ficha "a completar" lá,
// menos a de quem já está no contrato (pessoaId), que o Efetivo liga à ficha que já existe.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { RespostaVagas } from '@/lib/financeiro/contrato'
import { carregarVagasFinanceiro } from '@/lib/financeiro/vagas'
import type { Database } from '@/lib/supabase/tipos'
import type { RespostaVagasEfetivo } from './contrato'

// pessoas: vaga → ficha do Efetivo de quem já está no contrato.
export function paraEfetivo(r: RespostaVagas, pessoas: Map<string, string> = new Map()): RespostaVagasEfetivo {
  return {
    versao: 1,
    projetos: r.projetos.map(({ id, nome, encerrado }) => ({ id, nome, encerrado })),
    vagas: r.vagas.flatMap((v) => {
      const candidato = v.candidato?.trim()
      if (!v.admitida || !candidato) return []
      const pessoaId = pessoas.get(v.id)
      return [{ id: v.id, projetoId: v.projetoId, candidato, funcao: v.funcao, ...(pessoaId ? { pessoaId } : {}) }]
    }),
  }
}

export async function carregarVagasEfetivo(admin: SupabaseClient<Database>, projetos: string[], hoje: string): Promise<RespostaVagasEfetivo> {
  const r = await carregarVagasFinanceiro(admin, projetos, hoje)
  const ids = r.vagas.filter((v) => v.admitida).map((v) => v.id)
  if (!ids.length) return paraEfetivo(r)
  const { data, error } = await admin.from('vagas').select('id, efetivo_pessoa_id').in('id', ids).not('efetivo_pessoa_id', 'is', null)
  if (error) throw new Error(`Não foi possível ler as pessoas do contrato das vagas: ${error.message}`)
  return paraEfetivo(r, new Map((data ?? []).flatMap((v) => (v.efetivo_pessoa_id ? [[v.id, v.efetivo_pessoa_id] as const] : []))))
}
