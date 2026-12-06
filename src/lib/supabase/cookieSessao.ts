// Login único: Portal, Financeiro e Painel guardam a sessão do Supabase (o mesmo banco) num cookie só, do domínio do
// contrato: entrar num deles entra nos três. O que cada pessoa pode ver continua com a lista de cada sistema.
// Arquivo idêntico nos três sistemas: mude nos três ao mesmo tempo.
// Fora do domínio (localhost, endereços *.vercel.app) o cookie fica só no endereço aberto.
export const DOMINIO_CONTRATO = 'sudeste-timenow.com.br'
// Nome próprio (e não o padrão sb-<projeto>-auth-token): os cookies antigos, de um sistema só, não se misturam com este.
export const COOKIE_SESSAO = 'sb-sudeste-sessao'

export function noDominioDoContrato(host: string | null | undefined): boolean {
  const h = (host ?? '').split(':')[0].toLowerCase()
  return h === DOMINIO_CONTRATO || h.endsWith(`.${DOMINIO_CONTRATO}`)
}

export function opcoesCookieSessao(host: string | null | undefined): { name: string; domain?: string } {
  return { name: COOKIE_SESSAO, ...(noDominioDoContrato(host) ? { domain: `.${DOMINIO_CONTRATO}` } : {}) }
}

// Sessão do jeito antigo (cookie de um sistema só, com o nome padrão do Supabase): ficou sem uso e é apagada.
export function cookieSessaoAntigo(nome: string): boolean {
  return nome.startsWith('sb-') && nome.includes('-auth-token') && !nome.startsWith(COOKIE_SESSAO)
}
