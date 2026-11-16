import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { requisitar } from './api/http'
import { lerPerfil, lerToken, salvarPerfil, salvarToken } from './api/session'
import type { Perfil } from './api/session'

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
                return Promise.resolve(
                    respostas.login?.() ?? respostaJson({ token: 'token-novo', perfil: 'ADMIN' }),
                )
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

    function iniciarSessao(perfil: Perfil) {
        salvarToken('abc123')
        salvarPerfil(perfil)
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

    it('mostra o login quando há um token guardado sem perfil válido', () => {
        salvarToken('abc123')

        render(<App />)

        expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument()
    })

    it('abre o painel na tela de vendas quando já existe uma sessão', async () => {
        iniciarSessao('ADMIN')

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
        expect(lerPerfil()).toBe('ADMIN')
        expect(await screen.findByLabelText('Produto 1')).toBeInTheDocument()
    })

    it('mostra as abas de vendas e de produtos para o administrador', async () => {
        iniciarSessao('ADMIN')

        render(<App />)

        expect(screen.getByRole('button', { name: 'Vendas' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Produtos' })).toBeInTheDocument()
        expect(screen.getByText('Administrador')).toBeInTheDocument()
        await screen.findByLabelText('Produto 1')
    })

    it('mostra só a aba de vendas para o funcionário', async () => {
        iniciarSessao('FUNCIONARIO')

        render(<App />)

        expect(screen.getByRole('button', { name: 'Vendas' })).toHaveAttribute('aria-current', 'page')
        expect(screen.queryByRole('button', { name: 'Produtos' })).not.toBeInTheDocument()
        expect(screen.getByText('Funcionário')).toBeInTheDocument()
        expect(await screen.findByLabelText('Produto 1')).toBeInTheDocument()
    })

    it('mostra a aba de usuários para o administrador', async () => {
        iniciarSessao('ADMIN')

        render(<App />)

        expect(screen.getByRole('button', { name: 'Usuários' })).toBeInTheDocument()
        await screen.findByLabelText('Produto 1')
    })

    it('abre o formulário de novo usuário ao clicar em Usuários', async () => {
        iniciarSessao('ADMIN')
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')

        await pessoa.click(screen.getByRole('button', { name: 'Usuários' }))

        expect(screen.getByRole('heading', { name: 'Novo usuário' })).toBeInTheDocument()
        expect(screen.getByLabelText('Nome de usuário')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Usuários' })).toHaveAttribute('aria-current', 'page')
        expect(screen.getByRole('button', { name: 'Vendas' })).not.toHaveAttribute('aria-current')
        expect(screen.queryByLabelText('Produto 1')).not.toBeInTheDocument()
    })

    it('não mostra a aba de usuários para o funcionário', async () => {
        iniciarSessao('FUNCIONARIO')

        render(<App />)

        expect(screen.queryByRole('button', { name: 'Usuários' })).not.toBeInTheDocument()
        await screen.findByLabelText('Produto 1')
    })

    it('troca para a lista de produtos ao clicar em Produtos', async () => {
        iniciarSessao('ADMIN')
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
        iniciarSessao('ADMIN')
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

    it('volta ao login e apaga o token e o perfil ao clicar em Sair', async () => {
        iniciarSessao('ADMIN')
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')

        await pessoa.click(screen.getByRole('button', { name: 'Sair' }))

        expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(lerToken()).toBeNull()
        expect(lerPerfil()).toBeNull()
    })

    it('volta para a tela de vendas depois de sair e entrar de novo', async () => {
        iniciarSessao('ADMIN')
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

    it('não deixa o funcionário herdar o menu do administrador que saiu antes', async () => {
        iniciarSessao('ADMIN')
        configurarServidor({
            login: () => respostaJson({ token: 'token-do-caixa', perfil: 'FUNCIONARIO' }),
        })
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')

        await pessoa.click(screen.getByRole('button', { name: 'Sair' }))
        await entrarPeloFormulario(pessoa)

        expect(await screen.findByLabelText('Produto 1')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Produtos' })).not.toBeInTheDocument()
        expect(screen.getByText('Funcionário')).toBeInTheDocument()
    })

    it('não deixa o funcionário herdar a tela de usuários do administrador que saiu antes', async () => {
        iniciarSessao('ADMIN')
        configurarServidor({
            login: () => respostaJson({ token: 'token-do-caixa', perfil: 'FUNCIONARIO' }),
        })
        const pessoa = userEvent.setup()
        render(<App />)
        await screen.findByLabelText('Produto 1')
        await pessoa.click(screen.getByRole('button', { name: 'Usuários' }))

        await pessoa.click(screen.getByRole('button', { name: 'Sair' }))
        await entrarPeloFormulario(pessoa)

        expect(await screen.findByLabelText('Produto 1')).toBeInTheDocument()
        expect(screen.queryByRole('heading', { name: 'Novo usuário' })).not.toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Usuários' })).not.toBeInTheDocument()
    })

    it('volta ao login quando a sessão expira em qualquer requisição', async () => {
        iniciarSessao('ADMIN')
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
        expect(lerPerfil()).toBeNull()
    })

    it('volta ao login quando a sessão já expirou ao carregar a tela', async () => {
        iniciarSessao('ADMIN')
        configurarServidor({
            listaProdutos: () => respostaJson({ erro: 'Autenticação necessária' }, 401),
        })

        render(<App />)

        expect(await screen.findByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        expect(lerToken()).toBeNull()
    })
})