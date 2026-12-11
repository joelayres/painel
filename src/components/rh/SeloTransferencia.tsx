// Selo da vaga ocupada por quem já está no contrato (marcada em "Já está no contrato?" no formulário da vaga).
export function SeloTransferencia({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-semibold ${className}`}
      style={{ background: 'var(--st-reaprovacao-fundo)', color: 'var(--st-reaprovacao-texto)' }}
      title="Vaga ocupada por quem já está no contrato: o Efetivo não cria ficha nova."
    >
      Transferência interna
    </span>
  )
}
