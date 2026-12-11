// Formato da rota de leitura que o Efetivo (Portal) chama. Mude nos dois repositórios ao mesmo tempo.
// pessoaId: ficha do Efetivo de quem já está no contrato (transferência, promoção); ausente = contratação nova.
export type VagaAdmitida = { id: string; projetoId: string; candidato: string; funcao: string; pessoaId?: string }
export type ProjetoEfetivo = { id: string; nome: string; encerrado: boolean }
export type RespostaVagasEfetivo = { versao: 1; projetos: ProjetoEfetivo[]; vagas: VagaAdmitida[] }
