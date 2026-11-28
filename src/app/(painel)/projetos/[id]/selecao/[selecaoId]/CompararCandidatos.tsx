'use client'

import { FileDown, X } from 'lucide-react'
import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Botao } from '@/components/ui/Botao'
import { dataBR } from '@/lib/formato/datas'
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
// O PDF sai da impressão do navegador ("Salvar como PDF"): a tela vai direto no <body> para que, na
// impressão, só ela apareça (ver .comparacao-impressao no globals.css).
export function CompararCandidatos({ participacoes, descritivo, funcao = '', aoFechar }: { participacoes: Participacao[]; descritivo: string; funcao?: string; aoFechar: () => void }) {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aoFechar])

  const analises = participacoes.map((p) => p.analises[0] ?? null)
  const requisitos = alinharRequisitos(analises.map((a) => a?.resposta.requisitos ?? []))
  const nome = (p: Participacao) => p.candidato?.nome ?? p.curriculo.nome_arquivo

  const perfil = useRef<HTMLDetailsElement>(null)

  // O título da página vira o nome sugerido do arquivo PDF; o descritivo sai sempre aberto no PDF.
  function gerarPdf() {
    const anterior = document.title
    const estavaAberto = perfil.current?.open ?? false
    document.title = `Comparação de candidatos${funcao ? ` - ${funcao}` : ''}`
    if (perfil.current) perfil.current.open = true
    try {
      window.print()
    } finally {
      document.title = anterior
      if (perfil.current) perfil.current.open = estavaAberto
    }
  }

  // Grade em vez de <table>: o Safari parte linhas de tabela no meio ao imprimir, mas respeita
  // break-inside: avoid em blocos. Como o cabeçalho não se repete nas páginas do PDF, cada célula
  // leva o nome do candidato, visível só na impressão.
  const grade = 'grid grid-cols-[11rem_repeat(var(--colunas),minmax(13rem,1fr))] print:grid-cols-[8rem_repeat(var(--colunas),minmax(0,1fr))]'
  const rotuloLinha = 'sticky left-0 z-10 bg-superficie p-3 text-left font-medium print:static print:pl-0'
  const linha = (rotulo: ReactNode, celula: (p: Participacao, i: number) => ReactNode, suave = true) => (
    <div role="row" className={`${grade} border-t border-borda break-inside-avoid`}>
      <div role="rowheader" className={`${rotuloLinha} ${suave ? 'text-texto-suave' : ''}`}>{rotulo}</div>
      {participacoes.map((p, i) => (
        <div role="cell" key={p.id} className="p-3">
          <span className="mb-1 hidden text-[10px] font-semibold uppercase tracking-wide text-texto-suave print:block">{nome(p)}</span>
          {celula(p, i)}
        </div>
      ))}
    </div>
  )
  const secao = (titulo: string) => (
    <div role="row" className="border-t border-borda break-after-avoid">
      <div role="columnheader" className="bg-fundo px-3 py-2 text-left font-titulo text-lg font-semibold print:px-0">{titulo}</div>
    </div>
  )

  return createPortal(
    <div className="comparacao-impressao fixed inset-0 z-40 flex items-stretch justify-center sm:p-6 print:static print:block print:p-0" role="dialog" aria-modal="true" aria-label="Comparar candidatos">
      <button type="button" aria-label="Fechar" className="absolute inset-0 bg-black/40 print:hidden" onClick={aoFechar} />
      <div className="relative flex w-full max-w-7xl flex-col bg-superficie shadow-2xl sm:rounded-xl print:block print:max-w-none print:shadow-none">
        <div className="flex items-center justify-between gap-2 border-b border-borda px-5 py-4 print:px-0">
          <div>
            <h2 className="font-titulo text-2xl font-semibold">Comparar candidatos</h2>
            <p className="hidden text-sm text-texto-suave print:block">{funcao ? `${funcao} · ` : ''}Gerado em {dataBR(new Date().toISOString().slice(0, 10))}</p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <Botao variante="secundario" onClick={gerarPdf}><FileDown className="size-4" aria-hidden />Gerar PDF</Botao>
            <button type="button" onClick={aoFechar} aria-label="Fechar" className="rounded-full p-2 hover:bg-primaria-suave">
              <X className="size-5" aria-hidden />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto print:overflow-visible">
          <details ref={perfil} className="border-b border-borda px-5 py-3 text-sm print:px-0">
            <summary className="cursor-pointer font-medium text-primaria print:list-none">Perfil da vaga (descritivo)</summary>
            <p className="mt-2 whitespace-pre-wrap">{descritivo}</p>
          </details>
          <div role="table" aria-label="Comparação" className="text-sm print:!min-w-0" style={{ '--colunas': participacoes.length, minWidth: `${11 + participacoes.length * 13}rem` } as CSSProperties}>
            <div role="row" className={`${grade} items-end break-after-avoid`}>
              <div role="columnheader" className={rotuloLinha}><span className="sr-only">Item</span></div>
              {participacoes.map((p, i) => (
                <div role="columnheader" key={p.id} className="p-3 text-left">
                  <span className="block font-titulo text-3xl font-semibold text-primaria">{analises[i]?.nota ?? '—'}</span>
                  <span className="block font-semibold">{nome(p)}</span>
                </div>
              ))}
            </div>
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
              <Fragment key={k}>
                {linha(r.requisito, (_, i) => {
                  const item = r.porCandidato[i]
                  return item ? (
                    <div className="flex flex-col items-start gap-1">
                      <Selo atende={item.atende} />
                      {item.evidencia && <span className="text-texto-suave">{item.evidencia}</span>}
                    </div>
                  ) : <span className="text-texto-suave">Não avaliado</span>
                }, false)}
              </Fragment>
            ))}

            {secao('Perfil')}
            {linha('Pontos fortes', (_, i) => <Lista itens={analises[i]?.resposta.pontosFortes ?? []} />)}
            {linha('Lacunas', (_, i) => <Lista itens={analises[i]?.resposta.lacunas ?? []} />)}
            {linha('Cidade', (p) => [p.candidato?.cidade, p.candidato?.uf].filter(Boolean).join('/') || '—')}
            {linha('Indicado por', (p) => p.indicado_por ?? '—')}

            {secao('Andamento')}
            {linha('Entrevistas', (p) => <Lista itens={p.entrevistas.map((e) => `${TIPOS_ENTREVISTA[e.tipo]}: ${PARECERES[e.parecer]}`)} />)}
            {linha('Resultado', (p) => rotuloResultado(p.resultado))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
