import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'

const salvarVaga = vi.fn()
const refresh = vi.fn()
vi.mock('@/app/(painel)/vagas/[id]/acoesVaga', () => ({ salvarVaga: (...a: unknown[]) => salvarVaga(...a) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const { FormVaga } = await import('../FormVaga')

const opcoes = { ondas: [{ id: 'o1', nome: '1ª Onda' }], gestores: [{ id: 'g1', nome: 'Ana Souza' }] }

beforeEach(() => vi.clearAllMocks())

test('projeto por meta pede a meta e não a onda', async () => {
  render(<FormVaga vaga={null} opcoes={opcoes} rotuloBotao="Nova vaga" organizacao="meta" projetoId="p1" />)
  await userEvent.click(screen.getByRole('button', { name: 'Nova vaga' }))
  expect(screen.getByLabelText('Meta (data pedida pelo cliente)')).toBeInTheDocument()
  expect(screen.queryByLabelText('Onda')).not.toBeInTheDocument()
})

test('projeto por ondas pede a onda e não a meta', async () => {
  render(<FormVaga vaga={null} opcoes={opcoes} rotuloBotao="Nova vaga" organizacao="ondas" projetoId="p1" />)
  await userEvent.click(screen.getByRole('button', { name: 'Nova vaga' }))
  expect(screen.getByLabelText('Onda')).toBeInTheDocument()
  expect(screen.queryByLabelText(/Meta/)).not.toBeInTheDocument()
})

test('com aviso depois de salvar, o painel continua aberto até "Entendi"', async () => {
  salvarVaga.mockResolvedValue({ ok: true, id: 'v1', aviso: 'Pelas etapas, a admissão sai em 25/11 e a meta é 18/11.' })
  render(<FormVaga vaga={null} opcoes={opcoes} rotuloBotao="Nova vaga" organizacao="meta" projetoId="p1" />)
  await userEvent.click(screen.getByRole('button', { name: 'Nova vaga' }))
  await userEvent.type(screen.getByLabelText('Função'), 'Técnico')
  await userEvent.type(screen.getByLabelText('Meta (data pedida pelo cliente)'), '2026-11-18')
  await userEvent.type(screen.getByLabelText('Início do processo'), '2026-10-22')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(await screen.findByRole('status')).toHaveTextContent('a meta é 18/11')
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(salvarVaga).toHaveBeenCalledWith(null, expect.objectContaining({ projetoId: 'p1', meta: '2026-11-18' }))
  await userEvent.click(screen.getByRole('button', { name: 'Entendi' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('sem aviso, o painel fecha ao salvar', async () => {
  salvarVaga.mockResolvedValue({ ok: true, id: 'v1', aviso: null })
  render(<FormVaga vaga={null} opcoes={opcoes} rotuloBotao="Nova vaga" organizacao="meta" projetoId="p1" />)
  await userEvent.click(screen.getByRole('button', { name: 'Nova vaga' }))
  await userEvent.type(screen.getByLabelText('Função'), 'Técnico')
  await userEvent.type(screen.getByLabelText('Meta (data pedida pelo cliente)'), '2026-11-18')
  await userEvent.type(screen.getByLabelText('Início do processo'), '2026-10-22')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

const comPessoas = { ...opcoes, pessoasContrato: [{ id: 'f1', rotulo: 'EDUARDO HENRIQUE BIFANO · matr. 4033' }] }
const vagaEditada = { id: 'v1', funcao: 'Técnico', disciplina: '', area: '', ondaId: null, meta: '2026-11-18', gestorId: null, candidato: null, dataInicio: '2026-10-22' }

test('quem já está no contrato: escolhe a ficha e o campo Candidato some', async () => {
  salvarVaga.mockResolvedValue({ ok: true, id: 'v1', aviso: null })
  render(<FormVaga vaga={vagaEditada} opcoes={comPessoas} rotuloBotao="Editar" organizacao="meta" projetoId="p1" />)
  await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
  expect(screen.getByLabelText('Candidato')).toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('Já está no contrato?'), 'f1')
  expect(screen.queryByLabelText('Candidato')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Salvar' }))
  expect(salvarVaga).toHaveBeenCalledWith('v1', expect.objectContaining({ efetivoPessoaId: 'f1' }))
})

test('vaga já marcada abre com a ficha escolhida, mesmo que ela não esteja mais na lista', async () => {
  render(<FormVaga vaga={{ ...vagaEditada, candidato: 'FULANO', efetivoPessoaId: 'f9' }} opcoes={comPessoas} rotuloBotao="Editar" organizacao="meta" projetoId="p1" />)
  await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
  expect(screen.getByLabelText('Já está no contrato?')).toHaveValue('f9')
  expect(screen.getByRole('option', { name: 'FULANO' })).toBeInTheDocument()
})

test('sem a lista de pessoas do contrato, não pergunta', async () => {
  render(<FormVaga vaga={vagaEditada} opcoes={opcoes} rotuloBotao="Editar" organizacao="meta" projetoId="p1" />)
  await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
  expect(screen.queryByLabelText('Já está no contrato?')).not.toBeInTheDocument()
})
