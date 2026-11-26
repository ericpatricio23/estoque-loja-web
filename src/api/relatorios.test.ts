import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cancelarVenda, relatorioDoMes, vendasDoDia } from './relatorios'

describe('relatorios', () => {
    const fetchFalso = vi.fn()

    function resposta(corpo: unknown) {
        return new Response(JSON.stringify(corpo), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        })
    }

    beforeEach(() => {
        fetchFalso.mockReset()
        vi.stubEnv('VITE_API_URL', 'http://api.teste')
        vi.stubGlobal('fetch', fetchFalso)
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it('busca o relatório do mês', async () => {
        const corpo = { mes: { quantidade: 1, total: 10 }, dias: [], semanas: [] }
        fetchFalso.mockResolvedValue(resposta(corpo))

        const resultado = await relatorioDoMes('2026-11')

        expect(fetchFalso.mock.calls[0][0]).toBe('http://api.teste/relatorios/vendas?mes=2026-11')
        expect(resultado).toEqual(corpo)
    })

    it('busca as vendas de um dia', async () => {
        fetchFalso.mockResolvedValue(resposta([]))

        await vendasDoDia('2026-11-02')

        expect(fetchFalso.mock.calls[0][0]).toBe('http://api.teste/relatorios/vendas/dia?data=2026-11-02')
    })

    it('cancela uma venda com DELETE', async () => {
        fetchFalso.mockResolvedValue(new Response(null, { status: 200 }))

        await cancelarVenda(7)

        expect(fetchFalso.mock.calls[0][0]).toBe('http://api.teste/vendas/7')
        expect(fetchFalso.mock.calls[0][1].method).toBe('DELETE')
    })
})
