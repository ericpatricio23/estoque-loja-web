import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './http'
import { salvarToken } from './session'
import { registrarVenda } from './vendas'

function respostaJson(corpo: unknown, status = 200): Response {
    return new Response(JSON.stringify(corpo), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

describe('vendas', () => {
    const fetchFalso = vi.fn()

    function ultimaChamada(): [string, RequestInit] {
        return fetchFalso.mock.calls[0] as [string, RequestInit]
    }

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

    it('envia os itens para POST /vendas/completa e devolve a venda registrada', async () => {
        const venda = {
            id: 12,
            data: '2026-11-14T22:40:00',
            total: 45.5,
            itens: [
                {
                    id: 1,
                    produtoId: 1,
                    nomeProduto: 'Camiseta',
                    quantidade: 2,
                    precoUnitario: 10,
                    subtotal: 20,
                },
                {
                    id: 2,
                    produtoId: 2,
                    nomeProduto: 'Boné',
                    quantidade: 1,
                    precoUnitario: 25.5,
                    subtotal: 25.5,
                },
            ],
        }
        fetchFalso.mockResolvedValue(respostaJson(venda))

        const resultado = await registrarVenda([
            { produtoId: 1, quantidade: 2 },
            { produtoId: 2, quantidade: 1 },
        ])

        const [url, init] = ultimaChamada()
        expect(url).toBe('http://api.teste/vendas/completa')
        expect(init.method).toBe('POST')
        expect(JSON.parse(init.body as string)).toEqual({
            itens: [
                { produtoId: 1, quantidade: 2 },
                { produtoId: 2, quantidade: 1 },
            ],
        })
        expect(resultado).toEqual(venda)
    })

    it('funciona sem sessão, porque os funcionários não têm login', async () => {
        fetchFalso.mockResolvedValue(respostaJson({ id: 1, data: '', total: 0, itens: [] }))

        await registrarVenda([{ produtoId: 1, quantidade: 1 }])

        expect(ultimaChamada()[1].headers).not.toHaveProperty('Authorization')
    })

    it('envia o token quando existe uma sessão', async () => {
        salvarToken('abc123')
        fetchFalso.mockResolvedValue(respostaJson({ id: 1, data: '', total: 0, itens: [] }))

        await registrarVenda([{ produtoId: 1, quantidade: 1 }])

        expect(ultimaChamada()[1].headers).toMatchObject({
            Authorization: 'Bearer abc123',
        })
    })

    it('mostra a mensagem da API quando falta estoque', async () => {
        fetchFalso.mockResolvedValue(
            respostaJson({ status: 400, erro: 'Estoque insuficiente para Boné' }, 400),
        )

        const erro = await registrarVenda([{ produtoId: 2, quantidade: 99 }]).catch(
            (falha: unknown) => falha,
        )

        expect(erro).toBeInstanceOf(ApiError)
        expect((erro as ApiError).status).toBe(400)
        expect((erro as ApiError).message).toBe('Estoque insuficiente para Boné')
    })
})