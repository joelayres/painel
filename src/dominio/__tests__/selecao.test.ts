import { expect, test } from 'vitest'
import { alinharRequisitos, placarRequisitos, rotuloClassificacao, rotuloParecer, rotuloResultado, rotuloTipoEntrevista, separarAbas, type LinhaParticipacao } from '../selecao'

const linha = (id: string, nota: number | null, classificacao: LinhaParticipacao['classificacao'], situacao = 'analisada', nome = id): LinhaParticipacao =>
  ({ id, nome, nota, classificacao, situacao, resultado: 'em_andamento', resumo: null })

test('separa as abas pela classificação e ordena pela nota', () => {
  const abas = separarAbas([
    linha('a', 78, 'parcial'),
    linha('b', 92, 'aderente'),
    linha('c', 40, 'nao_aderente'),
    linha('d', 60, 'a_confirmar'),
    linha('e', null, null, 'pendente'),
    linha('f', 90, 'aderente', 'repetida'),
  ])
  expect(abas.aConfirmar.map((l) => l.id)).toEqual(['d'])
  expect(abas.aderentes.map((l) => l.id)).toEqual(['b', 'a'])
  expect(abas.naoAderentes.map((l) => l.id)).toEqual(['c'])
})

test('mesma nota: ordem pelo nome', () => {
  const abas = separarAbas([linha('1', 80, 'aderente', 'analisada', 'Zeca'), linha('2', 80, 'aderente', 'analisada', 'Ana')])
  expect(abas.aderentes.map((l) => l.nome)).toEqual(['Ana', 'Zeca'])
})

test('rótulos', () => {
  expect(rotuloClassificacao('parcial')).toBe('Parcialmente aderente')
  expect(rotuloClassificacao('a_confirmar')).toBe('A confirmar')
  expect(rotuloResultado('aprovado_nao_escolhido')).toBe('Aprovado mas não escolhido')
  expect(rotuloParecer('ressalvas')).toBe('Recomendado com ressalvas')
  expect(rotuloTipoEntrevista('cliente')).toBe('Entrevista TNGO/Braskem')
})

const req = (requisito: string, atende: 'sim' | 'parcial' | 'nao' = 'sim') => ({ requisito, atende, evidencia: '' })

test('alinha requisitos iguais ou parecidos na mesma linha', () => {
  const linhas = alinharRequisitos([
    [req('Experiência com NR-13'), req('Curso técnico em mecânica')],
    [req('Curso Técnico de Mecânica', 'parcial'), req('experiência com a NR-13', 'nao')],
  ])
  expect(linhas.map((l) => l.requisito)).toEqual(['Experiência com NR-13', 'Curso técnico em mecânica'])
  expect(linhas[0].porCandidato.map((r) => r?.atende)).toEqual(['sim', 'nao'])
  expect(linhas[1].porCandidato.map((r) => r?.atende)).toEqual(['sim', 'parcial'])
})

test('requisito que só um candidato tem vira linha própria, vazia para os outros', () => {
  const linhas = alinharRequisitos([[req('CNH categoria D')], [req('Inglês fluente')]])
  expect(linhas).toHaveLength(2)
  expect(linhas[0].porCandidato[1]).toBeNull()
  expect(linhas[1].porCandidato[0]).toBeNull()
})

test('candidato sem análise não quebra o alinhamento', () => {
  const linhas = alinharRequisitos([[req('NR-35')], []])
  expect(linhas[0].porCandidato).toEqual([req('NR-35'), null])
})

test('placar de requisitos', () => {
  expect(placarRequisitos([req('a'), req('b', 'parcial'), req('c', 'nao'), req('d')])).toEqual({ sim: 2, parcial: 1, nao: 1 })
})
