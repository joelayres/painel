// Regras de tela da Seleção de Currículos: abas da lista e rótulos.

export type Classificacao = 'a_confirmar' | 'aderente' | 'parcial' | 'nao_aderente'
export type Resultado = 'em_andamento' | 'escolhido' | 'aprovado_nao_escolhido' | 'reprovado' | 'desistiu'

export type LinhaParticipacao = {
  id: string
  nome: string
  nota: number | null
  classificacao: Classificacao | null
  situacao: string
  resultado: Resultado
  resumo: string | null
}

const porNota = (a: LinhaParticipacao, b: LinhaParticipacao) => (b.nota ?? -1) - (a.nota ?? -1) || a.nome.localeCompare(b.nome, 'pt-BR')

// Só as analisadas entram nas abas; pendentes, com erro e repetidas ficam de fora.
export function separarAbas<T extends LinhaParticipacao>(linhas: T[]): { aConfirmar: T[]; aderentes: T[]; naoAderentes: T[] } {
  const analisadas = linhas.filter((l) => l.situacao === 'analisada')
  return {
    aConfirmar: analisadas.filter((l) => l.classificacao === 'a_confirmar').sort(porNota),
    aderentes: analisadas.filter((l) => l.classificacao === 'aderente' || l.classificacao === 'parcial').sort(porNota),
    naoAderentes: analisadas.filter((l) => l.classificacao === 'nao_aderente').sort(porNota),
  }
}

export const CLASSIFICACOES: Record<Classificacao, string> = {
  a_confirmar: 'A confirmar',
  aderente: 'Aderente',
  parcial: 'Parcialmente aderente',
  nao_aderente: 'Não aderente',
}
export const RESULTADOS: Record<Resultado, string> = {
  em_andamento: 'Em andamento',
  escolhido: 'Escolhido',
  aprovado_nao_escolhido: 'Aprovado mas não escolhido',
  reprovado: 'Reprovado',
  desistiu: 'Desistiu',
}
export const PARECERES = { recomendado: 'Recomendado', ressalvas: 'Recomendado com ressalvas', nao_recomendado: 'Não recomendado' } as const
export const TIPOS_ENTREVISTA = { timenow: 'Entrevista Timenow', cliente: 'Entrevista TNGO/Braskem' } as const
export const ATENDE = { sim: 'Atende', parcial: 'Atende em parte', nao: 'Não atende' } as const

export const rotuloClassificacao = (c: Classificacao) => CLASSIFICACOES[c]
export const rotuloResultado = (r: Resultado) => RESULTADOS[r]
export const rotuloParecer = (p: keyof typeof PARECERES) => PARECERES[p]
export const rotuloTipoEntrevista = (t: keyof typeof TIPOS_ENTREVISTA) => TIPOS_ENTREVISTA[t]

// Comparação de candidatos: a IA escreve os requisitos do descritivo a cada currículo, com pequenas
// variações de texto ("Curso técnico em mecânica" x "Curso Técnico de Mecânica"). Para pôr lado a lado,
// junta na mesma linha os requisitos com palavras parecidas.
export type Atende = keyof typeof ATENDE
export type ItemRequisito = { requisito: string; atende: Atende; evidencia: string }
export type LinhaRequisito = { requisito: string; porCandidato: (ItemRequisito | null)[] }

const PALAVRAS_VAZIAS = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'nas', 'nos', 'com', 'para', 'por', 'ou', 'um', 'uma'])

function palavras(texto: string): Set<string> {
  const limpo = texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ')
  return new Set(limpo.split(' ').filter((p) => p && !PALAVRAS_VAZIAS.has(p)))
}

function semelhanca(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0
  let comuns = 0
  for (const p of a) if (b.has(p)) comuns++
  return comuns / (a.size + b.size - comuns)
}

const SEMELHANCA_MINIMA = 0.5

export function alinharRequisitos(listas: ItemRequisito[][]): LinhaRequisito[] {
  const linhas: (LinhaRequisito & { chave: Set<string> })[] = []
  listas.forEach((itens, c) => {
    for (const item of itens) {
      const chave = palavras(item.requisito)
      let melhor: (typeof linhas)[number] | null = null
      let nota = SEMELHANCA_MINIMA
      for (const l of linhas) {
        if (l.porCandidato[c]) continue
        const s = semelhanca(chave, l.chave)
        if (s >= nota) { melhor = l; nota = s }
      }
      if (melhor) melhor.porCandidato[c] = item
      else linhas.push({ requisito: item.requisito, chave, porCandidato: listas.map((_, i) => (i === c ? item : null)) })
    }
  })
  return linhas.map(({ requisito, porCandidato }) => ({ requisito, porCandidato }))
}

export function placarRequisitos(itens: ItemRequisito[]): Record<Atende, number> {
  const placar = { sim: 0, parcial: 0, nao: 0 }
  for (const i of itens) placar[i.atende]++
  return placar
}
