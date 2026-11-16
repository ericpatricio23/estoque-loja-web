import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usuarioLogado } from '../api/auth'
import { ApiError } from '../api/http'
import { criarUsuario, listarUsuarios, removerUsuario } from '../api/usuarios'
import type { Usuario } from '../api/usuarios'
import Usuarios from './Usuarios'

vi.mock('../api/auth', () => ({ usuarioLogado: vi.fn() }))
vi.mock('../api/usuarios', () => ({
    criarUsuario: vi.fn(),
    listarUsuarios: vi.fn(),
    removerUsuario: vi.fn(),
}))

type Pessoa = ReturnType<typeof userEvent.setup>

const SENHA = 'senha-de-teste-123'

const existentes: Usuario[] = [
    { id: 1, username: 'admin', perfil: 'ADMIN' },
    { id: 2, username: 'caixa-1', perfil: 'FUNCIONARIO' },
]

describe('Usuarios', () => {
    const criarFalso = vi.mocked(criarUsuario)
    const listarFalso = vi.mocked(listarUsuarios)
    const removerFalso = vi.mocked(removerUsuario)

    beforeEach(() => {
        criarFalso.mockReset()
        listarFalso.mockReset()
        removerFalso.mockReset()
        vi.mocked(usuarioLogado).mockReturnValue('admin')
        listarFalso.mockResolvedValue(existentes)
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

    describe('formulário de novo usuário', () => {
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

    describe('lista de usuários', () => {
        it('mostra uma mensagem de carregamento enquanto a API responde', () => {
            listarFalso.mockReturnValue(new Promise(() => {}))

            render(<Usuarios />)

            expect(screen.getByRole('status')).toHaveTextContent('Carregando usuários...')
        })

        it('lista os usuários com o perfil em português', async () => {
            render(<Usuarios />)

            const tabela = await screen.findByRole('table')

            expect(within(tabela).getByRole('columnheader', { name: 'Usuário' })).toBeInTheDocument()
            expect(within(tabela).getByRole('columnheader', { name: 'Perfil' })).toBeInTheDocument()
            expect(within(tabela).getByRole('row', { name: /^admin/ })).toHaveTextContent(
                'Administrador',
            )
            expect(within(tabela).getByRole('row', { name: /^caixa-1/ })).toHaveTextContent(
                'Funcionário',
            )
        })

        it('avisa quando não há usuários cadastrados', async () => {
            listarFalso.mockResolvedValue([])

            render(<Usuarios />)

            expect(await screen.findByText('Nenhum usuário cadastrado.')).toBeInTheDocument()
            expect(screen.queryByRole('table')).not.toBeInTheDocument()
        })

        it('mostra o erro do carregamento e tenta de novo ao clicar em Tentar novamente', async () => {
            listarFalso.mockRejectedValueOnce(new ApiError(0, 'Não foi possível conectar ao servidor.'))
            const pessoa = userEvent.setup()
            render(<Usuarios />)

            expect(await screen.findByRole('alert')).toHaveTextContent(
                'Não foi possível conectar ao servidor.',
            )
            expect(screen.getByLabelText('Nome de usuário')).toBeInTheDocument()

            await pessoa.click(screen.getByRole('button', { name: 'Tentar novamente' }))

            expect(await screen.findByRole('table')).toBeInTheDocument()
            expect(screen.queryByRole('alert')).not.toBeInTheDocument()
            expect(listarFalso).toHaveBeenCalledTimes(2)
        })

        it('mostra uma mensagem genérica quando o carregamento falha de forma inesperada', async () => {
            listarFalso.mockRejectedValue(new Error('falha qualquer'))

            render(<Usuarios />)

            expect(await screen.findByRole('alert')).toHaveTextContent(
                'Não foi possível carregar os usuários.',
            )
        })

        it('oferece Remover em cada linha e desativa o da pessoa que está logada', async () => {
            render(<Usuarios />)

            expect(await screen.findByRole('button', { name: 'Remover caixa-1' })).toBeEnabled()
            expect(screen.getByRole('button', { name: 'Remover admin' })).toBeDisabled()
        })

        it('pede confirmação antes de remover, sem chamar a API', async () => {
            const pessoa = userEvent.setup()
            render(<Usuarios />)

            await pessoa.click(await screen.findByRole('button', { name: 'Remover caixa-1' }))

            const confirmacao = await screen.findByRole('alertdialog', { name: /Remover caixa-1/ })
            expect(confirmacao).toHaveTextContent(
                'Remover caixa-1? Esta pessoa perde o acesso na hora.',
            )
            expect(removerFalso).not.toHaveBeenCalled()
        })

        it('mantém o usuário ao escolher Manter usuário', async () => {
            const pessoa = userEvent.setup()
            render(<Usuarios />)

            await pessoa.click(await screen.findByRole('button', { name: 'Remover caixa-1' }))
            await pessoa.click(screen.getByRole('button', { name: 'Manter usuário' }))

            expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
            expect(screen.getByRole('button', { name: 'Remover caixa-1' })).toBeInTheDocument()
            expect(removerFalso).not.toHaveBeenCalled()
            expect(listarFalso).toHaveBeenCalledTimes(1)
        })

        it('remove o usuário confirmado, avisa e recarrega a lista', async () => {
            listarFalso
                .mockResolvedValueOnce(existentes)
                .mockResolvedValueOnce(existentes.filter((usuario) => usuario.username !== 'caixa-1'))
            removerFalso.mockResolvedValue(undefined)
            const pessoa = userEvent.setup()
            render(<Usuarios />)

            await pessoa.click(await screen.findByRole('button', { name: 'Remover caixa-1' }))
            await pessoa.click(screen.getByRole('button', { name: 'Confirmar remoção' }))

            expect(await screen.findByRole('status')).toHaveTextContent('Usuário caixa-1 removido.')
            await waitFor(() =>
                expect(screen.queryByRole('button', { name: 'Remover caixa-1' })).not.toBeInTheDocument(),
            )
            expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
            expect(removerFalso).toHaveBeenCalledTimes(1)
            expect(removerFalso).toHaveBeenCalledWith(2)
            expect(listarFalso).toHaveBeenCalledTimes(2)
        })

        it('mostra a mensagem da API e mantém a confirmação aberta quando a remoção é recusada', async () => {
            removerFalso.mockRejectedValue(new ApiError(404, 'Usuário não encontrado'))
            const pessoa = userEvent.setup()
            render(<Usuarios />)

            await pessoa.click(await screen.findByRole('button', { name: 'Remover caixa-1' }))
            await pessoa.click(screen.getByRole('button', { name: 'Confirmar remoção' }))

            expect(await screen.findByRole('alert')).toHaveTextContent('Usuário não encontrado')
            expect(screen.getByRole('alertdialog')).toBeInTheDocument()
            expect(screen.getByRole('button', { name: 'Confirmar remoção' })).toBeEnabled()
            expect(listarFalso).toHaveBeenCalledTimes(1)
        })

        it('mostra uma mensagem genérica quando a remoção falha de forma inesperada', async () => {
            removerFalso.mockRejectedValue(new Error('falha qualquer'))
            const pessoa = userEvent.setup()
            render(<Usuarios />)

            await pessoa.click(await screen.findByRole('button', { name: 'Remover caixa-1' }))
            await pessoa.click(screen.getByRole('button', { name: 'Confirmar remoção' }))

            expect(await screen.findByRole('alert')).toHaveTextContent(
                'Não foi possível remover o usuário.',
            )
        })

        it('desativa os botões enquanto a remoção está em andamento', async () => {
            let concluir: () => void = () => {}
            removerFalso.mockReturnValue(
                new Promise<void>((resolve) => {
                    concluir = resolve
                }),
            )
            const pessoa = userEvent.setup()
            render(<Usuarios />)

            await pessoa.click(await screen.findByRole('button', { name: 'Remover caixa-1' }))
            await pessoa.click(screen.getByRole('button', { name: 'Confirmar remoção' }))

            expect(await screen.findByRole('button', { name: 'Removendo...' })).toBeDisabled()
            expect(screen.getByRole('button', { name: 'Manter usuário' })).toBeDisabled()

            concluir()

            expect(await screen.findByText('Usuário caixa-1 removido.')).toBeInTheDocument()
        })

        it('recarrega a lista depois de criar um usuário', async () => {
            const novo: Usuario = { id: 5, username: 'caixa-9', perfil: 'FUNCIONARIO' }
            listarFalso
                .mockResolvedValueOnce(existentes)
                .mockResolvedValueOnce([...existentes, novo])
            criarFalso.mockResolvedValue(novo)
            const pessoa = userEvent.setup()
            render(<Usuarios />)
            await screen.findByRole('button', { name: 'Remover caixa-1' })

            await preencher(pessoa, 'caixa-9', SENHA, SENHA)
            await enviar(pessoa)

            expect(await screen.findByRole('button', { name: 'Remover caixa-9' })).toBeInTheDocument()
            expect(listarFalso).toHaveBeenCalledTimes(2)
        })
    })
})