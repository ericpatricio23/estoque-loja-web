import { ApiError, requisitar } from './http'
import { lerToken, limparToken, salvarToken } from './session'

interface RespostaLogin {
    token?: unknown
}

export async function entrar(username: string, senha: string): Promise<void> {
    const resposta = await requisitar<RespostaLogin | undefined>('/auth/login', {
        metodo: 'POST',
        corpo: { username, senha },
        publica: true,
    })

    const token = resposta?.token

    if (typeof token !== 'string' || token === '') {
        throw new ApiError(500, 'Resposta inesperada do servidor.')
    }

    salvarToken(token)
}

export function sair(): void {
    limparToken()
}

export function estaAutenticado(): boolean {
    return lerToken() !== null
}