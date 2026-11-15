import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { salvarToken } from './session'
import {
    atualizarProduto,
    criarProduto,
    excluirProduto,
    listarProdutos,
} from './produtos'

function respostaJson(corpo: unknown, status = 200): Response {
    return new Response(JSON.stringify(corpo), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

describe('produtos', () => {
    const fetchFalso = vi.fn()

    function ultimaChamada(): [string, RequestInit] {
        return fetchFalso.mock.calls[0] as [string, RequestInit]
    }

    beforeEach(() => {
        sessionStorage.clear()
        fetchFalso.mockReset()
        vi.stubEnv('VITE_API_URL', 'http://api.teste')
        vi.stubGlobal('fetch', fetchFalso)
        salvarToken('abc123')
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it('lista os produtos com GET /produtos', async () => {
        const produtos = [{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }]
        fetchFalso.mockResolvedValue(respostaJson(produtos))

        const resultado = await listarProdutos()

        const [url, init] = ultimaChamada()
        expect(url).toBe('http://api.teste/produtos')
        expect(init.method).toBe('GET')
        expect(resultado).toEqual(produtos)
    })

    it('cria um produto com POST /produtos e devolve o produto salvo', async () => {
        const salvo = { id: 7, nome: 'Boné', preco: 39.9, estoque: 5 }
        fetchFalso.mockResolvedValue(respostaJson(salvo))

        const resultado = await criarProduto({ nome: 'Boné', preco: 39.9, estoque: 5 })

        const [url, init] = ultimaChamada()
        expect(url).toBe('http://api.teste/produtos')
        expect(init.method).toBe('POST')
        expect(JSON.parse(init.body as string)).toEqual({
            nome: 'Boné',
            preco: 39.9,
            estoque: 5,
        })
        expect(resultado).toEqual(salvo)
    })

    it('atualiza um produto com PUT /produtos/{id}', async () => {
        const salvo = { id: 7, nome: 'Boné', preco: 44.9, estoque: 3 }
        fetchFalso.mockResolvedValue(respostaJson(salvo))

        const resultado = await atualizarProduto(7, { nome: 'Boné', preco: 44.9, estoque: 3 })

        const [url, init] = ultimaChamada()
        expect(url).toBe('http://api.teste/produtos/7')
        expect(init.method).toBe('PUT')
        expect(JSON.parse(init.body as string)).toEqual({
            nome: 'Boné',
            preco: 44.9,
            estoque: 3,
        })
        expect(resultado).toEqual(salvo)
    })

    it('exclui um produto com DELETE /produtos/{id}, mesmo sem corpo na resposta', async () => {
        fetchFalso.mockResolvedValue(new Response(null, { status: 200 }))

        await expect(excluirProduto(7)).resolves.toBeUndefined()

        const [url, init] = ultimaChamada()
        expect(url).toBe('http://api.teste/produtos/7')
        expect(init.method).toBe('DELETE')
    })

    it('envia o token nas chamadas de produtos', async () => {
        fetchFalso.mockResolvedValue(respostaJson([]))

        await listarProdutos()

        expect(ultimaChamada()[1].headers).toMatchObject({
            Authorization: 'Bearer abc123',
        })
    })
})