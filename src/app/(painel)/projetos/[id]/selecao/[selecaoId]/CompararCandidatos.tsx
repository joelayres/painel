'use client'

import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { ATENDE, PARECERES, TIPOS_ENTREVISTA, alinharRequisitos, placarRequisitos, rotuloClassificacao, rotuloResultado, type Atende } from '@/dominio/selecao'
import type { Participacao } from './dados'

export const MAXIMO_COMPARACAO = 5

const COR_ATENDE: Record<Atende, string> = {
  sim: 'bg-[var(--st-finalizada-fundo)] text-[var(--st-finalizada-texto)]',
  parcial: 'bg-[var(--st-pendente-fundo)] text-[var(--st-pendente-texto)]',
  nao: 'bg-[var(--st-reprovada-fundo)] text-[var(--st-reprovada-texto)]',
}

function Selo({ atende }: { atende: Atende }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${COR_ATENDE[atende]}`}>{ATENDE[atende]}</span>
}

function Lista({ itens }: { itens: string[] }) {
  if (!itens.length) return <span className="text-texto-suave">—</span>
  return <ul className="list-disc space-y-1 pl-4">{itens.map((t, i) => <li key={i}>{t}</li>)}</ul>
}

// Candidatos lado a lado, uma coluna por candidato, com os requisitos do descritivo da vaga nas linhas.
export function CompararCandidatos({ participacoes, descritivo, aoFechar }: { participacoes: Participacao[]; descritivo: string; aoFechar: () => void }) {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aoFechar])

  const analises = participacoes.map((p) => p.analises[0] ?? null)
  const requisitos = alinharRequisitos(analises.map((a) => a?.resposta.requisitos ?? []))
  const nome = (p: Participacao) => p.candidato?.nome ?? p.curriculo.nome_arquivo

  const linha = (rotulo: string, celula: (p: Participacao, i: number) => ReactNode) => (
    <tr className="border-t border-borda align-top">
      <th scope="row" className="sticky left-0 z-10 w-44 bg-superficie p-3 text-left font-medium text-texto-suave">{rotulo}</th>
      {participacoes.map((p, i) => <td key={p.id} className="p-3">{celula(p, i)}</td>)}
    </tr>
  )
  const secao = (titulo: string) => (
    <tr className="border-t border-borda">
      <th colSpan={participacoes.length + 1} scope="colgroup" className="bg-fundo px-3 py-2 text-left font-titulo text-lg font-semibold">{titulo}</th>
    </tr>
  )

  return (
    <div className="fixed inset-0 z-40 flex items-stretch justify-center sm:p-6" role="dialog" aria-modal="true" aria-label="Comparar candidatos">
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-black/40" onClick={aoFechar} />
      <div className="relative flex w-full max-w-7xl flex-col bg-superficie shadow-2xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-borda px-5 py-4">
          <h2 className="font-titulo text-2xl font-semibold">Comparar candidatos</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="rounded-full p-2 hover:bg-primaria-suave">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-auto">
          <details className="border-b border-borda px-5 py-3 text-sm">
            <summary className="cursor-pointer font-medium text-primaria">Perfil da vaga (descritivo)</summary>
            <p className="mt-2 whitespace-pre-wrap">{descritivo}</p>
          </details>
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-superficie p-3 text-left"><span className="sr-only">Item</span></th>
                {participacoes.map((p, i) => (
                  <th key={p.id} scope="col" className="min-w-52 p-3 text-left align-bottom">
                    <span className="block font-titulo text-3xl font-semibold text-primaria">{analises[i]?.nota ?? '—'}</span>
                    <span className="block font-semibold">{nome(p)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {linha('Classificação', (p, i) => (
                <>
                  {p.classificacao ? rotuloClassificacao(p.classificacao) : '—'}
                  {p.classificacao === 'a_confirmar' && analises[i] ? <span className="block text-texto-suave">IA sugere {rotuloClassificacao(analises[i].classificacao).toLowerCase()}</span> : null}
                </>
              ))}
              {linha('Requisitos', (_, i) => {
                const pl = placarRequisitos(analises[i]?.resposta.requisitos ?? [])
                return <span>{pl.sim} atende · {pl.parcial} em parte · {pl.nao} não</span>
              })}
              {linha('Resumo da IA', (_, i) => analises[i]?.resposta.resumo ?? <span className="text-texto-suave">Sem análise</span>)}

              {requisitos.length > 0 && secao('Requisitos da vaga')}
              {requisitos.map((r, k) => (
                <tr key={k} className="border-t border-borda align-top">
                  <th scope="row" className="sticky left-0 z-10 w-44 bg-superficie p-3 text-left font-medium">{r.requisito}</th>
                  {r.porCandidato.map((item, i) => (
                    <td key={participacoes[i].id} className="p-3">
                      {item ? (
                        <div className="flex flex-col items-start gap-1">
                          <Selo atende={item.atende} />
                          {item.evidencia && <span className="text-texto-suave">{item.evidencia}</span>}
                        </div>
                      ) : <span className="text-texto-suave">Não avaliado</span>}
                    </td>
                  ))}
                </tr>
              ))}

              {secao('Perfil')}
              {linha('Pontos fortes', (_, i) => <Lista itens={analises[i]?.resposta.pontosFortes ?? []} />)}
              {linha('Lacunas', (_, i) => <Lista itens={analises[i]?.resposta.lacunas ?? []} />)}
              {linha('Cidade', (p) => [p.candidato?.cidade, p.candidato?.uf].filter(Boolean).join('/') || '—')}
              {linha('Indicado por', (p) => p.indicado_por ?? '—')}

              {secao('Andamento')}
              {linha('Entrevistas', (p) => <Lista itens={p.entrevistas.map((e) => `${TIPOS_ENTREVISTA[e.tipo]}: ${PARECERES[e.parecer]}`)} />)}
              {linha('Resultado', (p) => rotuloResultado(p.resultado))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
