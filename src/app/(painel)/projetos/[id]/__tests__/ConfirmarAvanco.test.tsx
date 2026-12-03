import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { ETAPAS_PADRAO } from '@/dominio/etapas'
import { hojeSP } from '@/dominio/tempo'
import { vagaExemplo } from '@/test/vagas'

const concluirEtapas = vi.fn()
const desfazerEtapas = vi.fn()
const refresh = vi.fn()
vi.mock('@/app/(painel)/vagas/[id]/acoesVaga', () => ({
  concluirEtapas: (...a: unknown[]) => concluirEtapas(...a),
  desfazerEtapas: (...a: unknown[]) => desfazerEtapas(...a),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

import { ConfirmarAvanco, ConfirmarRetorno } from '../ConfirmarAvanco'

const vaga = vagaExemplo('v1', { cor: 'verde', etapaAtual: 4 })

beforeEach(() => {
  concluirEtapas.mockReset()
  desfazerEtapas.mockReset()
  refresh.mockReset()
})

test('lista as etapas e conclui com a data de hoje', async () => {
  concluirEtapas.mockResolvedValue({ ok: true })
  const aoFechar = vi.fn()
  render(<ConfirmarAvanco vaga={vaga} de={4} ate={5} etapas={ETAPAS_PADRAO} aoFechar={aoFechar} />)
  const dialogo = screen.getByRole('dialog')
  expect(dialogo).toHaveAttribute('aria-modal', 'true')
  expect(dialogo).toHaveTextContent('Concluir 2 etapas: Entrevista - Timenow e Entrevista - TNGO/Braskem')
  await userEvent.click(screen.getByRole('button', { name: 'Concluir' }))
  await waitFor(() => expect(concluirEtapas).toHaveBeenCalledWith('v1', 4, 5, hojeSP()))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
})

test('uma só etapa no singular', () => {
  render(<ConfirmarAvanco vaga={vaga} de={4} ate={4} etapas={ETAPAS_PADRAO} aoFechar={() => {}} />)
  expect(screen.getByRole('dialog')).toHaveTextContent('Concluir Entrevista - Timenow')
})

test('mostra o erro em alerta', async () => {
  concluirEtapas.mockResolvedValue({ ok: false, erro: 'Esta vaga mudou enquanto você olhava. Atualize a página.' })
  render(<ConfirmarAvanco vaga={vaga} de={4} ate={5} etapas={ETAPAS_PADRAO} aoFechar={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Concluir' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Esta vaga mudou enquanto você olhava. Atualize a página.')
  expect(refresh).not.toHaveBeenCalled()
})

test('Esc e Cancelar fecham', async () => {
  const aoFechar = vi.fn()
  render(<ConfirmarAvanco vaga={vaga} de={4} ate={5} etapas={ETAPAS_PADRAO} aoFechar={aoFechar} />)
  await userEvent.keyboard('{Escape}')
  expect(aoFechar).toHaveBeenCalledTimes(1)
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(aoFechar).toHaveBeenCalledTimes(2)
})

test('enquanto conclui, Esc e Cancelar não fecham', async () => {
  let terminar: (r: { ok: true }) => void = () => {}
  concluirEtapas.mockReturnValue(new Promise((res) => { terminar = res }))
  const aoFechar = vi.fn()
  render(<ConfirmarAvanco vaga={vaga} de={4} ate={5} etapas={ETAPAS_PADRAO} aoFechar={aoFechar} />)
  await userEvent.click(screen.getByRole('button', { name: 'Concluir' }))
  const cancelar = await screen.findByRole('button', { name: 'Cancelar' })
  expect(cancelar).toBeDisabled()
  await userEvent.keyboard('{Escape}')
  await userEvent.click(cancelar)
  expect(aoFechar).not.toHaveBeenCalled()
  terminar({ ok: true })
  await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1))
})

test('uma nova tentativa limpa o erro da anterior', async () => {
  concluirEtapas.mockResolvedValueOnce({ ok: false, erro: 'Falhou.' })
  let terminar: (r: { ok: true }) => void = () => {}
  concluirEtapas.mockReturnValueOnce(new Promise((res) => { terminar = res }))
  render(<ConfirmarAvanco vaga={vaga} de={4} ate={5} etapas={ETAPAS_PADRAO} aoFechar={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Concluir' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Falhou.')
  await userEvent.click(screen.getByRole('button', { name: 'Concluir' }))
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
  terminar({ ok: true })
})

test('retorno: lista as etapas, avisa das datas e desfaz sem pedir data', async () => {
  desfazerEtapas.mockResolvedValue({ ok: true })
  const aoFechar = vi.fn()
  render(<ConfirmarRetorno vaga={vaga} de={3} ate={2} etapas={ETAPAS_PADRAO} aoFechar={aoFechar} />)
  const dialogo = screen.getByRole('dialog')
  expect(dialogo).toHaveTextContent('Desfazer 2 etapas: Captura de Mercado e Triagem de Candidatos')
  expect(dialogo).toHaveTextContent('As datas de conclusão dessas etapas serão apagadas.')
  expect(screen.queryByLabelText('Data')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
  await waitFor(() => expect(desfazerEtapas).toHaveBeenCalledWith('v1', 3, 2))
  await waitFor(() => expect(aoFechar).toHaveBeenCalled())
  expect(refresh).toHaveBeenCalled()
})

test('retorno de uma só etapa no singular', () => {
  render(<ConfirmarRetorno vaga={vaga} de={3} ate={3} etapas={ETAPAS_PADRAO} aoFechar={() => {}} />)
  expect(screen.getByRole('dialog')).toHaveTextContent('Desfazer Triagem de Candidatos')
  expect(screen.getByRole('dialog')).toHaveTextContent('A data de conclusão dessa etapa será apagada.')
})

test('retorno mostra o erro em alerta e atualiza a tela', async () => {
  desfazerEtapas.mockResolvedValue({ ok: false, erro: 'Esta vaga mudou enquanto você olhava. Atualize a página.' })
  render(<ConfirmarRetorno vaga={vaga} de={3} ate={2} etapas={ETAPAS_PADRAO} aoFechar={() => {}} />)
  await userEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Esta vaga mudou enquanto você olhava. Atualize a página.')
})
