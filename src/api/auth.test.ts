import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { entrar, estaAutenticado, sair } from './auth'
import { ApiError } from './http'
import { lerToken, salvarToken } from './session'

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
        it('envia usuário e senha para /auth/login e guarda o token recebido', async () => {
            fetchFalso.mockResolvedValue(respostaJson({ token: 'token-novo' }))

            await entrar('admin', 'senha-de-teste')

            const [url, init] = fetchFalso.mock.calls[0] as [string, RequestInit]
            expect(url).toBe('http://api.teste/auth/login')
            expect(init.method).toBe('POST')
            expect(JSON.parse(init.body as string)).toEqual({
                username: 'admin',
                senha: 'senha-de-teste',
            })
            expect(lerToken()).toBe('token-novo')
        })

        it('não manda um token antigo junto com o login', async () => {
            salvarToken('token-antigo')
            fetchFalso.mockResolvedValue(respostaJson({ token: 'token-novo' }))

            await entrar('admin', 'senha-de-teste')

            const [, init] = fetchFalso.mock.calls[0] as [string, RequestInit]
            expect(init.headers).not.toHaveProperty('Authorization')
        })

        it('com credenciais inválidas mostra a mensagem da API e não guarda token', async () => {
            fetchFalso.mockResolvedValue(
                respostaJson({ status: 401, erro: 'Usuário ou senha inválidos' }, 401),
            )

            const erro = await capturarErro(entrar('admin', 'senha-errada'))

            expect(erro.status).toBe(401)
            expect(erro.message).toBe('Usuário ou senha inválidos')
            expect(lerToken()).toBeNull()
        })

        it('trata resposta sem token como erro e não guarda nada', async () => {
            fetchFalso.mockResolvedValue(respostaJson({}))

            const erro = await capturarErro(entrar('admin', 'senha-de-teste'))

            expect(erro.message).toBe('Resposta inesperada do servidor.')
            expect(lerToken()).toBeNull()
        })
    })

    describe('sair', () => {
        it('remove o token salvo', () => {
            salvarToken('abc123')

            sair()

            expect(lerToken()).toBeNull()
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
})