'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { cancelarVaga } from '@/app/(painel)/vagas/[id]/acoesVaga'
import { FormVaga } from '@/components/rh/FormVaga'
import { SeloTransferencia } from '@/components/rh/SeloTransferencia'
import { Botao } from '@/components/ui/Botao'
import { Campo } from '@/components/ui/Campo'
import { Selecao } from '@/components/ui/Selecao'
import { candidatoContem, chaveFuncao } from '@/dominio/painel'
import { dataBR } from '@/lib/formato/datas'
import { AcoesEmGrupo } from './AcoesEmGrupo'
import { ordenarVagas, proximaOrdenacao, type ColunaOrdenavel, type Ordenacao } from './ordenacao'
import { selecionaveis, type FiltroSelecao } from './selecao'

export type VagaProjeto = { id: string; funcao: string; disciplina: string; area: string; ondaNome: string | null; ondaId: string | null; meta: string | null; gestor: string | null; gestorId: string | null; candidato: string | null; efetivoPessoaId?: string | null; dataInicio: string; canceladaEm: string | null; etapaAtual: number | null; etapaNome: string | null; concluiuAlguma: boolean }
type Opcoes = { ondas: { id: string; nome: string; inicio: string }[]; gestores: { id: string; nome: string }[]; pessoasContrato?: { id: string; rotulo: string }[] }

const estiloLink = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-primaria bg-superficie px-4 font-semibold text-primaria transition-colors hover:bg-primaria-suave focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco'

const rotuloVaga = (v: VagaProjeto) => [v.funcao, v.disciplina, v.candidato].filter(Boolean).join(' · ')

export function VagasProjeto({ projetoId, organizacao, vagas, opcoes, etapas, somenteLeitura }: { projetoId: string; organizacao: 'ondas' | 'meta'; vagas: VagaProjeto[]; opcoes: Opcoes; etapas: { ordem: number; nome: string }[]; somenteLeitura: boolean }) {
  const router = useRouter()
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const ativas = vagas.filter((v) => !v.canceladaEm)
  const canceladas = vagas.filter((v) => v.canceladaEm)
  const porOndas = organizacao === 'ondas'
  const [filtro, setFiltro] = useState<FiltroSelecao>({})
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set())
  const comoSelecionavel = ativas.map((v) => ({ ...v, cancelada: false }))
  const doFiltro = selecionaveis(comoSelecionavel, filtro)
  const idsDoFiltro = new Set(doFiltro.map((v) => v.id))
  // A tabela mostra as vagas do filtro (mobilizadas também, sem caixa de seleção).
  const [ordem, setOrdem] = useState<Ordenacao>(null)
  const visiveis = ordenarVagas(
    ativas.filter(
      (v) =>
        (!filtro.funcao || chaveFuncao(v.funcao) === chaveFuncao(filtro.funcao)) &&
        (!filtro.onda || v.ondaId === filtro.onda) &&
        (filtro.etapa === undefined || v.etapaAtual === filtro.etapa) &&
        candidatoContem(v.candidato, filtro.candidato),
    ),
    ordem,
    opcoes.ondas,
  )
  const colunas: [string, ColunaOrdenavel | null][] = [
    ['Função', 'funcao'], ['Disciplina', 'disciplina'], ['Área', 'area'], [porOndas ? 'Onda' : 'Meta', 'onda'],
    ['Etapa atual', 'etapa'], ['Gestor', 'gestor'], ['Candidato', 'candidato'], ['Início', 'inicio'], ['', null],
  ]
  const selecionadas = doFiltro.filter((v) => marcadas.has(v.id))
  const funcoes = [...new Set(ativas.map((v) => v.funcao))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const rotuloDe = (id: string) => {
    const v = vagas.find((x) => x.id === id)
    return v ? rotuloVaga(v) : 'Vaga'
  }
  // Ao mudar o filtro, sai da seleção quem saiu do filtro.
  const filtrar = (f: FiltroSelecao) => {
    setFiltro(f)
    const ficam = new Set(selecionaveis(comoSelecionavel, f).map((v) => v.id))
    setMarcadas((m) => new Set([...m].filter((id) => ficam.has(id))))
  }
  const alternar = (id: string) =>
    setMarcadas((m) => {
      const n = new Set(m)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const cancelar = (id: string) =>
    iniciar(async () => {
      const r = await cancelarVaga(id)
      setConfirmando(null)
      if (!r.ok) return setErro(r.erro)
      setErro(null)
      router.refresh()
    })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        {/* <a> e não <Link>: é um arquivo, não uma página (o Link tentaria pré-carregar). */}
        <a href={`/projetos/${projetoId}/modelo`} download className={estiloLink}>Baixar modelo Excel</a>
        {!somenteLeitura && (
          <>
            <Link href={`/projetos/${projetoId}/importar`} className={estiloLink}>Importar planilha</Link>
            <FormVaga vaga={null} opcoes={opcoes} rotuloBotao="+ Vaga avulsa" organizacao={organizacao} projetoId={projetoId} />
          </>
        )}
      </div>
      {!somenteLeitura && ativas.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <Selecao rotulo="Filtrar por função" value={filtro.funcao ?? ''} onChange={(e) => filtrar({ ...filtro, funcao: e.target.value || undefined })}
            opcoes={[{ valor: '', rotulo: 'Todas as funções' }, ...funcoes.map((f) => ({ valor: f, rotulo: f }))]} />
          {porOndas && (
            <Selecao rotulo="Filtrar por onda" value={filtro.onda ?? ''} onChange={(e) => filtrar({ ...filtro, onda: e.target.value || undefined })}
              opcoes={[{ valor: '', rotulo: 'Todas as ondas' }, ...opcoes.ondas.map((o) => ({ valor: o.id, rotulo: o.nome }))]} />
          )}
          <Selecao rotulo="Filtrar por etapa atual" value={filtro.etapa === undefined ? '' : String(filtro.etapa)} onChange={(e) => filtrar({ ...filtro, etapa: e.target.value ? Number(e.target.value) : undefined })}
            opcoes={[{ valor: '', rotulo: 'Todas as etapas' }, ...etapas.map((e) => ({ valor: String(e.ordem), rotulo: `${e.ordem}. ${e.nome}` }))]} />
          <Campo rotulo="Filtrar por candidato" type="search" placeholder="Nome do candidato" value={filtro.candidato ?? ''} className="w-56"
            onChange={(e) => filtrar({ ...filtro, candidato: e.target.value || undefined })} />
          <Botao variante="secundario" disabled={doFiltro.length === 0} onClick={() => setMarcadas(new Set(doFiltro.map((v) => v.id)))}>Selecionar todas ({doFiltro.length})</Botao>
          {marcadas.size > 0 && <Botao variante="fantasma" onClick={() => setMarcadas(new Set())}>Limpar seleção</Botao>}
        </div>
      )}
      {!somenteLeitura && (
        <AcoesEmGrupo projetoId={projetoId} organizacao={organizacao} selecionadas={selecionadas} ondas={opcoes.ondas} etapas={etapas} rotuloDe={rotuloDe} aoTerminar={() => setMarcadas(new Set())} />
      )}
      {erro && <p role="alert" className="rounded-lg px-3 py-2 font-medium" style={{ background: 'var(--st-reprovada-fundo)', color: 'var(--st-reprovada-texto)' }}>{erro}</p>}
      <div className="overflow-x-auto rounded-xl border border-borda bg-superficie">
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr className="border-b border-borda bg-superficie-2 text-sm text-texto-suave">
              {!somenteLeitura && <th className="w-10 px-4 py-2.5"><span className="sr-only">Selecionar</span></th>}
              {colunas.map(([rotulo, coluna], i) => {
                if (!coluna) return <th key={i} className="px-4 py-2.5 font-medium" />
                const ativa = ordem?.coluna === coluna ? ordem.direcao : null
                return (
                  <th key={i} className="px-1.5 py-1 font-medium" aria-sort={ativa === 'asc' ? 'ascending' : ativa === 'desc' ? 'descending' : undefined}>
                    <button type="button" onClick={() => setOrdem((o) => proximaOrdenacao(o, coluna))}
                      className={`inline-flex min-h-9 items-center gap-1 rounded-md px-2.5 whitespace-nowrap hover:bg-superficie hover:text-texto focus-visible:outline-2 focus-visible:outline-foco ${ativa ? 'font-semibold text-texto' : ''}`}>
                      {rotulo}
                      <span aria-hidden="true" className={ativa ? '' : 'opacity-30'}>{ativa === 'desc' ? '▼' : '▲'}</span>
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((v) => (
              <tr key={v.id} className="border-b border-borda last:border-0">
                {!somenteLeitura && (
                  <td className="px-4 py-2.5">
                    {idsDoFiltro.has(v.id) && (
                      <input type="checkbox" aria-label={`Selecionar ${rotuloVaga(v)}`} checked={marcadas.has(v.id)} onChange={() => alternar(v.id)} className="size-4 accent-[var(--primaria)]" />
                    )}
                  </td>
                )}
                <td className="px-4 py-2.5"><Link href={`/vagas/${v.id}`} className="font-medium text-primaria hover:underline">{v.funcao}</Link></td>
                <td className="px-4 py-2.5">{v.disciplina}</td>
                <td className="px-4 py-2.5">{v.area}</td>
                <td className="px-4 py-2.5 whitespace-nowrap">{porOndas ? (v.ondaNome ?? '—') : (v.meta ? dataBR(v.meta) : '—')}</td>
                <td className="px-4 py-2.5">{v.etapaNome ?? 'Mobilizada'}</td>
                <td className="px-4 py-2.5">{v.gestor ?? '—'}</td>
                <td className="px-4 py-2.5">{v.candidato ?? '—'}{v.efetivoPessoaId && <SeloTransferencia className="ml-2 align-middle" />}</td>
                <td className="px-4 py-2.5 whitespace-nowrap">{dataBR(v.dataInicio)}</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                  {!somenteLeitura && (
                    <>
                      <FormVaga
                        rotuloBotao="Editar"
                        rotuloAcessivel={`Editar ${v.funcao}`}
                        vaga={{ id: v.id, funcao: v.funcao, disciplina: v.disciplina, area: v.area, ondaId: v.ondaId, meta: v.meta, gestorId: v.gestorId, candidato: v.candidato, dataInicio: v.dataInicio, efetivoPessoaId: v.efetivoPessoaId }}
                        opcoes={opcoes}
                        organizacao={organizacao}
                        projetoId={projetoId}
                      />{' '}
                      {confirmando === v.id ? (
                        <>
                          <Botao variante="perigo" disabled={pendente} onClick={() => cancelar(v.id)}>Confirmar</Botao>{' '}
                          <Botao variante="fantasma" onClick={() => setConfirmando(null)}>Voltar</Botao>
                        </>
                      ) : (
                        <Botao variante="fantasma" onClick={() => setConfirmando(v.id)}>Cancelar vaga</Botao>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {ativas.length === 0 && <p className="p-6 text-center text-texto-suave">Nenhuma vaga ativa.</p>}
        {ativas.length > 0 && visiveis.length === 0 && <p className="p-6 text-center text-texto-suave">Nenhuma vaga com esses filtros.</p>}
      </div>
      {canceladas.length > 0 && (
        <details className="rounded-xl border border-borda bg-superficie p-4">
          <summary className="cursor-pointer font-medium">Vagas canceladas ({canceladas.length})</summary>
          <ul className="mt-2 text-sm text-texto-suave">{canceladas.map((v) => <li key={v.id}>{v.funcao} · {v.disciplina} · {porOndas ? (v.ondaNome ?? '—') : (v.meta ? dataBR(v.meta) : '—')}</li>)}</ul>
        </details>
      )}
    </div>
  )
}
