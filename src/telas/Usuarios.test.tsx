import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/http'
import { criarUsuario } from '../api/usuarios'
import Usuarios from './Usuarios'

vi.mock('../api/usuarios', () => ({ criarUsuario: vi.fn() }))

type Pessoa = ReturnType<typeof userEvent.setup>

const SENHA = 'senha-de-teste-123'

describe('Usuarios', () => {
    const criarFalso = vi.mocked(criarUsuario)

    beforeEach(() => {
        criarFalso.mockReset()
        criarFalso.mockResolvedValue({ id: 5, username: 'caixa-1', perfil: 'FUNCIONARIO' })
    })

    async function preencher(pessoa: Pessoa, usuario: string, senha: string, confirmacao: string) {
        if (usuario) {
            await pessoa.type(screen.getByLabelText('Nome de usuário'), usuario)
        }
        if (senha) {
            await pessoa.type(screen.getByLabelText('Senha'), senha)
        }
        if (confirmacao) {
            await pessoa.type(screen.getByLabelText('Confirmar senha'), confirmacao)
        }
    }

    async function enviar(pessoa: Pessoa) {
        await pessoa.click(screen.getByRole('button', { name: 'Criar usuário' }))
    }

    it('mostra os campos, o perfil Funcionário escolhido e o botão', () => {
        render(<Usuarios />)

        expect(screen.getByLabelText('Nome de usuário')).toHaveValue('')
        expect(screen.getByLabelText('Senha')).toHaveValue('')
        expect(screen.getByLabelText('Confirmar senha')).toHaveValue('')
        expect(screen.getByLabelText('Perfil')).toHaveValue('FUNCIONARIO')
        expect(screen.getByRole('option', { name: 'Funcionário' })).toBeInTheDocument()
        expect(screen.getByRole('option', { name: 'Administrador' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Criar usuário' })).toBeEnabled()
    })

    it('oculta o que é digitado nas senhas', () => {
        render(<Usuarios />)

        expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password')
        expect(screen.getByLabelText('Confirmar senha')).toHaveAttribute('type', 'password')
    })

    it('cria um funcionário, avisa e limpa os campos', async () => {
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'caixa-1', SENHA, SENHA)
        await enviar(pessoa)

        expect(await screen.findByRole('status')).toHaveTextContent('Usuário caixa-1 criado.')
        expect(criarFalso).toHaveBeenCalledTimes(1)
        expect(criarFalso).toHaveBeenCalledWith({
            username: 'caixa-1',
            senha: SENHA,
            perfil: 'FUNCIONARIO',
        })
        expect(screen.getByLabelText('Nome de usuário')).toHaveValue('')
        expect(screen.getByLabelText('Senha')).toHaveValue('')
        expect(screen.getByLabelText('Confirmar senha')).toHaveValue('')
        expect(screen.getByLabelText('Perfil')).toHaveValue('FUNCIONARIO')
    })

    it('cria um administrador quando o perfil é escolhido', async () => {
        criarFalso.mockResolvedValue({ id: 6, username: 'gerente', perfil: 'ADMIN' })
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'gerente', SENHA, SENHA)
        await pessoa.selectOptions(screen.getByLabelText('Perfil'), 'ADMIN')
        await enviar(pessoa)

        expect(await screen.findByRole('status')).toHaveTextContent('Usuário gerente criado.')
        expect(criarFalso).toHaveBeenCalledWith({
            username: 'gerente',
            senha: SENHA,
            perfil: 'ADMIN',
        })
    })

    it('ignora espaços nas pontas do nome de usuário', async () => {
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, '  caixa-1  ', SENHA, SENHA)
        await enviar(pessoa)

        await waitFor(() => expect(criarFalso).toHaveBeenCalledTimes(1))
        expect(criarFalso).toHaveBeenCalledWith({
            username: 'caixa-1',
            senha: SENHA,
            perfil: 'FUNCIONARIO',
        })
    })

    it.each(['', '   '])('exige o nome de usuário "%s"', async (nome) => {
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, nome, SENHA, SENHA)
        await enviar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent('Informe o nome de usuário.')
        expect(criarFalso).not.toHaveBeenCalled()
    })

    it.each(['', 'curta1', '1234567'])('recusa a senha "%s" por ser curta', async (senha) => {
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'caixa-1', senha, senha)
        await enviar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'A senha deve ter pelo menos 8 caracteres.',
        )
        expect(criarFalso).not.toHaveBeenCalled()
    })

    it('aceita uma senha com exatamente 8 caracteres', async () => {
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'caixa-1', '12345678', '12345678')
        await enviar(pessoa)

        await waitFor(() => expect(criarFalso).toHaveBeenCalledTimes(1))
    })

    it('recusa quando as duas senhas são diferentes', async () => {
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'caixa-1', SENHA, 'senha-de-teste-124')
        await enviar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent('As senhas não conferem.')
        expect(criarFalso).not.toHaveBeenCalled()
    })

    it('mostra a mensagem da API, mantém nome e perfil e limpa as senhas', async () => {
        criarFalso.mockRejectedValue(new ApiError(409, 'Já existe um usuário com este nome'))
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'caixa-1', SENHA, SENHA)
        await pessoa.selectOptions(screen.getByLabelText('Perfil'), 'ADMIN')
        await enviar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Já existe um usuário com este nome',
        )
        expect(screen.getByLabelText('Nome de usuário')).toHaveValue('caixa-1')
        expect(screen.getByLabelText('Perfil')).toHaveValue('ADMIN')
        expect(screen.getByLabelText('Senha')).toHaveValue('')
        expect(screen.getByLabelText('Confirmar senha')).toHaveValue('')
        expect(screen.getByRole('button', { name: 'Criar usuário' })).toBeEnabled()
    })

    it('mostra uma mensagem genérica para erros inesperados', async () => {
        criarFalso.mockRejectedValue(new Error('falha qualquer'))
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'caixa-1', SENHA, SENHA)
        await enviar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Não foi possível criar o usuário.',
        )
    })

    it('desativa o botão enquanto o usuário está sendo criado', async () => {
        let concluir: () => void = () => {}
        criarFalso.mockReturnValue(
            new Promise((resolve) => {
                concluir = () => resolve({ id: 5, username: 'caixa-1', perfil: 'FUNCIONARIO' })
            }),
        )
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'caixa-1', SENHA, SENHA)
        await enviar(pessoa)

        expect(await screen.findByRole('button', { name: 'Criando...' })).toBeDisabled()

        concluir()

        expect(await screen.findByText('Usuário caixa-1 criado.')).toBeInTheDocument()
    })

    it('remove a mensagem de sucesso antiga quando uma nova tentativa falha', async () => {
        criarFalso
            .mockResolvedValueOnce({ id: 5, username: 'caixa-1', perfil: 'FUNCIONARIO' })
            .mockRejectedValueOnce(new ApiError(409, 'Já existe um usuário com este nome'))
        const pessoa = userEvent.setup()
        render(<Usuarios />)

        await preencher(pessoa, 'caixa-1', SENHA, SENHA)
        await enviar(pessoa)
        await screen.findByText('Usuário caixa-1 criado.')

        await preencher(pessoa, 'caixa-1', SENHA, SENHA)
        await enviar(pessoa)

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Já existe um usuário com este nome',
        )
        expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
})