import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/tipos'
import { carregarPainel, montarPainel, montarProjetos, type LinhasPainel } from '../dados'

const base = [
  { ordem: 1, nome: 'Abertura de vaga', duracao: 1 }, { ordem: 2, nome: 'Captura de Mercado', duracao: 4 },
  { ordem: 3, nome: 'Triagem de Candidatos', duracao: 1 }, { ordem: 4, nome: 'Entrevista - Timenow', duracao: 1 },
  { ordem: 5, nome: 'Entrevista - TNGO/Braskem', duracao: 1 }, { ordem: 6, nome: 'Envio para contratação', duracao: 0 },
  { ordem: 7, nome: 'Agendamento exames', duracao: 2 }, { ordem: 8, nome: 'Realização de Exames', duracao: 1 },
  { ordem: 9, nome: 'Liberação dos exames', duracao: 7 }, { ordem: 10, nome: 'Ambientação/TBS', duracao: 1 },
  { ordem: 11, nome: 'Admissão Timenow', duracao: 0 }, { ordem: 12, nome: 'Atualização da CTPS', duracao: 3 },
  { ordem: 13, nome: 'Treinamento', duracao: 5 },
]
// A lista padrão de um projeto, como o banco a guarda: id `${projeto}-${posição}`, duração nula quando segue o padrão.
const listaDe = (projeto_id: string, duracoes: Record<number, number> = {}): LinhasPainel['projetoEtapas'] =>
  base.map((e) => ({
    id: `${projeto_id}-${e.ordem}`, projeto_id, posicao: e.ordem, nome: e.nome, duracao: duracoes[e.ordem] ?? null, padrao: e.ordem,
    fixa: e.ordem === 2 ? 'captura' : e.ordem === 11 ? 'admissao' : null,
  }))
const vaga = (id: string, projeto_id: string, extra: Partial<LinhasPainel['vagas'][number]> = {}): LinhasPainel['vagas'][number] => ({
  id, projeto_id, meta: null, funcao: 'Técnico de Campo', disciplina: 'NR-13', area: 'Caldeiraria', onda_id: 'o1', gestor_id: null,
  candidato: null, data_inicio: '2026-10-22', retomada_em: null, cancelada_em: null, adiada_ate: null, adiada_etapa_id: null, ...extra,
})

const linhas: LinhasPainel = {
  clientes: [{ id: 'c1', nome: 'Braskem' }],
  projetos: [
    { id: 'pA', cliente_id: 'c1', nome: 'Parada A', area: null, organizacao: 'ondas', encerrado_em: null, folga_minima: 3 },
    { id: 'pB', cliente_id: 'c1', nome: 'Parada B', area: 'Cloro', organizacao: 'ondas', encerrado_em: null, folga_minima: 3 },
    { id: 'pM', cliente_id: 'c1', nome: 'Contratação', area: null, organizacao: 'meta', encerrado_em: '2026-10-01T00:00:00Z', folga_minima: 3 },
  ],
  clienteDuracoes: [],
  motivos: [],
  projetoEtapas: [...listaDe('pA'), ...listaDe('pB', { 2: 1 }), ...listaDe('pM')],
  ondas: [
    { id: 'o1', nome: 'Onda 1', inicio: '2026-10-22', fim: '2026-11-18', projeto_id: 'pA' },
    { id: 'o2', nome: 'Onda 1', inicio: '2026-10-22', fim: '2026-11-18', projeto_id: 'pB' },
    { id: 'o3', nome: 'Onda 2', inicio: '2026-11-01', fim: '2026-12-18', projeto_id: 'pB' },
  ],
  gestores: [{ id: 'g1', nome: 'Ana' }],
  feriados: [{ data: '2026-11-02' }, { data: '2026-11-15' }, { data: '2026-11-20' }],
  vagas: [
    vaga('vA', 'pA', { gestor_id: 'g1', candidato: 'Lucas' }),
    vaga('vB', 'pB', { onda_id: 'o2' }),
    vaga('vM', 'pM', { onda_id: null, meta: '2026-11-18' }),
    vaga('vX', 'pA', { cancelada_em: '2026-10-25T10:00:00Z' }),
  ],
  conclusoes: [{ vaga_id: 'vA', etapa_id: 'pA-1', automatica: false, concluida_em: '2026-10-22' }, { vaga_id: 'vM', etapa_id: 'pM-1', automatica: false, concluida_em: '2026-10-22' }],
}

describe('montarPainel: motivo do atraso', () => {
  const comMotivos: LinhasPainel = {
    ...linhas,
    motivos: [
      { vaga_id: 'vA', etapa_id: 'pA-1', texto: 'Motivo da abertura', nome_usuario: 'Bia', atualizado_em: '2026-10-22T12:00:00Z' },
      { vaga_id: 'vA', etapa_id: 'pA-2', texto: 'Poucos currículos', nome_usuario: 'Bia', atualizado_em: '2026-10-30T12:00:00Z' },
    ],
  }

  it('mostra o motivo da etapa atual quando ela passou do prazo', () => {
    const a = montarPainel(comMotivos, '2026-12-15').find((v) => v.id === 'vA')!
    expect(a.situacao.cor).toBe('vermelho')
    expect(a.motivo).toEqual({ texto: 'Poucos currículos', nomeUsuario: 'Bia', em: '2026-10-30T12:00:00Z' })
  })

  it('não mostra motivo quando a etapa atual está no prazo, mesmo além da meta', () => {
    const a = montarPainel(comMotivos, '2026-10-27').find((v) => v.id === 'vA')!
    expect(a.situacao).toMatchObject({ cor: 'vermelho', etapaAtrasada: 0 })
    expect(a.motivo).toBeNull()
  })

  it('o motivo de uma etapa já concluída não aparece', () => {
    const soDaAbertura = { ...comMotivos, motivos: comMotivos.motivos.slice(0, 1) }
    expect(montarPainel(soDaAbertura, '2026-12-15').find((v) => v.id === 'vA')!.motivo).toBeNull()
  })
})

describe('montarPainel', () => {
  it('etapa vencida empurra a admissão a partir de hoje', () => {
    const a = montarPainel(linhas, '2026-11-04').find((v) => v.id === 'vA')!
    expect(a.previsao.etapas[1].fim).toBe('2026-10-28')
    expect(a.previsao.admissaoEstimada).toBe('2026-11-26')
    expect(a.situacao).toMatchObject({ cor: 'vermelho', etapaAtrasada: 4 })
  })


  it('monta as vagas ativas com previsão e cor, sem as canceladas', () => {
    const vagas = montarPainel(linhas, '2026-10-27')
    expect(vagas.map((v) => v.id)).toEqual(['vA', 'vB', 'vM'])
    const a = vagas[0]
    expect(a).toMatchObject({ projetoId: 'pA', meta: '2026-11-18', gestor: { id: 'g1', nome: 'Ana' }, onda: { nome: 'Onda 1' } })
    expect(a.previsao.admissaoEstimada).toBe('2026-11-19')
    expect(a.situacao).toMatchObject({ cor: 'vermelho', folga: -1 })
  })

  it('usa as durações do projeto: a etapa 2 do projeto B termina antes da do A', () => {
    const [a, b] = montarPainel(linhas, '2026-10-22')
    const fim2 = (v: typeof a) => v.previsao.etapas.find((e) => e.ordem === 2)!.fim
    expect(fim2(b) < fim2(a)).toBe(true)
  })

  it('com 14 etapas (uma incluída), a conclusão da etapa nova cai na posição certa', () => {
    const nova = { id: 'pA-nova', projeto_id: 'pA', posicao: 4, nome: 'Teste prático', duracao: 2, padrao: null, fixa: null as null }
    const lista = [...listaDe('pA').map((e) => (e.posicao >= 4 ? { ...e, posicao: e.posicao + 1 } : e)), nova]
    const l = {
      ...linhas,
      projetoEtapas: lista,
      vagas: [vaga('vA', 'pA')],
      conclusoes: [
        { vaga_id: 'vA', etapa_id: 'pA-1', automatica: false, concluida_em: '2026-10-22' },
        { vaga_id: 'vA', etapa_id: 'pA-2', automatica: false, concluida_em: '2026-10-23' },
        { vaga_id: 'vA', etapa_id: 'pA-3', automatica: false, concluida_em: '2026-10-26' },
        { vaga_id: 'vA', etapa_id: 'pA-nova', automatica: false, concluida_em: '2026-10-27' },
      ],
    }
    const [v] = montarPainel(l, '2026-10-27')
    expect(v.previsao.etapas).toHaveLength(14)
    expect(v.previsao.etapas.find((e) => e.ordem === 4)).toMatchObject({ nome: 'Teste prático', concluidaEm: '2026-10-27' })
    expect(v.previsao.etapaAtual).toBe(5)
  })

  it('passa a marca de conclusão automática para a previsão', () => {
    const l = { ...linhas, vagas: [vaga('vA', 'pA')], conclusoes: [{ vaga_id: 'vA', etapa_id: 'pA-1', automatica: true, concluida_em: '2026-10-22' }] }
    const [v] = montarPainel(l, '2026-10-27')
    expect(v.previsao.etapas[0].concluidaEm).toBe('2026-10-22')
  })

  it('projeto por meta usa a meta da vaga e não tem onda', () => {
    const m = montarPainel(linhas, '2026-10-27')[2]
    expect(m.onda).toBeNull()
    expect(m.meta).toBe('2026-11-18')
    expect(m.situacao.cor).toBe('vermelho')
  })

  it('usa a data de retomada depois de uma desistência', () => {
    const [v] = montarPainel({ ...linhas, vagas: [vaga('vA', 'pA', { retomada_em: '2026-11-04' })] }, '2026-11-04')
    expect(v.previsao.inicioEtapaAtual).toBe('2026-11-04')
  })
})

describe('folga mínima do projeto', () => {
  it('a cor usa a folga mínima de cada projeto', () => {
    // vA (projeto A) no dia 27/10: admissão 19/11, meta 18/11 trocada para 24/11 = 2 dias úteis de folga.
    const l = { ...linhas, ondas: linhas.ondas.map((o) => (o.id === 'o1' ? { ...o, fim: '2026-11-24' } : o)) }
    const cor = (folga: number) =>
      montarPainel({ ...l, projetos: l.projetos.map((p) => (p.id === 'pA' ? { ...p, folga_minima: folga } : p)) }, '2026-10-27').find((v) => v.id === 'vA')!.situacao
    expect(cor(3)).toMatchObject({ cor: 'amarelo', folga: 2 })
    expect(cor(1)).toMatchObject({ cor: 'verde', folga: 2 })
  })
})

describe('montarProjetos', () => {
  it('devolve um cartão por projeto, ordenado por cliente e nome', () => {
    const c = montarProjetos(linhas, '2026-10-27')
    expect(c.map((p) => p.id)).toEqual(['pM', 'pA', 'pB'])
    const a = c.find((p) => p.id === 'pA')!
    expect(a).toMatchObject({ ondas: 1, encerrado: false, cliente: { id: 'c1', nome: 'Braskem' } })
    expect(a.resumo.total).toBe(1)
    expect(c.find((p) => p.id === 'pB')).toMatchObject({ ondas: 2, area: 'Cloro' })
    expect(c.find((p) => p.id === 'pM')).toMatchObject({ encerrado: true, organizacao: 'meta', ondas: 0 })
  })

  it('projeto por meta não conta ondas, mesmo se sobrou alguma ligada a ele', () => {
    const sobra = { id: 'o9', nome: 'Onda 9', inicio: '2026-10-22', fim: '2026-11-18', projeto_id: 'pM' }
    const c = montarProjetos({ ...linhas, ondas: [...linhas.ondas, sobra] }, '2026-10-27')
    expect(c.find((p) => p.id === 'pM')!.ondas).toBe(0)
  })
})

describe('carregarPainel', () => {
  it('devolve null quando o projeto não é visível', async () => {
    const consulta: Record<string, unknown> = {}
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const q: any = new Proxy(consulta, {
      get: (_, k) => (k === 'then' ? (f: (r: unknown) => unknown) => Promise.resolve(f({ data: [], error: null })) : () => q),
    })
    const sb = { from: () => q } as unknown as SupabaseClient<Database>
    expect(await carregarPainel(sb, '2026-10-27', 'pZ')).toBeNull()
  })
})

it('vaga ocupada por quem já está no contrato sai marcada como transferência interna', () => {
  const vagas = montarPainel({ ...linhas, vagas: [vaga('vA', 'pA', { candidato: 'EDUARDO', efetivo_pessoa_id: 'f1' }), vaga('vB', 'pB', { onda_id: 'o2' })] }, '2026-10-28')
  expect(vagas.find((v) => v.id === 'vA')?.transferencia).toBe(true)
  expect(vagas.find((v) => v.id === 'vB')?.transferencia).toBe(false)
})
