import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { requisitar } from './http'

describe('endereço da API', () => {
    const fetchFalso = vi.fn()

    function urlChamada(): string {
        return fetchFalso.mock.calls[0][0] as string
    }

    beforeEach(() => {
        fetchFalso.mockReset()
        fetchFalso.mockResolvedValue(
            new Response('{}', {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
            }),
        )
        vi.stubGlobal('fetch', fetchFalso)
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it('usa /api, no mesmo endereço da página, quando VITE_API_URL não está definida', async () => {
        vi.stubEnv('VITE_API_URL', '')

        await requisitar('/produtos')

        expect(urlChamada()).toBe('/api/produtos')
    })

    it('usa o endereço de VITE_API_URL quando ela está definida', async () => {
        vi.stubEnv('VITE_API_URL', 'http://api.teste')

        await requisitar('/produtos')

        expect(urlChamada()).toBe('http://api.teste/produtos')
    })

    it('ignora a barra final do endereço configurado', async () => {
        vi.stubEnv('VITE_API_URL', '/api/')

        await requisitar('/produtos')

        expect(urlChamada()).toBe('/api/produtos')
    })
})