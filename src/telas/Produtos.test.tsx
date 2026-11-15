import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import {
    atualizarProduto,
    criarProduto,
    excluirProduto,
    listarProdutos,
} from '../api/produtos'
import Produtos from './Produtos'

vi.mock('../api/produtos', () => ({
    listarProdutos: vi.fn(),
    criarProduto: vi.fn(),
    atualizarProduto: vi.fn(),
    excluirProduto: vi.fn(),
}))

describe('Produtos', () => {
    const listarFalso = vi.mocked(listarProdutos)
    const criarFalso = vi.mocked(criarProduto)
    const atualizarFalso = vi.mocked(atualizarProduto)
    const excluirFalso = vi.mocked(excluirProduto)

    beforeEach(() => {
        listarFalso.mockReset()
        criarFalso.mockReset()
        atualizarFalso.mockReset()
        excluirFalso.mockReset()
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
        listarFalso.mockRejectedValue(
            new ApiError(500, 'Erro no servidor. Tente novamente em instantes.'),
        )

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

    it('oferece o botão Novo produto mesmo com a lista vazia', async () => {
        listarFalso.mockResolvedValue([])

        render(<Produtos />)

        expect(await screen.findByRole('button', { name: 'Novo produto' })).toBeInTheDocument()
    })

    it('mostra um botão Editar em cada linha', async () => {
        listarFalso.mockResolvedValue([
            { id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 },
            { id: 2, nome: 'Boné', preco: 39.9, estoque: 5 },
        ])

        render(<Produtos />)

        expect(await screen.findByRole('button', { name: 'Editar Camiseta' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Editar Boné' })).toBeInTheDocument()
    })

    it('cadastra um produto, volta à lista e recarrega os dados', async () => {
        listarFalso
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
        criarFalso.mockResolvedValue({ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 })
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Novo produto' }))

        expect(screen.getByRole('heading', { name: 'Novo produto' })).toBeInTheDocument()
        expect(screen.queryByRole('table')).not.toBeInTheDocument()

        await pessoa.type(screen.getByLabelText('Nome'), 'Camiseta')
        await pessoa.type(screen.getByLabelText('Preço'), '59,90')
        await pessoa.type(screen.getByLabelText('Estoque'), '10')
        await pessoa.click(screen.getByRole('button', { name: 'Salvar' }))

        expect(await screen.findByRole('row', { name: /Camiseta/ })).toBeInTheDocument()
        expect(criarFalso).toHaveBeenCalledWith({ nome: 'Camiseta', preco: 59.9, estoque: 10 })
        expect(listarFalso).toHaveBeenCalledTimes(2)
        expect(screen.queryByRole('heading', { name: 'Novo produto' })).not.toBeInTheDocument()
    })

    it('edita um produto existente e mostra o valor atualizado', async () => {
        listarFalso
            .mockResolvedValueOnce([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
            .mockResolvedValueOnce([{ id: 1, nome: 'Camiseta', preco: 64.9, estoque: 10 }])
        atualizarFalso.mockResolvedValue({ id: 1, nome: 'Camiseta', preco: 64.9, estoque: 10 })
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Editar Camiseta' }))

        expect(screen.getByRole('heading', { name: 'Editar produto' })).toBeInTheDocument()
        expect(screen.getByLabelText('Nome')).toHaveValue('Camiseta')
        expect(screen.getByLabelText('Preço')).toHaveValue('59,90')
        expect(screen.getByLabelText('Estoque')).toHaveValue('10')

        await pessoa.clear(screen.getByLabelText('Preço'))
        await pessoa.type(screen.getByLabelText('Preço'), '64,90')
        await pessoa.click(screen.getByRole('button', { name: 'Salvar' }))

        expect(await screen.findByRole('row', { name: /Camiseta/ })).toHaveTextContent(/R\$\s64,90/)
        expect(atualizarFalso).toHaveBeenCalledWith(1, {
            nome: 'Camiseta',
            preco: 64.9,
            estoque: 10,
        })
        expect(criarFalso).not.toHaveBeenCalled()
        expect(listarFalso).toHaveBeenCalledTimes(2)
    })

    it('volta à lista ao cancelar, sem chamar a API', async () => {
        listarFalso.mockResolvedValue([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Novo produto' }))
        await pessoa.click(screen.getByRole('button', { name: 'Cancelar' }))

        expect(await screen.findByRole('table')).toBeInTheDocument()
        expect(criarFalso).not.toHaveBeenCalled()
        expect(atualizarFalso).not.toHaveBeenCalled()
        expect(listarFalso).toHaveBeenCalledTimes(2)
    })

    it('mantém o formulário aberto e mostra o erro quando a API recusa', async () => {
        listarFalso.mockResolvedValue([])
        criarFalso.mockRejectedValue(new ApiError(403, 'Você não tem permissão para esta ação.'))
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Novo produto' }))
        await pessoa.type(screen.getByLabelText('Nome'), 'Camiseta')
        await pessoa.type(screen.getByLabelText('Preço'), '59,90')
        await pessoa.type(screen.getByLabelText('Estoque'), '10')
        await pessoa.click(screen.getByRole('button', { name: 'Salvar' }))

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Você não tem permissão para esta ação.',
        )
        expect(screen.getByRole('heading', { name: 'Novo produto' })).toBeInTheDocument()
        expect(screen.getByLabelText('Nome')).toHaveValue('Camiseta')
        expect(listarFalso).toHaveBeenCalledTimes(1)
    })

    it('mostra um botão Excluir em cada linha', async () => {
        listarFalso.mockResolvedValue([
            { id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 },
            { id: 2, nome: 'Boné', preco: 39.9, estoque: 5 },
        ])

        render(<Produtos />)

        expect(await screen.findByRole('button', { name: 'Excluir Camiseta' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Excluir Boné' })).toBeInTheDocument()
    })

    it('pede confirmação antes de excluir, sem chamar a API', async () => {
        listarFalso.mockResolvedValue([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Excluir Camiseta' }))

        const confirmacao = await screen.findByRole('alertdialog', { name: /Excluir Camiseta/ })
        expect(confirmacao).toHaveTextContent('Excluir Camiseta? Esta ação não pode ser desfeita.')
        expect(excluirFalso).not.toHaveBeenCalled()
    })

    it('mantém o produto ao escolher Manter produto', async () => {
        listarFalso.mockResolvedValue([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Excluir Camiseta' }))
        await pessoa.click(screen.getByRole('button', { name: 'Manter produto' }))

        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
        expect(screen.getByRole('row', { name: /Camiseta/ })).toBeInTheDocument()
        expect(excluirFalso).not.toHaveBeenCalled()
        expect(listarFalso).toHaveBeenCalledTimes(1)
    })

    it('exclui o produto confirmado e recarrega a lista', async () => {
        listarFalso
            .mockResolvedValueOnce([
                { id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 },
                { id: 2, nome: 'Boné', preco: 39.9, estoque: 5 },
            ])
            .mockResolvedValueOnce([{ id: 2, nome: 'Boné', preco: 39.9, estoque: 5 }])
        excluirFalso.mockResolvedValue(undefined)
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Excluir Camiseta' }))
        await pessoa.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

        expect(await screen.findByRole('row', { name: /Boné/ })).toBeInTheDocument()
        expect(screen.queryByRole('row', { name: /Camiseta/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
        expect(excluirFalso).toHaveBeenCalledTimes(1)
        expect(excluirFalso).toHaveBeenCalledWith(1)
        expect(listarFalso).toHaveBeenCalledTimes(2)
    })

    it('mostra a mensagem da API e mantém a confirmação aberta quando a exclusão é recusada', async () => {
        listarFalso.mockResolvedValue([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
        excluirFalso.mockRejectedValue(new ApiError(403, 'Você não tem permissão para esta ação.'))
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Excluir Camiseta' }))
        await pessoa.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Você não tem permissão para esta ação.',
        )
        expect(screen.getByRole('alertdialog')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Confirmar exclusão' })).toBeEnabled()
        expect(listarFalso).toHaveBeenCalledTimes(1)
    })

    it('mostra uma mensagem genérica quando a exclusão falha de forma inesperada', async () => {
        listarFalso.mockResolvedValue([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
        excluirFalso.mockRejectedValue(new Error('falha qualquer'))
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Excluir Camiseta' }))
        await pessoa.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Não foi possível excluir o produto.',
        )
    })

    it('desativa os botões enquanto a exclusão está em andamento', async () => {
        listarFalso
            .mockResolvedValueOnce([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }])
            .mockResolvedValueOnce([])
        let concluir: () => void = () => {}
        excluirFalso.mockReturnValue(
            new Promise<void>((resolve) => {
                concluir = resolve
            }),
        )
        const pessoa = userEvent.setup()
        render(<Produtos />)

        await pessoa.click(await screen.findByRole('button', { name: 'Excluir Camiseta' }))
        await pessoa.click(screen.getByRole('button', { name: 'Confirmar exclusão' }))

        expect(await screen.findByRole('button', { name: 'Excluindo...' })).toBeDisabled()
        expect(screen.getByRole('button', { name: 'Manter produto' })).toBeDisabled()

        concluir()

        expect(await screen.findByText('Nenhum produto cadastrado.')).toBeInTheDocument()
    })
})