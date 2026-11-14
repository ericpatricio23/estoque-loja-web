import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, registrarAoExpirarSessao, requisitar } from './http'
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
    throw new Error('Era esperado um erro, mas a requisição deu certo')
}

describe('requisitar', () => {
    const fetchFalso = vi.fn()
    const aoExpirar = vi.fn()

    function ultimaChamada(): [string, RequestInit] {
        return fetchFalso.mock.calls[0] as [string, RequestInit]
    }

    beforeEach(() => {
        sessionStorage.clear()
        fetchFalso.mockReset()
        aoExpirar.mockReset()
        vi.stubEnv('VITE_API_URL', 'http://api.teste')
        vi.stubGlobal('fetch', fetchFalso)
        registrarAoExpirarSessao(aoExpirar)
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
        registrarAoExpirarSessao(null)
    })

    it('monta a URL a partir de VITE_API_URL e devolve o JSON', async () => {
        fetchFalso.mockResolvedValue(respostaJson([{ id: 1 }]))

        const resultado = await requisitar('/produtos')

        const [url, init] = ultimaChamada()
        expect(url).toBe('http://api.teste/produtos')
        expect(init.method).toBe('GET')
        expect(resultado).toEqual([{ id: 1 }])
    })

    it('ignora a barra final do endereço configurado', async () => {
        vi.stubEnv('VITE_API_URL', 'http://api.teste/')
        fetchFalso.mockResolvedValue(respostaJson([]))

        await requisitar('/produtos')

        expect(ultimaChamada()[0]).toBe('http://api.teste/produtos')
    })

    it('envia o token salvo no cabeçalho Authorization', async () => {
        salvarToken('abc123')
        fetchFalso.mockResolvedValue(respostaJson([]))

        await requisitar('/produtos')

        expect(ultimaChamada()[1].headers).toMatchObject({
            Authorization: 'Bearer abc123',
        })
    })

    it('não envia Authorization quando não há token', async () => {
        fetchFalso.mockResolvedValue(respostaJson([]))

        await requisitar('/produtos')

        expect(ultimaChamada()[1].headers).not.toHaveProperty('Authorization')
    })

    it('não envia o token em rotas públicas', async () => {
        salvarToken('abc123')
        fetchFalso.mockResolvedValue(respostaJson({ token: 'novo' }))

        await requisitar('/auth/login', {
            metodo: 'POST',
            corpo: { username: 'admin', senha: 'x' },
            publica: true,
        })

        expect(ultimaChamada()[1].headers).not.toHaveProperty('Authorization')
    })

    it('envia o corpo como JSON', async () => {
        fetchFalso.mockResolvedValue(respostaJson({ id: 1 }))

        await requisitar('/produtos', {
            metodo: 'POST',
            corpo: { nome: 'Camiseta' },
        })

        const [, init] = ultimaChamada()
        expect(init.method).toBe('POST')
        expect(init.body).toBe('{"nome":"Camiseta"}')
        expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
    })

    it('devolve undefined quando a resposta não tem corpo', async () => {
        fetchFalso.mockResolvedValue(new Response(null, { status: 204 }))

        const resultado = await requisitar('/produtos/1', { metodo: 'DELETE' })

        expect(resultado).toBeUndefined()
    })

    it('usa a mensagem do campo erro devolvido pela API', async () => {
        fetchFalso.mockResolvedValue(
            respostaJson(
                { data: '2026-11-14T20:46:05', status: 400, erro: 'O preço deve ser maior que zero' },
                400,
            ),
        )

        const erro = await capturarErro(requisitar('/produtos', { metodo: 'POST', corpo: {} }))

        expect(erro.status).toBe(400)
        expect(erro.message).toBe('O preço deve ser maior que zero')
    })

    it('401 em rota protegida limpa o token, avisa a aplicação e lança erro', async () => {
        salvarToken('abc123')
        fetchFalso.mockResolvedValue(respostaJson({ erro: 'Autenticação necessária' }, 401))

        const erro = await capturarErro(requisitar('/produtos', { metodo: 'POST', corpo: {} }))

        expect(erro.status).toBe(401)
        expect(erro.message).toBe('Sua sessão expirou. Entre novamente.')
        expect(lerToken()).toBeNull()
        expect(aoExpirar).toHaveBeenCalledTimes(1)
    })

    it('401 no login é só erro de credenciais e não encerra a sessão', async () => {
        salvarToken('abc123')
        fetchFalso.mockResolvedValue(respostaJson({ erro: 'Usuário ou senha inválidos' }, 401))

        const erro = await capturarErro(
            requisitar('/auth/login', { metodo: 'POST', corpo: {}, publica: true }),
        )

        expect(erro.status).toBe(401)
        expect(erro.message).toBe('Usuário ou senha inválidos')
        expect(lerToken()).toBe('abc123')
        expect(aoExpirar).not.toHaveBeenCalled()
    })

    it('403 mantém a sessão e avisa que falta permissão', async () => {
        salvarToken('abc123')
        fetchFalso.mockResolvedValue(respostaJson({ erro: 'Acesso negado' }, 403))

        const erro = await capturarErro(requisitar('/produtos', { metodo: 'POST', corpo: {} }))

        expect(erro.status).toBe(403)
        expect(erro.message).toBe('Você não tem permissão para esta ação.')
        expect(lerToken()).toBe('abc123')
        expect(aoExpirar).not.toHaveBeenCalled()
    })

    it('falha de rede vira ApiError com status 0', async () => {
        fetchFalso.mockRejectedValue(new TypeError('Failed to fetch'))

        const erro = await capturarErro(requisitar('/produtos'))

        expect(erro.status).toBe(0)
        expect(erro.message).toBe('Não foi possível conectar ao servidor.')
    })

    it('erro 500 sem corpo usa uma mensagem padrão', async () => {
        fetchFalso.mockResolvedValue(new Response('', { status: 500 }))

        const erro = await capturarErro(requisitar('/produtos'))

        expect(erro.status).toBe(500)
        expect(erro.message).toBe('Erro no servidor. Tente novamente em instantes.')
    })
})