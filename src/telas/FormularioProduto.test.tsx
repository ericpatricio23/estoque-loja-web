import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import FormularioProduto from './FormularioProduto'

describe('FormularioProduto', () => {
    const aoSalvar = vi.fn()
    const aoCancelar = vi.fn()

    beforeEach(() => {
        aoSalvar.mockReset()
        aoSalvar.mockResolvedValue(undefined)
        aoCancelar.mockReset()
    })

    async function preencher(nome: string, preco: string, estoque: string) {
        const pessoa = userEvent.setup()

        if (nome) await pessoa.type(screen.getByLabelText('Nome'), nome)
        if (preco) await pessoa.type(screen.getByLabelText('Preço'), preco)
        if (estoque) await pessoa.type(screen.getByLabelText('Estoque'), estoque)

        return pessoa
    }

    async function salvar(pessoa: ReturnType<typeof userEvent.setup>) {
        await pessoa.click(screen.getByRole('button', { name: 'Salvar' }))
    }

    it('começa com os campos vazios ao cadastrar', () => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        expect(screen.getByLabelText('Nome')).toHaveValue('')
        expect(screen.getByLabelText('Preço')).toHaveValue('')
        expect(screen.getByLabelText('Estoque')).toHaveValue('')
    })

    it('vem preenchido ao editar, com o preço no formato brasileiro', () => {
        render(
            <FormularioProduto
                produto={{ id: 7, nome: 'Boné', preco: 59.9, estoque: 3 }}
                aoSalvar={aoSalvar}
                aoCancelar={aoCancelar}
            />,
        )

        expect(screen.getByLabelText('Nome')).toHaveValue('Boné')
        expect(screen.getByLabelText('Preço')).toHaveValue('59,90')
        expect(screen.getByLabelText('Estoque')).toHaveValue('3')
    })

    it('envia os dados com o preço convertido para número', async () => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Camiseta', '59,90', '10')
        await salvar(pessoa)

        await waitFor(() => expect(aoSalvar).toHaveBeenCalledTimes(1))
        expect(aoSalvar).toHaveBeenCalledWith({ nome: 'Camiseta', preco: 59.9, estoque: 10 })
    })

    it('aceita o preço com ponto decimal', async () => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Camiseta', '59.9', '10')
        await salvar(pessoa)

        await waitFor(() => expect(aoSalvar).toHaveBeenCalledTimes(1))
        expect(aoSalvar).toHaveBeenCalledWith({ nome: 'Camiseta', preco: 59.9, estoque: 10 })
    })

    it('aceita o preço com separador de milhar', async () => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Casaco', '1.234,50', '2')
        await salvar(pessoa)

        await waitFor(() => expect(aoSalvar).toHaveBeenCalledTimes(1))
        expect(aoSalvar).toHaveBeenCalledWith({ nome: 'Casaco', preco: 1234.5, estoque: 2 })
    })

    it('ignora espaços nas pontas do nome', async () => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('  Camiseta  ', '59,90', '10')
        await salvar(pessoa)

        await waitFor(() => expect(aoSalvar).toHaveBeenCalledTimes(1))
        expect(aoSalvar).toHaveBeenCalledWith({ nome: 'Camiseta', preco: 59.9, estoque: 10 })
    })

    it('exige o nome do produto', async () => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('', '59,90', '10')
        await salvar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent('Informe o nome do produto.')
        expect(aoSalvar).not.toHaveBeenCalled()
    })

    it.each(['', '0', 'abc', '-5'])('recusa o preço "%s"', async (preco) => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Camiseta', preco, '10')
        await salvar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Informe um preço maior que zero.',
        )
        expect(aoSalvar).not.toHaveBeenCalled()
    })

    it.each(['', '-1', '2,5', 'abc'])('recusa o estoque "%s"', async (estoque) => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Camiseta', '59,90', estoque)
        await salvar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Informe um estoque inteiro, zero ou maior.',
        )
        expect(aoSalvar).not.toHaveBeenCalled()
    })

    it('aceita estoque zero', async () => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Camiseta', '59,90', '0')
        await salvar(pessoa)

        await waitFor(() => expect(aoSalvar).toHaveBeenCalledTimes(1))
        expect(aoSalvar).toHaveBeenCalledWith({ nome: 'Camiseta', preco: 59.9, estoque: 0 })
    })

    it('mostra a mensagem da API quando ela recusa os dados', async () => {
        aoSalvar.mockRejectedValue(new ApiError(400, 'O preço deve ser maior que zero'))
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Camiseta', '59,90', '10')
        await salvar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'O preço deve ser maior que zero',
        )
        expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled()
    })

    it('mostra uma mensagem genérica para erros inesperados', async () => {
        aoSalvar.mockRejectedValue(new Error('falha qualquer'))
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Camiseta', '59,90', '10')
        await salvar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Não foi possível salvar o produto.',
        )
    })

    it('desativa o botão enquanto salva', async () => {
        let concluir: () => void = () => {}
        aoSalvar.mockReturnValue(
            new Promise<void>((resolve) => {
                concluir = resolve
            }),
        )
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)

        const pessoa = await preencher('Camiseta', '59,90', '10')
        await salvar(pessoa)

        expect(await screen.findByRole('button', { name: 'Salvando...' })).toBeDisabled()

        concluir()

        await waitFor(() => expect(aoSalvar).toHaveBeenCalledTimes(1))
    })

    it('avisa quando o usuário cancela', async () => {
        render(<FormularioProduto aoSalvar={aoSalvar} aoCancelar={aoCancelar} />)
        const pessoa = userEvent.setup()

        await pessoa.click(screen.getByRole('button', { name: 'Cancelar' }))

        expect(aoCancelar).toHaveBeenCalledTimes(1)
    })
})