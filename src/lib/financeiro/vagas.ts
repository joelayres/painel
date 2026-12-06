// Vagas para o Financeiro: o que ele precisa para projetar a margem, com a previsão calculada aqui.
import type { SupabaseClient } from '@supabase/supabase-js'
import type { VagaPainel } from '@/dominio/painel'
import { carregarPainel } from '@/lib/painel/dados'
import type { Database } from '@/lib/supabase/tipos'
import type { ProjetoPainel, RespostaVagas, VagaPainelFinanceiro } from './contrato'

export function paraFinanceiro(v: VagaPainel): VagaPainelFinanceiro {
  return {
    id: v.id, projetoId: v.projetoId, funcao: v.funcao, disciplina: v.disciplina, area: v.area,
    onda: v.onda?.nome ?? null, candidato: v.candidato,
    // Última etapa: prevista enquanto aberta, a data real quando a vaga já foi mobilizada.
    dataMobilizacao: v.previsao.conclusaoEstimada,
    // Mesmo critério dos cartões e do resumo do portal.
    admitida: v.situacao.admitida,
    mobilizada: v.situacao.mobilizada,
  }
}

// Todos os projetos, lidos direto do banco: o Financeiro só precisa de nome, cliente e encerramento
// (montar o quadro de todos os projetos para isso custava a previsão de todas as vagas a cada pedido).
export async function listarProjetosFinanceiro(admin: SupabaseClient<Database>): Promise<ProjetoPainel[]> {
  const [projetos, clientes] = await Promise.all([
    admin.from('projetos').select('id, nome, cliente_id, encerrado_em'),
    admin.from('clientes').select('id, nome'),
  ])
  if (projetos.error || clientes.error) throw new Error(`Não foi possível ler os projetos: ${(projetos.error ?? clientes.error)!.message}`)
  const nomeCliente = new Map((clientes.data ?? []).map((c) => [c.id, c.nome]))
  return (projetos.data ?? []).map((p) => {
    const cliente = nomeCliente.get(p.cliente_id)
    if (cliente === undefined) throw new Error(`O projeto ${p.nome} aponta para um cliente que não existe.`)
    return { id: p.id, nome: p.nome, cliente, encerrado: p.encerrado_em !== null }
  })
}

// Projetos que não existem são ignorados; as vagas canceladas já ficam de fora em montarPainel.
export async function carregarVagasFinanceiro(admin: SupabaseClient<Database>, projetos: string[], hoje: string): Promise<RespostaVagas> {
  const lista = await listarProjetosFinanceiro(admin)
  const existentes = new Set(lista.map((p) => p.id))
  const paineis = await Promise.all(projetos.filter((id) => existentes.has(id)).map((id) => carregarPainel(admin, hoje, id)))
  return { versao: 1, projetos: lista, vagas: paineis.flatMap((p) => (p ? p.vagas.map(paraFinanceiro) : [])) }
}
