// Quem já está no contrato (fichas do Efetivo), para marcar a vaga ocupada por transferência ou promoção.
// Leitura direta no banco único (public.efetivo_pessoas). O RLS de lá só abre a quem tem o Efetivo,
// por isso a leitura é com a chave de serviço: chamar só para quem pode editar vagas.
import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { lerTodas } from '@/lib/supabase/paginar'

export type PessoaContrato = { id: string; rotulo: string }
type Ficha = { id: string; nome: string; matricula: string | null; cargo: string | null }

export const rotuloPessoa = (p: Ficha) => [p.nome, p.matricula && `matr. ${p.matricula}`, p.cargo].filter(Boolean).join(' · ')

// Sem a lista (Efetivo fora do ar), o formulário segue só com o campo Candidato.
export async function listarPessoasContrato(): Promise<PessoaContrato[]> {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const r = await lerTodas<Ficha>((de, ate) =>
    admin.from('efetivo_pessoas').select('id, nome, matricula, cargo').neq('situacao', 'desligado').order('nome').order('id').range(de, ate))
  if (r.error) {
    console.error('Leitura das pessoas do contrato falhou:', r.error.message)
    return []
  }
  return (r.data ?? []).map((p) => ({ id: p.id, rotulo: rotuloPessoa(p) }))
}
