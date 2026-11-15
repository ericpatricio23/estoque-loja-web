import { requisitar } from './http'

export interface ItemDaVenda {
    produtoId: number
    quantidade: number
}

export interface ItemVendido {
    id: number
    produtoId: number
    nomeProduto: string
    quantidade: number
    precoUnitario: number
    subtotal: number
}

export interface Venda {
    id: number
    data: string
    total: number
    itens: ItemVendido[]
}

export function registrarVenda(itens: ItemDaVenda[]): Promise<Venda> {
    return requisitar<Venda>('/vendas/completa', {
        metodo: 'POST',
        corpo: { itens },
    })
}