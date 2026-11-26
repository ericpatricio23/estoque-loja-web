import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import { cancelarVenda, relatorioDoMes, vendasDoDia } from '../api/relatorios'
import type { RelatorioDoMes, VendaDoDia } from '../api/relatorios'
import Historico from './Historico'

vi.mock('../api/relatorios', () => ({
    relatorioDoMes: vi.fn(),
    vendasDoDia: vi.fn(),
    cancelarVenda: vi.fn(),
}))

const novembro: RelatorioDoMes = {
    mes: { quantidade: 3, total: 35.5 },
    dias: [
        { data: '2026-11-02', quantidade: 2, total: 30 },
        { data: '2026-11-10', quantidade: 1, total: 5.5 },
    ],
    semanas: [
        { inicio: '2026-11-02', fim: '2026-11-08', quantidade: 2, total: 30 },
        { inicio: '2026-11-09', fim: '2026-11-15', quantidade: 1, total: 5.5 },
    ],
}

const vendasDoDiaDois: VendaDoDia[] = [
    {
        id: 7,
        data: '2026-11-02T10:30:00',
        total: 20,
        itens: [
            { id: 1, produtoId: 1, nomeProduto: 'Camiseta', quantidade: 2, precoUnitario: 10, subtotal: 20 },
        ],
    },
]

describe('Historico', () => {
    const relatorioFalso = vi.mocked(relatorioDoMes)
    const diaFalso = vi.mocked(vendasDoDia)
    const cancelarFalso = vi.mocked(cancelarVenda)

    beforeEach(() => {
        relatorioFalso.mockReset()
        diaFalso.mockReset()
        cancelarFalso.mockReset()
        relatorioFalso.mockResolvedValue(novembro)
        diaFalso.mockResolvedValue(vendasDoDiaDois)
        cancelarFalso.mockResolvedValue(undefined)
    })

    it('mostra o carregamento e depois os totais do mês', async () => {
        render(<Historico mesInicial="2026-11" />)

        expect(screen.getByRole('status')).toHaveTextContent('Carregando histórico...')
        expect(await screen.findByText('R$ 35,50')).toBeInTheDocument()
        expect(relatorioFalso).toHaveBeenCalledWith('2026-11')
        expect(screen.getByRole('heading', { name: 'novembro de 2026' })).toBeInTheDocument()
    })

    it('lista os dias e as semanas com os totais', async () => {
        render(<Historico mesInicial="2026-11" />)

        await screen.findByText('R$ 35,50')

        expect(screen.getByRole('button', { name: /02\/11/ })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /10\/11/ })).toBeInTheDocument()
        expect(screen.getByText(/02\/11 a 08\/11/)).toBeInTheDocument()
        expect(screen.getByText(/09\/11 a 15\/11/)).toBeInTheDocument()
    })

    it('navega para o mês anterior e o seguinte', async () => {
        const pessoa = userEvent.setup()
        render(<Historico mesInicial="2026-11" />)
        await screen.findByText('R$ 35,50')

        await pessoa.click(screen.getByRole('button', { name: 'Mês anterior' }))
        await waitFor(() => expect(relatorioFalso).toHaveBeenLastCalledWith('2026-10'))

        await pessoa.click(screen.getByRole('button', { name: 'Próximo mês' }))
        await waitFor(() => expect(relatorioFalso).toHaveBeenLastCalledWith('2026-11'))
    })

    it('vira o ano ao voltar de janeiro', async () => {
        const pessoa = userEvent.setup()
        render(<Historico mesInicial="2026-01" />)
        await screen.findByRole('heading', { name: 'janeiro de 2026' })

        await pessoa.click(screen.getByRole('button', { name: 'Mês anterior' }))

        await waitFor(() => expect(relatorioFalso).toHaveBeenLastCalledWith('2025-12'))
    })

    it('abre as vendas de um dia com hora, itens e total', async () => {
        const pessoa = userEvent.setup()
        render(<Historico mesInicial="2026-11" />)
        await screen.findByText('R$ 35,50')

        await pessoa.click(screen.getByRole('button', { name: /02\/11/ }))

        expect(diaFalso).toHaveBeenCalledWith('2026-11-02')
        expect(await screen.findByText(/10:30/)).toBeInTheDocument()
        expect(screen.getByText(/2 × Camiseta/)).toBeInTheDocument()
    })

    it('cancela a venda só depois de confirmar e recarrega o mês', async () => {
        const pessoa = userEvent.setup()
        render(<Historico mesInicial="2026-11" />)
        await screen.findByText('R$ 35,50')
        await pessoa.click(screen.getByRole('button', { name: /02\/11/ }))
        await screen.findByText(/10:30/)

        await pessoa.click(screen.getByRole('button', { name: 'Cancelar venda' }))

        const dialogo = screen.getByRole('alertdialog')
        expect(within(dialogo).getByText(/O estoque dos itens volta/)).toBeInTheDocument()
        expect(cancelarFalso).not.toHaveBeenCalled()

        await pessoa.click(within(dialogo).getByRole('button', { name: 'Confirmar cancelamento' }))

        await waitFor(() => expect(cancelarFalso).toHaveBeenCalledWith(7))
        await waitFor(() => expect(relatorioFalso).toHaveBeenCalledTimes(2))
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })

    it('mantém a venda quando o administrador desiste', async () => {
        const pessoa = userEvent.setup()
        render(<Historico mesInicial="2026-11" />)
        await screen.findByText('R$ 35,50')
        await pessoa.click(screen.getByRole('button', { name: /02\/11/ }))
        await screen.findByText(/10:30/)
        await pessoa.click(screen.getByRole('button', { name: 'Cancelar venda' }))

        await pessoa.click(screen.getByRole('button', { name: 'Manter venda' }))

        expect(cancelarFalso).not.toHaveBeenCalled()
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    })

    it('mostra o erro da API ao cancelar e mantém o diálogo aberto', async () => {
        cancelarFalso.mockRejectedValue(new ApiError(404, 'Venda não encontrada'))
        const pessoa = userEvent.setup()
        render(<Historico mesInicial="2026-11" />)
        await screen.findByText('R$ 35,50')
        await pessoa.click(screen.getByRole('button', { name: /02\/11/ }))
        await screen.findByText(/10:30/)
        await pessoa.click(screen.getByRole('button', { name: 'Cancelar venda' }))

        await pessoa.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }))

        expect(await screen.findByText('Venda não encontrada')).toBeInTheDocument()
        expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    })

    it('mostra o erro do carregamento e tenta de novo', async () => {
        relatorioFalso.mockRejectedValueOnce(new ApiError(500, 'Erro no servidor'))
        const pessoa = userEvent.setup()
        render(<Historico mesInicial="2026-11" />)

        expect(await screen.findByRole('alert')).toHaveTextContent('Erro no servidor')

        await pessoa.click(screen.getByRole('button', { name: 'Tentar novamente' }))

        expect(await screen.findByText('R$ 35,50')).toBeInTheDocument()
    })

    it('avisa quando o mês não tem vendas', async () => {
        relatorioFalso.mockResolvedValue({ mes: { quantidade: 0, total: 0 }, dias: [], semanas: [] })
        render(<Historico mesInicial="2026-11" />)

        expect(await screen.findByText('Nenhuma venda neste mês.')).toBeInTheDocument()
    })
})
