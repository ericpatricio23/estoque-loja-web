import { ApiError, requisitar } from './http'
import {
    lerNomeDeUsuario,
    lerPerfil,
    lerToken,
    limparToken,
    salvarNomeDeUsuario,
    salvarPerfil,
    salvarToken,
} from './session'
import type { Perfil } from './session'

interface RespostaLogin {
    token?: unknown
    perfil?: unknown
}

export async function entrar(username: string, senha: string): Promise<void> {
    const resposta = await requisitar<RespostaLogin | undefined>('/auth/login', {
        metodo: 'POST',
        corpo: { username, senha },
        publica: true,
    })

    const token = resposta?.token
    const perfil = resposta?.perfil

    if (typeof token !== 'string' || token === '' || (perfil !== 'ADMIN' && perfil !== 'FUNCIONARIO')) {
        throw new ApiError(500, 'Resposta inesperada do servidor.')
    }

    salvarToken(token)
    salvarPerfil(perfil)
    salvarNomeDeUsuario(username)
}

export function sair(): void {
    limparToken()
}

export function estaAutenticado(): boolean {
    return lerToken() !== null
}

export function perfilDoUsuario(): Perfil | null {
    return lerPerfil()
}

export function usuarioLogado(): string | null {
    return lerNomeDeUsuario()
}