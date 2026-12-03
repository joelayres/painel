'use client'

import { useEffect, useState } from 'react'
import type { EtapaDef } from '@/dominio/etapas'
import { porEtapa, type VagaPainel } from '@/dominio/painel'
import { CartaoVaga } from './CartaoVaga'
import { ConfirmarAvanco, ConfirmarRetorno } from './ConfirmarAvanco'

type Movimento = { tipo: 'avanco' | 'retorno'; vaga: VagaPainel; de: number; ate: number }

// Uma coluna por etapa; no celular as colunas rolam na horizontal.
// A equipe (projeto aberto, ponteiro fino) arrasta o cartão para outra coluna e confirma:
// à frente conclui etapas, para trás desfaz as concluídas.
export function Quadro({ vagas, etapas, podeArrastar = false }: { vagas: VagaPainel[]; etapas: EtapaDef[]; podeArrastar?: boolean }) {
  const grupos = porEtapa(vagas)
  const mobilizadas = vagas.filter((v) => v.situacao.mobilizada).length
  const [ponteiroFino, setPonteiroFino] = useState(false)
  const [arrastando, setArrastando] = useState<VagaPainel | null>(null)
  const [movimento, setMovimento] = useState<Movimento | null>(null)
  useEffect(() => setPonteiroFino(window.matchMedia('(pointer: fine)').matches), [])
  const arrasta = podeArrastar && ponteiroFino
  const ultima = etapas.length ? Math.max(...etapas.map((e) => e.ordem)) : 0

  // Soltar na coluna B deixa a vaga na etapa B. Com a vaga na etapa A:
  // B > A conclui de A até B - 1; B < A desfaz de A - 1 (a última concluída) até B.
  // `destino` é B; a coluna Mobilizadas vale como a etapa depois da última.
  const soltar = (destino: number) => {
    const atual = arrastando?.previsao.etapaAtual
    setArrastando(null)
    if (!arrasta || !arrastando || atual == null || destino === atual) return
    if (destino > atual) setMovimento({ tipo: 'avanco', vaga: arrastando, de: atual, ate: destino - 1 })
    else setMovimento({ tipo: 'retorno', vaga: arrastando, de: atual - 1, ate: destino })
  }
  const alvo = (aoSoltar: () => void) =>
    arrasta ? { onDragOver: (e: React.DragEvent) => { if (arrastando) e.preventDefault() }, onDrop: (e: React.DragEvent) => { e.preventDefault(); aoSoltar() } } : {}

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2">
      <div className="flex gap-3">
        {etapas.map((e) => {
          const lista = grupos.get(e.ordem) ?? []
          const titulo = `${e.nome} (${lista.length})`
          return (
            <section key={e.ordem} aria-label={titulo} className="w-56 shrink-0 rounded-xl bg-superficie-2 p-2" {...alvo(() => soltar(e.ordem))}>
              <h3 className="mb-2 px-1 text-sm font-semibold text-texto-suave">
                <span className="mr-1 text-texto">{e.ordem}.</span>
                {e.nome} <span className="text-texto">({lista.length})</span>
              </h3>
              <div className="flex flex-col gap-2">
                {lista.map((v) => <CartaoVaga key={v.id} vaga={v} arrastavel={arrasta} aoArrastar={() => setArrastando(v)} aoSoltar={() => setArrastando(null)} />)}
              </div>
            </section>
          )
        })}
        <section aria-label={`Mobilizadas (${mobilizadas})`} className="w-40 shrink-0 rounded-xl bg-superficie-2 p-3" {...alvo(() => soltar(ultima + 1))}>
          <h3 className="text-sm font-semibold text-texto-suave">Mobilizadas</h3>
          <p className="mt-2 font-titulo text-4xl font-semibold">{mobilizadas}</p>
        </section>
      </div>
      {movimento?.tipo === 'avanco' && <ConfirmarAvanco {...movimento} etapas={etapas} aoFechar={() => setMovimento(null)} />}
      {movimento?.tipo === 'retorno' && <ConfirmarRetorno {...movimento} etapas={etapas} aoFechar={() => setMovimento(null)} />}
    </div>
  )
}
