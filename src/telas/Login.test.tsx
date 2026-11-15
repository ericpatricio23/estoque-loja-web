import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { entrar } from '../api/auth'
import { ApiError } from '../api/http'
import Login from './Login'

vi.mock('../api/auth', () => ({ entrar: vi.fn() }))

describe('Login', () => {
    const entrarFalso = vi.mocked(entrar)
    const aoEntrar = vi.fn()

    beforeEach(() => {
        entrarFalso.mockReset()
        aoEntrar.mockReset()
    })

    async function preencherEEnviar(usuario: string, senha: string) {
        const pessoa = userEvent.setup()

        if (usuario) {
            await pessoa.type(screen.getByLabelText('Usuário'), usuario)
        }
        if (senha) {
            await pessoa.type(screen.getByLabelText('Senha'), senha)
        }
        await pessoa.click(screen.getByRole('button', { name: 'Entrar' }))
    }

    it('mostra os campos e o botão de entrar', () => {
        render(<Login aoEntrar={aoEntrar} />)

        expect(screen.getByLabelText('Usuário')).toBeInTheDocument()
        expect(screen.getByLabelText('Senha')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
    })

    it('oculta o que é digitado na senha', () => {
        render(<Login aoEntrar={aoEntrar} />)

        expect(screen.getByLabelText('Senha')).toHaveAttribute('type', 'password')
    })

    it('envia usuário e senha e avisa quando o login dá certo', async () => {
        entrarFalso.mockResolvedValue(undefined)
        render(<Login aoEntrar={aoEntrar} />)

        await preencherEEnviar('admin', 'senha-de-teste')

        await waitFor(() => expect(aoEntrar).toHaveBeenCalledTimes(1))
        expect(entrarFalso).toHaveBeenCalledWith('admin', 'senha-de-teste')
    })

    it('ignora espaços nas pontas do usuário', async () => {
        entrarFalso.mockResolvedValue(undefined)
        render(<Login aoEntrar={aoEntrar} />)

        await preencherEEnviar('  admin  ', 'senha-de-teste')

        await waitFor(() => expect(aoEntrar).toHaveBeenCalledTimes(1))
        expect(entrarFalso).toHaveBeenCalledWith('admin', 'senha-de-teste')
    })

    it('não chama a API quando os campos estão vazios', async () => {
        render(<Login aoEntrar={aoEntrar} />)

        await preencherEEnviar('', '')

        expect(await screen.findByRole('alert')).toHaveTextContent('Informe usuário e senha.')
        expect(entrarFalso).not.toHaveBeenCalled()
        expect(aoEntrar).not.toHaveBeenCalled()
    })

    it('mostra a mensagem da API quando as credenciais são inválidas', async () => {
        entrarFalso.mockRejectedValue(new ApiError(401, 'Usuário ou senha inválidos'))
        render(<Login aoEntrar={aoEntrar} />)

        await preencherEEnviar('admin', 'senha-errada')

        expect(await screen.findByRole('alert')).toHaveTextContent('Usuário ou senha inválidos')
        expect(aoEntrar).not.toHaveBeenCalled()
        expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
    })

    it('mostra uma mensagem genérica para erros inesperados', async () => {
        entrarFalso.mockRejectedValue(new Error('falha qualquer'))
        render(<Login aoEntrar={aoEntrar} />)

        await preencherEEnviar('admin', 'senha-de-teste')

        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Não foi possível entrar. Tente novamente.',
        )
        expect(aoEntrar).not.toHaveBeenCalled()
    })

    it('desativa o botão enquanto a API responde', async () => {
        let concluir: () => void = () => {}
        entrarFalso.mockReturnValue(
            new Promise<void>((resolve) => {
                concluir = resolve
            }),
        )
        render(<Login aoEntrar={aoEntrar} />)

        await preencherEEnviar('admin', 'senha-de-teste')

        expect(await screen.findByRole('button', { name: 'Entrando...' })).toBeDisabled()

        concluir()

        await waitFor(() => expect(aoEntrar).toHaveBeenCalledTimes(1))
    })
})