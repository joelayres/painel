import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { LinhaRelatorio, Relatorio } from '@/dominio/relatorio'
import { TabelaRelatorio } from '../TabelaRelatorio'

const linha = (o: Partial<LinhaRelatorio>): LinhaRelatorio => ({
  id: 'v1', nome: 'Vinicius Vieira', vagaAberta: false, tipo: 'MOD', funcao: 'Assistente Técnico', disciplina: 'APOIOS', area: 'Q3', gestor: 'Marcos Lima',
  onda: 'Onda 1', meta: '2027-01-15', cobrada: true, taxa: 24108.83, etapas: ['2026-10-22', null], mobilizada: false, mobilizadaEm: null, dataFinal: '2027-01-15', transferencia: false, ...o,
})
const relatorio = (o: Partial<Relatorio> = {}): Relatorio => ({
  opcoes: { funcoes: [], disciplinas: [], areas: [], gestores: [] },
  etapas: [{ ordem: 1, nome: 'Captura' }, { ordem: 2, nome: 'Entrevistas' }],
  linhas: [
    linha({}),
    linha({ id: 'v2', nome: 'Técnico de Campo', vagaAberta: true, tipo: 'MOI', cobrada: false, taxa: null }),
    linha({ id: 'v3', nome: 'Silvio Rocha', tipo: null, taxa: null }),
  ],
  percentuais: [0.75, 0],
  totalTaxas: 36918.34, totalTaxasMobilizadas: 24108.83, semTarifa: 1, tarifasIndisponiveis: false, colunaMobilizado: false, percentualMobilizado: 0, ...o,
})
const href = (c: string, sentido: string) => `?ordem=${c}&sentido=${sentido}`
const nbsp = (t: string | null) => (t ?? '').replace(/ /g, ' ')

test('cabeçalho na ordem da planilha', () => {
  const { rerender } = render(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{}} hrefOrdem={href} />)
  const cab = () => screen.getAllByRole('columnheader').map((c) => c.textContent)
  expect(cab()).toEqual(['Nome', 'Tipo', 'Função', 'Disciplina', 'Área', 'Gestor', 'Onda', 'Data final', 'Taxa', 'Captura', 'Entrevistas'])
  rerender(<TabelaRelatorio relatorio={relatorio()} porOndas={false} visao={{}} hrefOrdem={href} />)
  expect(cab()).toEqual(['Nome', 'Tipo', 'Função', 'Disciplina', 'Área', 'Gestor', 'Data final', 'Taxa', 'Captura', 'Entrevistas'])
})

test('gestor e data final da mobilização na linha', () => {
  render(<TabelaRelatorio relatorio={relatorio({ linhas: [linha({}), linha({ id: 'v2', gestor: null })] })} porOndas visao={{}} hrefOrdem={href} />)
  const [, l1, l2] = screen.getAllByRole('row')
  expect(l1).toHaveTextContent('Marcos Lima')
  expect(l1).toHaveTextContent('15/01/2027')
  expect(within(l2).getAllByText('—').length).toBeGreaterThan(0)
})

test('OK nas etapas concluídas, com a data no title', () => {
  render(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{}} hrefOrdem={href} />)
  const primeira = screen.getAllByRole('row')[1]
  const ok = within(primeira).getByText('OK')
  expect(ok.closest('td')).toHaveAttribute('title', 'Concluída em 22/10/2026')
  expect(within(primeira).getAllByText('OK')).toHaveLength(1)
})

test('taxa em reais, Não cobrada e — sem tarifa', () => {
  render(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{}} hrefOrdem={href} />)
  const [, l1, l2, l3] = screen.getAllByRole('row')
  expect(nbsp(l1.textContent)).toContain('R$ 24.108,83')
  expect(l2).toHaveTextContent('Não cobrada')
  expect(l3).toHaveTextContent('—')
})

test('vaga aberta mostra a função em texto suave e a etiqueta "vaga aberta"', () => {
  render(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{}} hrefOrdem={href} />)
  const l2 = screen.getAllByRole('row')[2]
  expect(within(l2).getAllByText('Técnico de Campo')[0]).toHaveClass('text-texto-suave')
  expect(within(l2).getByText('vaga aberta')).toBeInTheDocument()
  expect(within(screen.getAllByRole('row')[1]).queryByText('vaga aberta')).toBeNull()
})

test('vaga mobilizada é marcada na linha', () => {
  render(<TabelaRelatorio relatorio={relatorio({ linhas: [linha({ mobilizada: true })] })} porOndas visao={{}} hrefOrdem={href} />)
  expect(screen.getAllByRole('row')[1]).toHaveAttribute('data-mobilizada', 'true')
})

test('sem vagas', () => {
  render(<TabelaRelatorio relatorio={relatorio({ linhas: [], percentuais: [0, 0], totalTaxas: 0, totalTaxasMobilizadas: 0, semTarifa: 0 })} porOndas visao={{}} hrefOrdem={href} />)
  expect(screen.getByText('Nenhuma vaga')).toBeInTheDocument()
})

test('a tabela rola dentro de uma caixa com altura máxima, para o cabeçalho ficar fixo', () => {
  render(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{}} hrefOrdem={href} />)
  const caixa = screen.getByRole('table').parentElement!
  expect(caixa).toHaveClass('overflow-auto', 'max-h-[70vh]')
  expect(screen.getAllByRole('columnheader')[0]).toHaveClass('sticky', 'top-0')
})

test('Função, Disciplina, Área e Gestor ordenam ao clicar; a ativa mostra o sentido e o próximo clique inverte', () => {
  const { rerender } = render(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{}} hrefOrdem={href} />)
  expect(screen.getByRole('link', { name: /Função/ })).toHaveAttribute('href', '?ordem=funcao&sentido=asc')
  expect(screen.getByRole('link', { name: /Disciplina/ })).toHaveAttribute('href', '?ordem=disciplina&sentido=asc')
  expect(screen.getByRole('link', { name: /Área/ })).toHaveAttribute('href', '?ordem=area&sentido=asc')
  expect(screen.getByRole('link', { name: /Gestor/ })).toHaveAttribute('href', '?ordem=gestor&sentido=asc')
  expect(screen.queryByRole('link', { name: /Nome/ })).toBeNull()
  rerender(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{ ordem: 'funcao' }} hrefOrdem={href} />)
  expect(screen.getByRole('columnheader', { name: /Função/ })).toHaveAttribute('aria-sort', 'ascending')
  expect(screen.getByRole('link', { name: /Função/ })).toHaveAttribute('href', '?ordem=funcao&sentido=desc')
  rerender(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{ ordem: 'funcao', sentido: 'desc' }} hrefOrdem={href} />)
  expect(screen.getByRole('columnheader', { name: /Função/ })).toHaveAttribute('aria-sort', 'descending')
  expect(screen.getByRole('link', { name: /Função/ })).toHaveAttribute('href', '?ordem=funcao&sentido=asc')
})

test('coluna Mobilizado no fim, com OK e a data no title', () => {
  const r = relatorio({ colunaMobilizado: true, percentualMobilizado: 1 / 3, linhas: [linha({ mobilizada: true, mobilizadaEm: '2026-11-03' }), linha({ id: 'v2' })] })
  render(<TabelaRelatorio relatorio={r} porOndas visao={{}} hrefOrdem={href} />)
  expect(screen.getAllByRole('columnheader').at(-1)).toHaveTextContent('Mobilizado')
  const [, l1, l2] = screen.getAllByRole('row')
  const ultima = (l: HTMLElement) => within(l).getAllByRole('cell').at(-1)!
  expect(ultima(l1)).toHaveTextContent('OK')
  expect(ultima(l1)).toHaveAttribute('title', 'Mobilizada em 03/11/2026')
  expect(ultima(l2)).not.toHaveTextContent('OK')
})

test('sem a coluna automática, a última coluna é a última etapa', () => {
  render(<TabelaRelatorio relatorio={relatorio()} porOndas visao={{}} hrefOrdem={href} />)
  expect(screen.getAllByRole('columnheader').at(-1)).toHaveTextContent('Entrevistas')
})

test('transferência interna mostra o selo abaixo do nome', () => {
  render(<TabelaRelatorio relatorio={relatorio({ linhas: [linha({}), linha({ id: 'v2', nome: 'Silvio Rocha', transferencia: true })] })} porOndas visao={{}} hrefOrdem={href} />)
  const [, l1, l2] = screen.getAllByRole('row')
  expect(within(l2).getByText('Transferência interna')).toBeInTheDocument()
  expect(within(l1).queryByText('Transferência interna')).toBeNull()
})
