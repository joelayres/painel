import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Participacao } from '../dados'

const acoes = vi.hoisted(() => ({
  confirmarClassificacao: vi.fn(async () => ({ ok: true })),
  mudarClassificacao: vi.fn(async () => ({ ok: true })),
  reanalisar: vi.fn(async () => ({ ok: true })),
  definirResultado: vi.fn(async () => ({ ok: true })),
  salvarEntrevista: vi.fn(async () => ({ ok: true })),
  linkCurriculo: vi.fn(async () => ({ ok: true, url: 'x' })),
  levarParaVaga: vi.fn(async () => ({ ok: true })),
  definirIndicacao: vi.fn(async () => ({ ok: true })),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('../../acoesSelecao', () => acoes)

import { ListaParticipacoes } from '../ListaParticipacoes'

function part(id: string, nome: string, nota: number, classificacao: Participacao['classificacao'], iaSugere: Participacao['analises'][number]['classificacao'] = 'parcial', requisitos: Participacao['analises'][number]['resposta']['requisitos'] = []): Participacao {
  return {
    id, situacao: 'analisada', analisando_desde: null, erro: null, classificacao, classificacao_por: null, resultado: 'em_andamento', do_banco: false, indicado_por: null, curriculo_id: `cv-${id}`,
    candidato: { id: `c-${id}`, nome, email: null, telefone: null, cidade: null, uf: null },
    curriculo: { nome_arquivo: 'cv.pdf' },
    analises: [{ id: `a-${id}`, nota, classificacao: iaSugere, modelo: 'claude-sonnet-5-5', criado_em: '2026-11-25T10:00:00Z', descritivo: 'NR-13', resposta: { resumo: `Resumo ${nome}`, requisitos, pontosFortes: [], lacunas: [] } }],
    entrevistas: [],
  }
}

const lista = [part('1', 'Maria', 78, 'a_confirmar'), part('2', 'João', 60, 'a_confirmar'), part('3', 'Ana', 90, 'aderente'), part('4', 'Rui', 20, 'nao_aderente')]

beforeEach(() => Object.values(acoes).forEach((f) => f.mockClear()))

test('mostra as contagens nas abas', () => {
  render(<ListaParticipacoes participacoes={lista} vagas={[]} indicadores={['Ivan Braskem']} />)
  expect(screen.getByRole('tab', { name: 'A confirmar (2)' })).toBeInTheDocument()
  expect(screen.getByRole('tab', { name: 'Aderentes e parciais (1)' })).toBeInTheDocument()
  expect(screen.getByRole('tab', { name: 'Não aderentes (1)' })).toBeInTheDocument()
})

test('confirma a sugestão da IA das marcadas', async () => {
  render(<ListaParticipacoes participacoes={lista} vagas={[]} indicadores={['Ivan Braskem']} />)
  await userEvent.click(screen.getByRole('checkbox', { name: 'Marcar Maria' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Marcar João' }))
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar sugestão da IA' }))
  expect(acoes.confirmarClassificacao).toHaveBeenCalledWith(['1', '2'])
})

test('mudar classificação exige o motivo', async () => {
  render(<ListaParticipacoes participacoes={lista} vagas={[]} indicadores={['Ivan Braskem']} />)
  await userEvent.click(screen.getByRole('button', { name: /Maria/ }))
  const painel = screen.getByRole('dialog')
  await userEvent.selectOptions(within(painel).getByLabelText('Nova classificação'), 'nao_aderente')
  await userEvent.click(within(painel).getByRole('button', { name: 'Mudar classificação' }))
  expect(await within(painel).findByText('Escreva o motivo da mudança.')).toBeInTheDocument()
  expect(acoes.mudarClassificacao).not.toHaveBeenCalled()
})

test('registra quem indicou o candidato', async () => {
  render(<ListaParticipacoes participacoes={lista} vagas={[]} indicadores={['Ivan Braskem']} />)
  await userEvent.click(screen.getByRole('button', { name: /Maria/ }))
  const painel = screen.getByRole('dialog')
  await userEvent.type(within(painel).getByLabelText('Indicado por'), 'Ivan Braskem')
  await userEvent.click(within(painel).getByRole('button', { name: 'Salvar indicação' }))
  expect(acoes.definirIndicacao).toHaveBeenCalledWith('1', 'Ivan Braskem')
})

test('a linha mostra a indicação', () => {
  const indicado = { ...lista[0], indicado_por: 'Ivan Braskem' }
  render(<ListaParticipacoes participacoes={[indicado]} vagas={[]} indicadores={[]} />)
  expect(screen.getByText(/Indicado por Ivan Braskem/)).toBeInTheDocument()
})

test('seleção encerrada não oferece reanalisar', () => {
  render(<ListaParticipacoes participacoes={lista} vagas={[]} indicadores={[]} encerrada />)
  expect(screen.queryByRole('button', { name: 'Reanalisar selecionados' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Confirmar sugestão da IA' })).toBeInTheDocument()
})

test('marca de uma vez os que a IA sugere como não aderentes', async () => {
  const comNao = [...lista, part('5', 'Caio', 15, 'a_confirmar', 'nao_aderente'), part('6', 'Lia', 22, 'a_confirmar', 'nao_aderente')]
  render(<ListaParticipacoes participacoes={comNao} vagas={[]} indicadores={[]} />)
  await userEvent.click(screen.getByRole('button', { name: 'Marcar não aderentes pela IA (2)' }))
  expect(screen.getByRole('checkbox', { name: 'Marcar Caio' })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Marcar Lia' })).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Marcar Maria' })).not.toBeChecked()
  await userEvent.click(screen.getByRole('button', { name: 'Confirmar sugestão da IA' }))
  expect(acoes.confirmarClassificacao).toHaveBeenCalledWith(['6', '5'])
})

test('sem sugestão de não aderente, o botão não aparece', () => {
  render(<ListaParticipacoes participacoes={lista} vagas={[]} indicadores={[]} />)
  expect(screen.queryByRole('button', { name: /Marcar não aderentes/ })).not.toBeInTheDocument()
})

test('compara os candidatos marcados lado a lado', async () => {
  const nr13 = (atende: 'sim' | 'parcial' | 'nao', evidencia: string) => [{ requisito: 'Experiência com NR-13', atende, evidencia }]
  const aderentes = [part('7', 'Bia', 88, 'aderente', 'aderente', nr13('sim', '5 anos em caldeiras')), part('8', 'Davi', 70, 'parcial', 'parcial', nr13('nao', 'Não consta'))]
  render(<ListaParticipacoes participacoes={aderentes} vagas={[]} indicadores={[]} descritivo="Mecânico com NR-13" />)
  await userEvent.click(screen.getByRole('tab', { name: /Aderentes e parciais/ }))
  const comparar = screen.getByRole('button', { name: 'Comparar selecionados' })
  await userEvent.click(screen.getByRole('checkbox', { name: 'Marcar Bia' }))
  expect(comparar).toBeDisabled()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Marcar Davi' }))
  await userEvent.click(comparar)
  const tela = screen.getByRole('dialog', { name: 'Comparar candidatos' })
  expect(within(tela).getByText('Mecânico com NR-13')).toBeInTheDocument()
  expect(within(tela).getByRole('columnheader', { name: /Bia/ })).toBeInTheDocument()
  expect(within(tela).getByRole('columnheader', { name: /Davi/ })).toBeInTheDocument()
  expect(within(tela).getByRole('rowheader', { name: 'Experiência com NR-13' })).toBeInTheDocument()
  expect(within(tela).getByText('5 anos em caldeiras')).toBeInTheDocument()
})

test('compara no máximo 5', async () => {
  const muitos = ['A', 'B', 'C', 'D', 'E', 'F'].map((n, i) => part(`m${i}`, n, 80 - i, 'aderente'))
  render(<ListaParticipacoes participacoes={muitos} vagas={[]} indicadores={[]} />)
  await userEvent.click(screen.getByRole('tab', { name: /Aderentes e parciais/ }))
  for (const n of ['A', 'B', 'C', 'D', 'E', 'F']) await userEvent.click(screen.getByRole('checkbox', { name: `Marcar ${n}` }))
  expect(screen.getByRole('button', { name: 'Comparar selecionados' })).toBeDisabled()
  expect(screen.getByText('Para comparar, marque de 2 a 5 candidatos.')).toBeInTheDocument()
})

test('gera o PDF da comparação pela impressão, com o nome do arquivo pela função', async () => {
  let tituloNaImpressao = ''
  const imprimir = vi.spyOn(window, 'print').mockImplementation(() => { tituloNaImpressao = document.title })
  document.title = 'Seleção · Painel de Mobilização'
  const dois = [part('7', 'Bia', 88, 'aderente'), part('8', 'Davi', 70, 'parcial')]
  render(<ListaParticipacoes participacoes={dois} vagas={[]} indicadores={[]} descritivo="Mecânico" funcao="Mecânico Montador" />)
  await userEvent.click(screen.getByRole('tab', { name: /Aderentes e parciais/ }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Marcar Bia' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Marcar Davi' }))
  await userEvent.click(screen.getByRole('button', { name: 'Comparar selecionados' }))
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Comparar candidatos' })).getByRole('button', { name: 'Gerar PDF' }))
  expect(imprimir).toHaveBeenCalledOnce()
  expect(tituloNaImpressao).toBe('Comparação de candidatos - Mecânico Montador')
  expect(document.title).toBe('Seleção · Painel de Mobilização')
  imprimir.mockRestore()
})
