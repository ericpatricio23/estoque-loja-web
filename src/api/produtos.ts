import { requisitar } from './http'

export interface Produto {
    id: number
    nome: string
    preco: number
    estoque: number
}

export interface DadosProduto {
    nome: string
    preco: number
    estoque: number
}

export function listarProdutos(): Promise<Produto[]> {
    return requisitar<Produto[]>('/produtos')
}

export function criarProduto(dados: DadosProduto): Promise<Produto> {
    return requisitar<Produto>('/produtos', {
        metodo: 'POST',
        corpo: dados,
    })
}

export function atualizarProduto(id: number, dados: DadosProduto): Promise<Produto> {
    return requisitar<Produto>(`/produtos/${id}`, {
        metodo: 'PUT',
        corpo: dados,
    })
}

export async function excluirProduto(id: number): Promise<void> {
    await requisitar(`/produtos/${id}`, { metodo: 'DELETE' })
}