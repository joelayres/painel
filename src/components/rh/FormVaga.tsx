'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { salvarVaga } from '@/app/(painel)/vagas/[id]/acoesVaga'
import { Botao } from '@/components/ui/Botao'
import { Campo } from '@/components/ui/Campo'
import { PainelLateral } from '@/components/ui/PainelLateral'
import { Selecao } from '@/components/ui/Selecao'

export type VagaEditavel = { id: string; funcao: string; disciplina: string; area: string; ondaId: string | null; meta: string | null; gestorId: string | null; candidato: string | null; dataInicio: string
  // Ficha do Efetivo de quem já está no contrato (transferência, promoção).
  efetivoPessoaId?: string | null }
// pessoasContrato: fichas do Efetivo; sem a lista, o formulário não pergunta e a ligação que houver fica como está.
type Opcoes = { ondas: { id: string; nome: string }[]; gestores: { id: string; nome: string }[]; pessoasContrato?: { id: string; rotulo: string }[] }

// Criar (vaga = null) ou editar uma vaga, num painel lateral.
// `rotuloAcessivel`: nome do botão para leitores de tela quando há vários na mesma página (ex.: "Editar Técnico").
export function FormVaga({ vaga, opcoes, rotuloBotao, rotuloAcessivel, organizacao, projetoId }: { vaga: VagaEditavel | null; opcoes: Opcoes; rotuloBotao: string; rotuloAcessivel?: string; organizacao: 'ondas' | 'meta'; projetoId: string }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [aviso, setAviso] = useState<string | null>(null)
  const [pendente, iniciar] = useTransition()
  const [pessoaId, setPessoaId] = useState(vaga?.efetivoPessoaId ?? '')
  const pessoas = opcoes.pessoasContrato
  // A ficha ligada pode ter saído da lista (pessoa desligada depois): continua como opção, com o nome da vaga.
  const opcoesPessoa = pessoas && vaga?.efetivoPessoaId && !pessoas.some((p) => p.id === vaga.efetivoPessoaId)
    ? [...pessoas, { id: vaga.efetivoPessoaId, rotulo: vaga.candidato ?? 'Ficha atual' }]
    : pessoas

  const enviar = (form: FormData) =>
    iniciar(async () => {
      // Sem a lista no formulário, manda a ligação que já havia (senão salvar soltaria a pessoa da vaga).
      const efetivoPessoaId = opcoesPessoa ? pessoaId : (vaga?.efetivoPessoaId ?? '')
      const r = await salvarVaga(vaga?.id ?? null, { ...Object.fromEntries(form), projetoId, efetivoPessoaId })
      if (!r.ok) return setErros(r.erros)
      setErros({})
      router.refresh()
      // Com aviso, o painel fica aberto até a pessoa ler e tocar em "Entendi".
      if (r.aviso) return setAviso(r.aviso)
      setAberto(false)
    })

  const fechar = () => {
    setAberto(false)
    setAviso(null)
  }

  return (
    <>
      <Botao variante={vaga ? 'secundario' : 'primario'} aria-label={rotuloAcessivel} onClick={() => setAberto(true)}>{rotuloBotao}</Botao>
      <PainelLateral titulo={vaga ? 'Editar vaga' : 'Nova vaga'} aberto={aberto} aoFechar={fechar}>
        {aviso ? (
          <div className="flex flex-col gap-4">
            <p role="status" className="rounded-lg px-3 py-2 font-medium" style={{ background: 'var(--st-reprovada-fundo)', color: 'var(--st-reprovada-texto)' }}>{aviso}</p>
            <Botao type="button" onClick={fechar}>Entendi</Botao>
          </div>
        ) : (
        <form action={enviar} className="flex flex-col gap-4">
          <Campo rotulo="Função" name="funcao" defaultValue={vaga?.funcao} erro={erros.funcao} required />
          <Campo rotulo="Disciplina" name="disciplina" defaultValue={vaga?.disciplina} erro={erros.disciplina} />
          <Campo rotulo="Área" name="area" defaultValue={vaga?.area} erro={erros.area} />
          {organizacao === 'ondas' ? (
            <Selecao rotulo="Onda" name="ondaId" defaultValue={vaga?.ondaId ?? ''} erro={erros.ondaId}
              opcoes={[{ valor: '', rotulo: 'Escolha a onda' }, ...opcoes.ondas.map((o) => ({ valor: o.id, rotulo: o.nome }))]} />
          ) : (
            <Campo rotulo="Meta (data pedida pelo cliente)" name="meta" type="date" defaultValue={vaga?.meta ?? ''} erro={erros.meta} required />
          )}
          <Selecao rotulo="Gestor" name="gestorId" defaultValue={vaga?.gestorId ?? ''} erro={erros.gestorId}
            opcoes={[{ valor: '', rotulo: 'Sem gestor' }, ...opcoes.gestores.map((g) => ({ valor: g.id, rotulo: g.nome }))]} />
          {opcoesPessoa && (
            <Selecao rotulo="Já está no contrato?" value={pessoaId} onChange={(e) => setPessoaId(e.target.value)} erro={erros.efetivoPessoaId}
              opcoes={[{ valor: '', rotulo: 'Não, contratação nova' }, ...opcoesPessoa.map((p) => ({ valor: p.id, rotulo: p.rotulo }))]} />
          )}
          {pessoaId && opcoesPessoa ? (
            <p className="-mt-2 text-sm text-texto-suave">Transferência ou promoção: o candidato fica com o nome da ficha, e o Efetivo não cria ficha nova.</p>
          ) : (
            <Campo rotulo="Candidato" name="candidato" defaultValue={vaga?.candidato ?? ''} dica="Deixe vazio enquanto não houver." />
          )}
          <Campo rotulo="Início do processo" name="dataInicio" type="date" defaultValue={vaga?.dataInicio} erro={erros.dataInicio} required />
          {erros._ && <p role="alert" className="text-[var(--st-reprovada-texto)]">{erros._}</p>}
          <Botao type="submit" disabled={pendente}>{pendente ? 'Salvando…' : 'Salvar'}</Botao>
        </form>
        )}
      </PainelLateral>
    </>
  )
}
