import { requisitar } from './http'

export interface ResumoVendas {
    quantidade: number
    total: number
}

export interface DiaDeVendas {
    data: string
    quantidade: number
    total: number
}

export interface SemanaDeVendas {
    inicio: string
    fim: string
    quantidade: number
    total: number
}

export interface RelatorioDoMes {
    mes: ResumoVendas
    dias: DiaDeVendas[]
    semanas: SemanaDeVendas[]
}

export interface ItemDaVenda {
    id: number
    produtoId: number
    nomeProduto: string
    quantidade: number
    precoUnitario: number
    subtotal: number
}

export interface VendaDoDia {
    id: number
    data: string
    total: number
    itens: ItemDaVenda[]
}

export function relatorioDoMes(mes: string): Promise<RelatorioDoMes> {
    return requisitar<RelatorioDoMes>(`/relatorios/vendas?mes=${mes}`)
}

export function vendasDoDia(data: string): Promise<VendaDoDia[]> {
    return requisitar<VendaDoDia[]>(`/relatorios/vendas/dia?data=${data}`)
}

export async function cancelarVenda(id: number): Promise<void> {
    await requisitar(`/vendas/${id}`, { metodo: 'DELETE' })
}
