import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies, headers } from 'next/headers'
import { opcoesCookieSessao } from './cookieSessao'
import type { Database } from './tipos'

export async function criarClienteServidor() {
  const cookieStore = await cookies()
  const host = (await headers()).get('host')
  // Banco único: as tabelas do Painel ficam no schema painel do banco do Portal.
  return createServerClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    db: { schema: 'painel' },
    cookieOptions: opcoesCookieSessao(host),
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Chamado de um Server Component: o middleware renova a sessão.
        }
      },
    },
  })
}
