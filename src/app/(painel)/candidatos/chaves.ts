// Fica fora do FiltrosCandidatos ('use client'): constante importada de módulo cliente
// chega à página do servidor como referência de cliente, não como o array.
// A ordem dos filtros no endereço é fixa: o link da busca pode ser compartilhado.
export const CHAVES = ['nome', 'funcao', 'resultado', 'classificacao', 'nota', 'uf', 'desde', 'indicacao'] as const
