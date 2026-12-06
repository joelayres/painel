import { createBrowserClient } from '@supabase/ssr'
import { opcoesCookieSessao } from './cookieSessao'
import type { Database } from './tipos'

export function criarClienteNavegador() {
  // Banco único: as tabelas do Painel ficam no schema painel do banco do Portal.
  return createBrowserClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    db: { schema: 'painel' },
    // Login único: o mesmo cookie de sessão do servidor (ver cookieSessao.ts).
    cookieOptions: opcoesCookieSessao(typeof window === 'undefined' ? null : window.location.host),
  })
}
