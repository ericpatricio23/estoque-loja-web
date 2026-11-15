import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import { listarProdutos } from '../api/produtos'
import Produtos from './Produtos'

vi.mock('../api/produtos', () => ({ listarProdutos: vi.fn() }))

describe('Produtos', () => {
    const listarFalso = vi.mocked(listarProdutos)

    beforeEach(() => {
        listarFalso.mockReset()
    })

    it('mostra uma mensagem de carregamento enquanto a API responde', () => {
        listarFalso.mockReturnValue(new Promise(() => {}))

        render(<Produtos />)

        expect(screen.getByRole('status')).toHaveTextContent('Carregando produtos...')
    })

    it('lista os produtos em uma tabela com preço em reais', async () => {
        listarFalso.mockResolvedValue([
            { id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 },
            { id: 2, nome: 'Boné', preco: 1234.5, estoque: 0 },
        ])

        render(<Produtos />)

        expect(await screen.findByRole('table')).toBeInTheDocument()
        expect(screen.getByRole('columnheader', { name: 'Nome' })).toBeInTheDocument()
        expect(screen.getByRole('columnheader', { name: 'Preço' })).toBeInTheDocument()
        expect(screen.getByRole('columnheader', { name: 'Estoque' })).toBeInTheDocument()

        const camiseta = screen.getByRole('row', { name: /Camiseta/ })
        expect(camiseta).toHaveTextContent(/R\$\s59,90/)
        expect(camiseta).toHaveTextContent('10')

        const bone = screen.getByRole('row', { name: /Boné/ })
        expect(bone).toHaveTextContent(/R\$\s1\.234,50/)
        expect(bone).toHaveTextContent('0')
    })

    it('avisa quando não há produtos cadastrados', async () => {
        listarFalso.mockResolvedValue([])

        render(<Produtos />)

        expect(await screen.findByText('Nenhum produto cadastrado.')).toBeInTheDocument()
        expect(screen.queryByRole('table')).not.toBeInTheDocument()
    })

    it('mostra a mensagem da API quando o carregamento falha', async () => {
        listarFalso.mockRejectedValue(new ApiError(500, 'Erro no servidor. Tente novamente em instantes.'))

        render(<Produtos />)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Erro no servidor. Tente novamente em instantes.',
        )
        expect(screen.queryByRole('table')).not.toBeInTheDocument()
    })

    it('mostra uma mensagem genérica para erros inesperados', async () => {
        listarFalso.mockRejectedValue(new Error('falha qualquer'))

        render(<Produtos />)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Não foi possível carregar os produtos.',
        )
    })

    it('tenta carregar de novo ao clicar em Tentar novamente', async () => {
        listarFalso
            .mockRejectedValueOnce(new ApiError(0, 'Não foi possível conectar ao servidor.'))
            .mockResolvedValueOnce([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Tentar novamente' }))

        expect(await screen.findByRole('table')).toBeInTheDocument()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        expect(listarFalso).toHaveBeenCalledTimes(2)
    })
})