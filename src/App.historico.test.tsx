import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { salvarPerfil, salvarToken } from './api/session'
import type { Perfil } from './api/session'

function respostaJson(corpo: unknown, status = 200): Response {
    return new Response(JSON.stringify(corpo), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

describe('App - aba Histórico', () => {
    const fetchFalso = vi.fn()

    function iniciarSessao(perfil: Perfil) {
        salvarToken('abc123')
        salvarPerfil(perfil)
    }

    beforeEach(() => {
        sessionStorage.clear()
        fetchFalso.mockReset()
        vi.stubEnv('VITE_API_URL', 'http://api.teste')
        vi.stubGlobal('fetch', fetchFalso)
        fetchFalso.mockImplementation((url: string) => {
            if (url.includes('/relatorios/vendas?mes=')) {
                return Promise.resolve(
                    respostaJson({ mes: { quantidade: 0, total: 0 }, dias: [], semanas: [] }),
                )
            }
            return Promise.resolve(respostaJson([]))
        })
    })

    afterEach(() => {
        vi.unstubAllEnvs()
        vi.unstubAllGlobals()
    })

    it('mostra a aba Histórico para o administrador e abre a tela', async () => {
        iniciarSessao('ADMIN')
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')

        await pessoa.click(screen.getByRole('button', { name: 'Histórico' }))

        expect(await screen.findByText('Nenhuma venda neste mês.')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Histórico' })).toHaveAttribute('aria-current', 'page')
        expect(screen.getByRole('button', { name: 'Vendas' })).not.toHaveAttribute('aria-current')
    })

    it('não mostra a aba Histórico para o funcionário', async () => {
        iniciarSessao('FUNCIONARIO')

        render(<App />)

        expect(screen.queryByRole('button', { name: 'Histórico' })).not.toBeInTheDocument()
        await screen.findByLabelText('Produto 1')
    })
})
