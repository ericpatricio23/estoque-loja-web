import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import { listarProdutos } from '../api/produtos'
import { registrarVenda } from '../api/vendas'
import NovaVenda from './NovaVenda'

vi.mock('../api/produtos', () => ({ listarProdutos: vi.fn() }))
vi.mock('../api/vendas', () => ({ registrarVenda: vi.fn() }))

type Pessoa = ReturnType<typeof userEvent.setup>

const produtos = [
    { id: 1, nome: 'Camiseta', preco: 10, estoque: 5 },
    { id: 2, nome: 'Boné', preco: 25.5, estoque: 3 },
    { id: 3, nome: 'Meia', preco: 8, estoque: 0 },
]

const vendaRegistrada = { id: 9, data: '2026-11-14T22:50:00', total: 45.5, itens: [] }

describe('NovaVenda', () => {
    const listarFalso = vi.mocked(listarProdutos)
    const registrarFalso = vi.mocked(registrarVenda)

    beforeEach(() => {
        listarFalso.mockReset()
        registrarFalso.mockReset()
        listarFalso.mockResolvedValue(produtos)
    })

    async function escolherProduto(pessoa: Pessoa, linha: number, id: number) {
        const campo = await screen.findByLabelText(`Produto ${linha}`)
        await pessoa.selectOptions(campo, String(id))
    }

    async function definirQuantidade(pessoa: Pessoa, linha: number, quantidade: string) {
        const campo = await screen.findByLabelText(`Quantidade ${linha}`)
        await pessoa.clear(campo)
        if (quantidade) {
            await pessoa.type(campo, quantidade)
        }
    }

    async function adicionarItem(pessoa: Pessoa) {
        await pessoa.click(screen.getByRole('button', { name: 'Adicionar item' }))
    }

    async function registrar(pessoa: Pessoa) {
        await pessoa.click(screen.getByRole('button', { name: 'Registrar venda' }))
    }

    async function montarVendaComDoisItens(pessoa: Pessoa) {
        await escolherProduto(pessoa, 1, 1)
        await definirQuantidade(pessoa, 1, '2')
        await adicionarItem(pessoa)
        await escolherProduto(pessoa, 2, 2)
    }

    it('mostra uma mensagem de carregamento enquanto a API responde', () => {
        listarFalso.mockReturnValue(new Promise(() => {}))

        render(<NovaVenda />)

        expect(screen.getByRole('status')).toHaveTextContent('Carregando produtos...')
    })

    it('mostra o erro do carregamento e tenta de novo ao clicar em Tentar novamente', async () => {
        listarFalso.mockRejectedValueOnce(new ApiError(0, 'Não foi possível conectar ao servidor.'))
        const pessoa = userEvent.setup()
        render(<NovaVenda />)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Não foi possível conectar ao servidor.',
        )

        await pessoa.click(screen.getByRole('button', { name: 'Tentar novamente' }))

        expect(await screen.findByLabelText('Produto 1')).toBeInTheDocument()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        expect(listarFalso).toHaveBeenCalledTimes(2)
    })

    it('mostra uma mensagem genérica quando o carregamento falha de forma inesperada', async () => {
        listarFalso.mockRejectedValue(new Error('falha qualquer'))

        render(<NovaVenda />)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Não foi possível carregar os produtos.',
        )
    })

    it('começa com uma linha, os produtos com o estoque e o total zerado', async () => {
        render(<NovaVenda />)

        expect(await screen.findByLabelText('Produto 1')).toHaveValue('')
        expect(screen.getByLabelText('Quantidade 1')).toHaveValue('1')
        expect(screen.getByRole('option', { name: 'Camiseta (estoque: 5)' })).toBeEnabled()
        expect(screen.getByRole('option', { name: 'Boné (estoque: 3)' })).toBeEnabled()
        expect(screen.getByRole('option', { name: 'Meia (sem estoque)' })).toBeDisabled()
        expect(screen.getByText(/^Total:\s*R\$\s0,00$/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Remover item 1' })).toBeDisabled()
    })

    it('adiciona e remove linhas de itens', async () => {
        const pessoa = userEvent.setup()
        render(<NovaVenda />)
        await screen.findByLabelText('Produto 1')

        await adicionarItem(pessoa)

        expect(screen.getByLabelText('Produto 2')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Remover item 1' })).toBeEnabled()

        await pessoa.click(screen.getByRole('button', { name: 'Remover item 2' }))

        expect(screen.queryByLabelText('Produto 2')).not.toBeInTheDocument()
    })

    it('calcula o subtotal de cada linha e o total da venda', async () => {
        const pessoa = userEvent.setup()
        render(<NovaVenda />)

        await montarVendaComDoisItens(pessoa)

        expect(screen.getByText(/^Subtotal:\s*R\$\s20,00$/)).toBeInTheDocument()
        expect(screen.getByText(/^Subtotal:\s*R\$\s25,50$/)).toBeInTheDocument()
        expect(screen.getByText(/^Total:\s*R\$\s45,50$/)).toBeInTheDocument()
    })

    it('registra a venda com uma única chamada, limpa a tela e atualiza o estoque', async () => {
        listarFalso
            .mockResolvedValueOnce(produtos)
            .mockResolvedValueOnce([
                { id: 1, nome: 'Camiseta', preco: 10, estoque: 3 },
                { id: 2, nome: 'Boné', preco: 25.5, estoque: 2 },
                { id: 3, nome: 'Meia', preco: 8, estoque: 0 },
            ])
        registrarFalso.mockResolvedValue(vendaRegistrada)
        const pessoa = userEvent.setup()
        render(<NovaVenda />)

        await montarVendaComDoisItens(pessoa)
        await registrar(pessoa)

        expect(await screen.findByText(/Venda registrada: total R\$\s45,50\./)).toBeInTheDocument()
        expect(registrarFalso).toHaveBeenCalledTimes(1)
        expect(registrarFalso).toHaveBeenCalledWith([
            { produtoId: 1, quantidade: 2 },
            { produtoId: 2, quantidade: 1 },
        ])
        expect(screen.getByLabelText('Produto 1')).toHaveValue('')
        expect(screen.queryByLabelText('Produto 2')).not.toBeInTheDocument()
        expect(screen.getByText(/^Total:\s*R\$\s0,00$/)).toBeInTheDocument()
        expect(listarFalso).toHaveBeenCalledTimes(2)
        expect(await screen.findByRole('option', { name: 'Camiseta (estoque: 3)' })).toBeInTheDocument()
    })

    it('exige a escolha do produto em todos os itens', async () => {
        const pessoa = userEvent.setup()
        render(<NovaVenda />)
        await screen.findByLabelText('Produto 1')

        await registrar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Escolha o produto em todos os itens.',
        )
        expect(registrarFalso).not.toHaveBeenCalled()
    })

    it.each(['', '0', '-1', '2,5', 'abc'])(
        'recusa a quantidade "%s"',
        async (quantidade) => {
            const pessoa = userEvent.setup()
            render(<NovaVenda />)
            await escolherProduto(pessoa, 1, 1)
            await definirQuantidade(pessoa, 1, quantidade)

            await registrar(pessoa)

            expect(await screen.findByRole('alert')).toHaveTextContent(
                'Informe uma quantidade inteira de 1 ou mais em todos os itens.',
            )
            expect(registrarFalso).not.toHaveBeenCalled()
        },
    )

    it('recusa o mesmo produto em mais de uma linha', async () => {
        const pessoa = userEvent.setup()
        render(<NovaVenda />)
        await escolherProduto(pessoa, 1, 1)
        await adicionarItem(pessoa)
        await escolherProduto(pessoa, 2, 1)

        await registrar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'O mesmo produto aparece mais de uma vez.',
        )
        expect(registrarFalso).not.toHaveBeenCalled()
    })

    it('mostra a mensagem da API e mantém os itens quando a venda é recusada', async () => {
        registrarFalso.mockRejectedValue(new ApiError(400, 'Estoque insuficiente para Boné'))
        const pessoa = userEvent.setup()
        render(<NovaVenda />)
        await montarVendaComDoisItens(pessoa)

        await registrar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent('Estoque insuficiente para Boné')
        expect(screen.getByLabelText('Produto 1')).toHaveValue('1')
        expect(screen.getByLabelText('Quantidade 1')).toHaveValue('2')
        expect(screen.getByLabelText('Produto 2')).toHaveValue('2')
        expect(screen.getByRole('button', { name: 'Registrar venda' })).toBeEnabled()
        expect(listarFalso).toHaveBeenCalledTimes(1)
    })

    it('mostra uma mensagem genérica quando o registro falha de forma inesperada', async () => {
        registrarFalso.mockRejectedValue(new Error('falha qualquer'))
        const pessoa = userEvent.setup()
        render(<NovaVenda />)
        await escolherProduto(pessoa, 1, 1)

        await registrar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Não foi possível registrar a venda.',
        )
    })

    it('desativa o botão enquanto a venda está sendo registrada', async () => {
        let concluir: () => void = () => {}
        registrarFalso.mockReturnValue(
            new Promise((resolve) => {
                concluir = () => resolve(vendaRegistrada)
            }),
        )
        const pessoa = userEvent.setup()
        render(<NovaVenda />)
        await escolherProduto(pessoa, 1, 1)

        await registrar(pessoa)

        expect(await screen.findByRole('button', { name: 'Registrando...' })).toBeDisabled()

        concluir()

        expect(await screen.findByText(/Venda registrada:/)).toBeInTheDocument()
    })
})