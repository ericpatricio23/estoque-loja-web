import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './http'
import { salvarToken } from './session'
import { criarUsuario, listarUsuarios, removerUsuario } from './usuarios'

function respostaJson(corpo: unknown, status = 200): Response {
    return new Response(JSON.stringify(corpo), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

describe('usuarios', () => {
    const fetchFalso = vi.fn()

    function ultimaChamada(): [string, RequestInit] {
        return fetchFalso.mock.calls[0] as [string, RequestInit]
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

    describe('criarUsuario', () => {
        it('envia os dados para POST /usuarios e devolve o usuário criado', async () => {
            const criado = { id: 5, username: 'caixa-1', perfil: 'FUNCIONARIO' }
            fetchFalso.mockResolvedValue(respostaJson(criado, 201))

            const resultado = await criarUsuario({
                username: 'caixa-1',
                senha: 'senha-de-teste-123',
                perfil: 'FUNCIONARIO',
            })

            const [url, init] = ultimaChamada()
            expect(url).toBe('http://api.teste/usuarios')
            expect(init.method).toBe('POST')
            expect(JSON.parse(init.body as string)).toEqual({
                username: 'caixa-1',
                senha: 'senha-de-teste-123',
                perfil: 'FUNCIONARIO',
            })
            expect(resultado).toEqual(criado)
        })

        it('envia o token do administrador', async () => {
            fetchFalso.mockResolvedValue(
                respostaJson({ id: 5, username: 'caixa-1', perfil: 'FUNCIONARIO' }, 201),
            )

            await criarUsuario({ username: 'caixa-1', senha: 'senha-de-teste-123', perfil: 'FUNCIONARIO' })

            expect(ultimaChamada()[1].headers).toMatchObject({ Authorization: 'Bearer abc123' })
        })

        it('mostra a mensagem da API quando o nome já existe', async () => {
            fetchFalso.mockResolvedValue(
                respostaJson({ status: 409, erro: 'Já existe um usuário com este nome' }, 409),
            )

            const erro = await capturarErro(
                criarUsuario({ username: 'caixa-1', senha: 'senha-de-teste-123', perfil: 'FUNCIONARIO' }),
            )

            expect(erro.status).toBe(409)
            expect(erro.message).toBe('Já existe um usuário com este nome')
        })

        it('mostra a mensagem da API quando a senha é curta', async () => {
            fetchFalso.mockResolvedValue(
                respostaJson({ status: 400, erro: 'A senha deve ter pelo menos 8 caracteres' }, 400),
            )

            const erro = await capturarErro(
                criarUsuario({ username: 'caixa-1', senha: 'curta1', perfil: 'FUNCIONARIO' }),
            )

            expect(erro.status).toBe(400)
            expect(erro.message).toBe('A senha deve ter pelo menos 8 caracteres')
        })

        it('avisa que falta permissão quando quem chama não é administrador', async () => {
            fetchFalso.mockResolvedValue(respostaJson({ status: 403, erro: 'Acesso negado' }, 403))

            const erro = await capturarErro(
                criarUsuario({ username: 'caixa-1', senha: 'senha-de-teste-123', perfil: 'FUNCIONARIO' }),
            )

            expect(erro.status).toBe(403)
            expect(erro.message).toBe('Você não tem permissão para esta ação.')
        })
    })

    describe('listarUsuarios', () => {
        it('lista os usuários com GET /usuarios', async () => {
            const usuarios = [
                { id: 1, username: 'admin', perfil: 'ADMIN' },
                { id: 2, username: 'caixa-1', perfil: 'FUNCIONARIO' },
            ]
            fetchFalso.mockResolvedValue(respostaJson(usuarios))

            const resultado = await listarUsuarios()

            const [url, init] = ultimaChamada()
            expect(url).toBe('http://api.teste/usuarios')
            expect(init.method).toBe('GET')
            expect(resultado).toEqual(usuarios)
        })

        it('envia o token do administrador', async () => {
            fetchFalso.mockResolvedValue(respostaJson([]))

            await listarUsuarios()

            expect(ultimaChamada()[1].headers).toMatchObject({ Authorization: 'Bearer abc123' })
        })
    })

    describe('removerUsuario', () => {
        it('remove com DELETE /usuarios/{id}, mesmo sem corpo na resposta', async () => {
            fetchFalso.mockResolvedValue(new Response(null, { status: 204 }))

            await expect(removerUsuario(7)).resolves.toBeUndefined()

            const [url, init] = ultimaChamada()
            expect(url).toBe('http://api.teste/usuarios/7')
            expect(init.method).toBe('DELETE')
            expect(init.headers).toMatchObject({ Authorization: 'Bearer abc123' })
        })

        it('mostra a mensagem da API quando o usuário não existe mais', async () => {
            fetchFalso.mockResolvedValue(
                respostaJson({ status: 404, erro: 'Usuário não encontrado' }, 404),
            )

            const erro = await capturarErro(removerUsuario(7))

            expect(erro.status).toBe(404)
            expect(erro.message).toBe('Usuário não encontrado')
        })

        it('mostra a mensagem da API quando o administrador tenta remover a si mesmo', async () => {
            fetchFalso.mockResolvedValue(
                respostaJson({ status: 409, erro: 'Você não pode remover o próprio usuário' }, 409),
            )

            const erro = await capturarErro(removerUsuario(1))

            expect(erro.status).toBe(409)
            expect(erro.message).toBe('Você não pode remover o próprio usuário')
        })

        it('avisa que falta permissão quando quem chama não é administrador', async () => {
            fetchFalso.mockResolvedValue(respostaJson({ status: 403, erro: 'Acesso negado' }, 403))

            const erro = await capturarErro(removerUsuario(7))

            expect(erro.status).toBe(403)
            expect(erro.message).toBe('Você não tem permissão para esta ação.')
        })
    })
})