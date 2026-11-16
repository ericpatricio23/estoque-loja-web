import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { entrar, estaAutenticado, perfilDoUsuario, sair, usuarioLogado } from './auth'
import { ApiError } from './http'
import {
    lerNomeDeUsuario,
    lerPerfil,
    lerToken,
    salvarNomeDeUsuario,
    salvarPerfil,
    salvarToken,
} from './session'

function respostaJson(corpo: unknown, status = 200): Response {
    return new Response(JSON.stringify(corpo), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

async function capturarErro(promessa: Promise<unknown>): Promise<ApiError> {
    try {
        await promessa
    } catch (erro) {
        if (erro instanceof ApiError) {
            return erro
        }
        throw erro
    }
    throw new Error('Era esperado um erro, mas a chamada deu certo')
}

describe('auth', () => {
    const fetchFalso = vi.fn()

    beforeEach(() => {
        sessionStorage.clear()
        fetchFalso.mockReset()
        vi.stubEnv('VITE_API_URL', 'http://api.teste')
        vi.stubGlobal('fetch', fetchFalso)
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    describe('entrar', () => {
        it('envia usuário e senha para /auth/login e guarda o token, o perfil e o nome recebidos', async () => {
            fetchFalso.mockResolvedValue(respostaJson({ token: 'token-novo', perfil: 'FUNCIONARIO' }))

            await entrar('caixa-1', 'senha-de-teste')

            const [url, init] = fetchFalso.mock.calls[0] as [string, RequestInit]
            expect(url).toBe('http://api.teste/auth/login')
            expect(init.method).toBe('POST')
            expect(JSON.parse(init.body as string)).toEqual({
                username: 'caixa-1',
                senha: 'senha-de-teste',
            })
            expect(lerToken()).toBe('token-novo')
            expect(lerPerfil()).toBe('FUNCIONARIO')
            expect(lerNomeDeUsuario()).toBe('caixa-1')
        })

        it('não manda um token antigo junto com o login', async () => {
            salvarToken('token-antigo')
            fetchFalso.mockResolvedValue(respostaJson({ token: 'token-novo', perfil: 'ADMIN' }))

            await entrar('admin', 'senha-de-teste')

            const [, init] = fetchFalso.mock.calls[0] as [string, RequestInit]
            expect(init.headers).not.toHaveProperty('Authorization')
        })

        it('com credenciais inválidas mostra a mensagem da API e não guarda nada', async () => {
            fetchFalso.mockResolvedValue(
                respostaJson({ status: 401, erro: 'Usuário ou senha inválidos' }, 401),
            )

            const erro = await capturarErro(entrar('admin', 'senha-errada'))

            expect(erro.status).toBe(401)
            expect(erro.message).toBe('Usuário ou senha inválidos')
            expect(lerToken()).toBeNull()
            expect(lerPerfil()).toBeNull()
            expect(lerNomeDeUsuario()).toBeNull()
        })

        it('trata resposta sem token como erro e não guarda nada', async () => {
            fetchFalso.mockResolvedValue(respostaJson({ perfil: 'ADMIN' }))

            const erro = await capturarErro(entrar('admin', 'senha-de-teste'))

            expect(erro.message).toBe('Resposta inesperada do servidor.')
            expect(lerToken()).toBeNull()
            expect(lerPerfil()).toBeNull()
            expect(lerNomeDeUsuario()).toBeNull()
        })

        it('trata resposta sem perfil como erro e não guarda o token', async () => {
            fetchFalso.mockResolvedValue(respostaJson({ token: 'token-novo' }))

            const erro = await capturarErro(entrar('admin', 'senha-de-teste'))

            expect(erro.message).toBe('Resposta inesperada do servidor.')
            expect(lerToken()).toBeNull()
            expect(lerPerfil()).toBeNull()
            expect(lerNomeDeUsuario()).toBeNull()
        })

        it('trata um perfil desconhecido como erro e não guarda nada', async () => {
            fetchFalso.mockResolvedValue(respostaJson({ token: 'token-novo', perfil: 'DONO' }))

            const erro = await capturarErro(entrar('admin', 'senha-de-teste'))

            expect(erro.message).toBe('Resposta inesperada do servidor.')
            expect(lerToken()).toBeNull()
            expect(lerPerfil()).toBeNull()
            expect(lerNomeDeUsuario()).toBeNull()
        })
    })

    describe('sair', () => {
        it('remove o token salvo', () => {
            salvarToken('abc123')

            sair()

            expect(lerToken()).toBeNull()
        })

        it('remove também o perfil salvo', () => {
            salvarToken('abc123')
            salvarPerfil('ADMIN')

            sair()

            expect(lerPerfil()).toBeNull()
        })

        it('remove também o nome de usuário salvo', () => {
            salvarToken('abc123')
            salvarNomeDeUsuario('admin')

            sair()

            expect(lerNomeDeUsuario()).toBeNull()
        })
    })

    describe('estaAutenticado', () => {
        it('é falso sem token', () => {
            expect(estaAutenticado()).toBe(false)
        })

        it('é verdadeiro com token salvo', () => {
            salvarToken('abc123')

            expect(estaAutenticado()).toBe(true)
        })
    })

    describe('perfilDoUsuario', () => {
        it('é nulo quando não há sessão', () => {
            expect(perfilDoUsuario()).toBeNull()
        })

        it('devolve o perfil guardado no login', () => {
            salvarPerfil('FUNCIONARIO')

            expect(perfilDoUsuario()).toBe('FUNCIONARIO')
        })
    })

    describe('usuarioLogado', () => {
        it('é nulo quando não há sessão', () => {
            expect(usuarioLogado()).toBeNull()
        })

        it('devolve o nome guardado no login', () => {
            salvarNomeDeUsuario('caixa-1')

            expect(usuarioLogado()).toBe('caixa-1')
        })
    })
})