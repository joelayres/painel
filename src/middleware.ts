import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { cookieSessaoAntigo, noDominioDoContrato, opcoesCookieSessao } from '@/lib/supabase/cookieSessao'

// /api/portal, /api/financeiro e /api/efetivo têm segredo próprio (chamadas pelos servidores do Portal e do Financeiro, sem sessão).
const PUBLICAS = ['/entrar', '/api/portal', '/api/financeiro', '/api/efetivo', '/icon', '/apple-icon']

// Renova a sessão do Supabase e manda quem não entrou para /entrar.
// O perfil (rh, analista, gestor ou cliente) é conferido nas páginas e ações (exigirSessao, exigirAdmin, exigirEquipe).
export async function middleware(request: NextRequest) {
  let resposta = NextResponse.next({ request })
  const host = request.nextUrl.host
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: opcoesCookieSessao(host),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value))
        resposta = NextResponse.next({ request })
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options))
      },
    },
  })
  const { data: { user } } = await supabase.auth.getUser()

  const caminho = request.nextUrl.pathname
  if (!user && !PUBLICAS.some((p) => caminho.startsWith(p))) {
    const url = request.nextUrl.clone()
    url.pathname = '/entrar'
    url.search = ''
    return semSessaoAntiga(request, host, NextResponse.redirect(url))
  }
  return semSessaoAntiga(request, host, resposta)
}

// Login único: apaga os cookies de sessão antigos (de um sistema só), que ficaram sem uso. Só no domínio do contrato:
// no localhost os sistemas dividem os cookies com outros (o HE, por exemplo).
function semSessaoAntiga(request: NextRequest, host: string | null, resposta: NextResponse): NextResponse {
  if (!noDominioDoContrato(host)) return resposta
  for (const c of request.cookies.getAll()) if (cookieSessaoAntigo(c.name)) resposta.cookies.delete(c.name)
  return resposta
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|marca/|manifest|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)'],
}
