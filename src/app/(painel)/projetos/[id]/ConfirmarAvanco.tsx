'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { concluirEtapas, desfazerEtapas } from '@/app/(painel)/vagas/[id]/acoesVaga'
import { Botao } from '@/components/ui/Botao'
import { Campo } from '@/components/ui/Campo'
import type { EtapaDef } from '@/dominio/etapas'
import type { VagaPainel } from '@/dominio/painel'
import { hojeSP } from '@/dominio/tempo'

type Props = { vaga: VagaPainel; de: number; ate: number; etapas: EtapaDef[]; aoFechar: () => void }

// "Concluir 2 etapas: A e B" ou "Concluir A" (as etapas entre `menor` e `maior`, em ordem).
function textoEtapas(verbo: string, etapas: EtapaDef[], menor: number, maior: number) {
  const nomes = etapas.filter((e) => e.ordem >= menor && e.ordem <= maior).map((e) => e.nome)
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0]
  return { texto: nomes.length > 1 ? `${verbo} ${nomes.length} etapas: ${lista}` : `${verbo} ${lista}`, varias: nomes.length > 1 }
}

// Moldura do diálogo: foco no primeiro campo ou botão, Esc fecha e o Tab fica dentro do painel.
function Painel({ titulo, pendente, aoFechar, children }: { titulo: string; pendente: boolean; aoFechar: () => void; children: ReactNode }) {
  const painel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null
    painel.current?.querySelector<HTMLElement>('input, button')?.focus()
    return () => anterior?.focus?.()
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        ref={painel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmar-avanco-titulo"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !pendente) aoFechar()
          if (e.key === 'Tab') {
            const itens = [...e.currentTarget.querySelectorAll<HTMLElement>('input, button:not(:disabled)')]
            const primeiro = itens[0]
            const ultimo = itens[itens.length - 1]
            if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus() }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus() }
          }
        }}
        className="flex w-full max-w-md flex-col gap-4 rounded-xl bg-superficie p-5 shadow-xl"
      >
        <h2 id="confirmar-avanco-titulo" className="font-titulo text-lg font-semibold">{titulo}</h2>
        {children}
      </div>
    </div>
  )
}

function Erro({ erro }: { erro: string | null }) {
  if (!erro) return null
  return <p role="alert" className="rounded-lg px-3 py-2 font-medium" style={{ background: 'var(--st-reprovada-fundo)', color: 'var(--st-reprovada-texto)' }}>{erro}</p>
}

// Confirmação ao soltar o cartão à frente: conclui as etapas de `de` até `ate`, todas na mesma data.
export function ConfirmarAvanco({ vaga, de, ate, etapas, aoFechar }: Props) {
  const router = useRouter()
  const [data, setData] = useState(hojeSP())
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const { texto } = textoEtapas('Concluir', etapas, de, ate)

  const concluir = () => {
    // Fora da transição: o erro antigo some já, não só quando a chamada termina.
    setErro(null)
    iniciar(async () => {
      const r = await concluirEtapas(vaga.id, de, ate, data)
      if (!r.ok) return setErro(r.erro)
      router.refresh()
      aoFechar()
    })
  }

  return (
    <Painel titulo={vaga.funcao} pendente={pendente} aoFechar={aoFechar}>
      <p>{texto}</p>
      <Campo rotulo="Data" type="date" value={data} onChange={(e) => setData(e.target.value)} required />
      <Erro erro={erro} />
      <div className="flex justify-end gap-2">
        <Botao type="button" variante="secundario" onClick={aoFechar} disabled={pendente}>Cancelar</Botao>
        <Botao type="button" onClick={concluir} disabled={pendente || !data}>{pendente ? 'Concluindo...' : 'Concluir'}</Botao>
      </div>
    </Painel>
  )
}

// Confirmação ao soltar o cartão numa coluna anterior: desfaz as etapas concluídas de `de` (a última) até `ate`.
export function ConfirmarRetorno({ vaga, de, ate, etapas, aoFechar }: Props) {
  const router = useRouter()
  const [erro, setErro] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const { texto, varias } = textoEtapas('Desfazer', etapas, ate, de)

  const desfazer = () => {
    setErro(null)
    iniciar(async () => {
      const r = await desfazerEtapas(vaga.id, de, ate)
      // Mesmo com erro, parte das etapas pode ter sido desfeita: atualiza o quadro.
      router.refresh()
      if (!r.ok) return setErro(r.erro)
      aoFechar()
    })
  }

  return (
    <Painel titulo={vaga.funcao} pendente={pendente} aoFechar={aoFechar}>
      <p>{texto}</p>
      <p className="text-sm text-texto-suave">{varias ? 'As datas de conclusão dessas etapas serão apagadas.' : 'A data de conclusão dessa etapa será apagada.'}</p>
      <Erro erro={erro} />
      <div className="flex justify-end gap-2">
        <Botao type="button" variante="secundario" onClick={aoFechar} disabled={pendente}>Cancelar</Botao>
        <Botao type="button" variante="perigo" onClick={desfazer} disabled={pendente}>{pendente ? 'Desfazendo...' : 'Desfazer'}</Botao>
      </div>
    </Painel>
  )
}
