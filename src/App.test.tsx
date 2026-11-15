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

interface RespostasDoServidor {
    login?: () => Response
    listaProdutos?: () => Response
    escritaProdutos?: () => Response
}

describe('App', () => {
    const fetchFalso = vi.fn()

    function configurarServidor(respostas: RespostasDoServidor = {}) {
        fetchFalso.mockImplementation((url: string, init?: RequestInit) => {
            const metodo = init?.method ?? 'GET'

            if (url.endsWith('/auth/login')) {
                return Promise.resolve(respostas.login?.() ?? respostaJson({ token: 'token-novo' }))
            }

            if (url.endsWith('/produtos') && metodo === 'GET') {
                return Promise.resolve(respostas.listaProdutos?.() ?? respostaJson([]))
            }

            if (url.endsWith('/produtos')) {
                return Promise.resolve(respostas.escritaProdutos?.() ?? respostaJson({}))
            }

            return Promise.resolve(respostaJson({}, 404))
        })
    }

    async function entrarPeloFormulario(pessoa: ReturnType<typeof userEvent.setup>) {
        await pessoa.type(screen.getByLabelText('Usuário'), 'admin')
        await pessoa.type(screen.getByLabelText('Senha'), 'senha-de-teste')
        await pessoa.click(screen.getByRole('button', { name: 'Entrar' }))
    }

    beforeEach(() => {
        sessionStorage.clear()
        fetchFalso.mockReset()
        vi.stubEnv('VITE_API_URL', 'http://api.teste')
        vi.stubGlobal('fetch', fetchFalso)
        configurarServidor()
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

    it('abre o painel na tela de vendas quando já existe uma sessão', async () => {
        salvarToken('abc123')

        render(<App />)

        expect(screen.getByRole('heading', { name: 'Painel' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Entrar' })).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Vendas' })).toHaveAttribute('aria-current', 'page')
        expect(await screen.findByLabelText('Produto 1')).toBeInTheDocument()
    })

    it('entra no painel, na tela de vendas, depois de um login bem-sucedido', async () => {
        const pessoa = userEvent.setup()
        render(<App />)

        await entrarPeloFormulario(pessoa)

        expect(await screen.findByRole('heading', { name: 'Painel' })).toBeInTheDocument()
        expect(lerToken()).toBe('token-novo')
        expect(await screen.findByLabelText('Produto 1')).toBeInTheDocument()
    })

    it('troca para a lista de produtos ao clicar em Produtos', async () => {
        salvarToken('abc123')
        configurarServidor({
            listaProdutos: () =>
                respostaJson([{ id: 1, nome: 'Camiseta', preco: 59.9, estoque: 10 }]),
        })
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')

        await pessoa.click(screen.getByRole('button', { name: 'Produtos' }))

        expect(await screen.findByRole('row', { name: /Camiseta/ })).toBeInTheDocument()
        expect(screen.queryByLabelText('Produto 1')).not.toBeInTheDocument()
    })

    it('marca a seção ativa na navegação', async () => {
        salvarToken('abc123')
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')

        expect(screen.getByRole('button', { name: 'Vendas' })).toHaveAttribute('aria-current', 'page')
        expect(screen.getByRole('button', { name: 'Produtos' })).not.toHaveAttribute('aria-current')

        await pessoa.click(screen.getByRole('button', { name: 'Produtos' }))

        expect(screen.getByRole('button', { name: 'Produtos' })).toHaveAttribute('aria-current', 'page')
        expect(screen.getByRole('button', { name: 'Vendas' })).not.toHaveAttribute('aria-current')
        expect(await screen.findByText('Nenhum produto cadastrado.')).toBeInTheDocument()
    })

    it('volta ao login e apaga o token ao clicar em Sair', async () => {
        salvarToken('abc123')
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')

        await pessoa.click(screen.getByRole('button', { name: 'Sair' }))

        expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(lerToken()).toBeNull()
    })

    it('volta para a tela de vendas depois de sair e entrar de novo', async () => {
        salvarToken('abc123')
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')
        await pessoa.click(screen.getByRole('button', { name: 'Produtos' }))
        await screen.findByText('Nenhum produto cadastrado.')

        await pessoa.click(screen.getByRole('button', { name: 'Sair' }))
        await entrarPeloFormulario(pessoa)

        expect(await screen.findByLabelText('Produto 1')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Vendas' })).toHaveAttribute('aria-current', 'page')
    })

    it('volta ao login quando a sessão expira em qualquer requisição', async () => {
        salvarToken('abc123')
        configurarServidor({
            escritaProdutos: () => respostaJson({ erro: 'Autenticação necessária' }, 401),
        })
        render(<App />)
        await screen.findByLabelText('Produto 1')

        await act(async () => {
            await requisitar('/produtos', { metodo: 'POST', corpo: {} }).catch(() => undefined)
        })

        expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(lerToken()).toBeNull()
    })

    it('volta ao login quando a sessão já expirou ao carregar a tela', async () => {
        salvarToken('token-vencido')
        configurarServidor({
            listaProdutos: () => respostaJson({ erro: 'Autenticação necessária' }, 401),
        })

        render(<App />)

        expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(lerToken()).toBeNull()
    })
})