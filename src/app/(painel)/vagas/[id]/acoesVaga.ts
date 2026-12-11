'use server'

import { revalidatePath } from 'next/cache'
import { avisoMeta } from '@/dominio/situacao'
import { hojeSP } from '@/dominio/tempo'
import { exigirEquipe } from '@/lib/auth/perfil'
import { carregarVaga } from '@/lib/painel/dados'
import { criarClienteServidor } from '@/lib/supabase/servidor'
import { traduzirErro } from '@/lib/validacao/mensagens'
import { esquemaVaga, validar } from '@/lib/validacao/vaga'

type Resposta = { ok: true } | { ok: false; erro: string }

function resposta(error: { message: string } | null): Resposta {
  if (!error) {
    revalidatePath('/', 'layout')
    return { ok: true }
  }
  return { ok: false, erro: traduzirErro(error.message, 'Não foi possível salvar. Tente de novo.') }
}

// Conclui da etapa esperada até a posição `ate`, todas com a mesma data (salto de etapas).
export async function concluirEtapas(vagaId: string, ordemEsperada: number, ate: number, data: string): Promise<Resposta> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const { error } = await sb.rpc('concluir_etapas', { p_vaga: vagaId, p_ordem_esperada: ordemEsperada, p_ate: ate, p_data: data })
  return resposta(error)
}

export async function concluirEtapa(vagaId: string, ordemEsperada: number, data: string): Promise<Resposta> {
  return concluirEtapas(vagaId, ordemEsperada, ordemEsperada, data)
}

// Texto vazio apaga o motivo. `ordemEsperada` é a etapa atual que a tela mostrava.
export async function salvarMotivoAtraso(vagaId: string, ordemEsperada: number, texto: string): Promise<Resposta> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const { error } = await sb.rpc('salvar_motivo_atraso', { p_vaga: vagaId, p_ordem_esperada: ordemEsperada, p_texto: texto })
  return resposta(error)
}

// Data de hoje ou do passado tira o adiamento.
export async function adiarEtapa(vagaId: string, data: string): Promise<Resposta> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const { error } = await sb.rpc('adiar_etapa', { p_vaga: vagaId, p_data: data })
  return resposta(error)
}

export async function desfazerEtapa(vagaId: string, ordemEsperada: number): Promise<Resposta> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const { error } = await sb.rpc('desfazer_etapa', { p_vaga: vagaId, p_ordem_esperada: ordemEsperada })
  return resposta(error)
}

// Desfaz as etapas concluídas de `de` (a última) até `ate`, uma a uma, de trás para frente.
// Cada passo confere a etapa esperada; no primeiro erro para, e o que já foi desfeito fica desfeito.
export async function desfazerEtapas(vagaId: string, de: number, ate: number): Promise<Resposta> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  for (let ordem = de; ordem >= ate; ordem--) {
    const { error } = await sb.rpc('desfazer_etapa', { p_vaga: vagaId, p_ordem_esperada: ordem })
    if (error) {
      if (ordem < de) revalidatePath('/', 'layout')
      return resposta(error)
    }
  }
  return resposta(null)
}

export async function candidatoDesistiu(vagaId: string): Promise<Resposta> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const { error } = await sb.rpc('candidato_desistiu', { p_vaga: vagaId })
  return resposta(error)
}

type RespostaSalvar = { ok: true; id: string; aviso: string | null } | { ok: false; erros: Record<string, string> }

export async function salvarVaga(id: string | null, entrada: unknown): Promise<RespostaSalvar> {
  await exigirEquipe()
  const r = validar(esquemaVaga, entrada)
  if (!r.ok) return r
  const d = r.dados
  const sb = await criarClienteServidor()
  // A função do banco grava e registra o histórico (quem mudou, antes e depois).
  const { data, error } = await sb.rpc('salvar_vaga', {
    p_id: id as string,
    p: { funcao: d.funcao, disciplina: d.disciplina, area: d.area, onda_id: d.ondaId, gestor_id: d.gestorId, candidato: d.candidato, data_inicio: d.dataInicio, meta: d.meta, projeto_id: d.projetoId, efetivo_pessoa_id: d.efetivoPessoaId },
  })
  if (error?.message.includes('onda obrigatória')) return { ok: false, erros: { ondaId: 'Escolha a onda.' } }
  if (error?.message.includes('meta obrigatória')) return { ok: false, erros: { meta: 'Informe a meta.' } }
  if (error?.message.includes('pessoa do contrato não encontrada')) return { ok: false, erros: { efetivoPessoaId: 'Essa ficha não existe mais no Efetivo. Escolha outra.' } }
  if (error?.message.includes('projeto encerrado')) return { ok: false, erros: { _: 'Este projeto está encerrado. Reabra para alterar.' } }
  if (error || !data) return { ok: false, erros: { _: 'Não foi possível salvar a vaga. Tente de novo.' } }
  revalidatePath('/', 'layout')
  const vagaId = data as string
  // A vaga já foi salva; se não der para calcular o aviso, ela segue sem ele.
  let aviso: string | null = null
  try {
    const recarregada = await carregarVaga(sb, hojeSP(), vagaId)
    if (recarregada) aviso = avisoMeta(recarregada.vaga.previsao, recarregada.vaga.meta)
  } catch {
    aviso = null
  }
  return { ok: true, id: vagaId, aviso }
}

export async function cancelarVaga(id: string): Promise<Resposta> {
  await exigirEquipe()
  const sb = await criarClienteServidor()
  const { error } = await sb.rpc('cancelar_vaga', { p_id: id })
  return resposta(error)
}
