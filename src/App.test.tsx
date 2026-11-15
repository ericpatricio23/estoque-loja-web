import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { requisitar } from './api/http'
import { lerToken, salvarToken } from './api/session'

function respostaJson(corpo: unknown, status = 200): Response {
    return new Response(JSON.stringify(corpo), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

describe('App', () => {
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

    it('mostra o login quando não há sessão', () => {
        render(<App />)

        expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument()
    })

    it('mostra o painel quando já existe uma sessão', () => {
        salvarToken('abc123')

        render(<App />)

        expect(screen.getByRole('heading', { name: 'Painel' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Entrar' })).not.toBeInTheDocument()
    })

    it('entra no painel depois de um login bem-sucedido', async () => {
        fetchFalso.mockResolvedValue(respostaJson({ token: 'token-novo' }))
        const pessoa = userEvent.setup()
        render(<App />)

        await pessoa.type(screen.getByLabelText('Usuário'), 'admin')
        await pessoa.type(screen.getByLabelText('Senha'), 'senha-de-teste')
        await pessoa.click(screen.getByRole('button', { name: 'Entrar' }))

        expect(await screen.findByRole('heading', { name: 'Painel' })).toBeInTheDocument()
        expect(lerToken()).toBe('token-novo')
    })

    it('volta ao login e apaga o token ao clicar em Sair', async () => {
        salvarToken('abc123')
        const pessoa = userEvent.setup()
        render(<App />)

        await pessoa.click(screen.getByRole('button', { name: 'Sair' }))

        expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(lerToken()).toBeNull()
    })

    it('volta ao login quando a sessão expira em qualquer requisição', async () => {
        salvarToken('abc123')
        fetchFalso.mockResolvedValue(respostaJson({ erro: 'Autenticação necessária' }, 401))
        render(<App />)
        expect(screen.getByRole('heading', { name: 'Painel' })).toBeInTheDocument()

        await act(async () => {
            await requisitar('/produtos', { metodo: 'POST', corpo: {} }).catch(() => undefined)
        })

        expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(lerToken()).toBeNull()
    })
})