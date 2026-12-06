import { NextResponse } from 'next/server'
import { autorizado, segredoFinanceiro } from '@/lib/financeiro/segredo'
import { criarClienteAdmin } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

// Chamada pelo servidor do Financeiro antes de ler as vagas: só a hora da última alteração no que /api/financeiro/vagas
// devolve (gatilho no banco). Leitura de uma linha: o Financeiro só pede as vagas de novo quando ela muda.
export async function GET(req: Request) {
  const segredo = segredoFinanceiro()
  if (!segredo) return new NextResponse(null, { status: 404 })
  if (!autorizado(req.headers.get('authorization'), segredo)) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 })
  const { data, error } = await criarClienteAdmin().from('versao_dados').select('alterado_em').eq('id', 1).maybeSingle()
  if (error || !data) {
    console.error('Leitura da versão do Painel falhou:', error?.message ?? 'sem linha')
    return NextResponse.json({ erro: 'falha ao ler' }, { status: 500 })
  }
  return NextResponse.json({ versao: 1, alteradoEm: data.alterado_em }, { headers: { 'Cache-Control': 'no-store' } })
}
