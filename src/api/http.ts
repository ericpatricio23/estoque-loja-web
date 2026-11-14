import { lerToken, limparToken } from './session'

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface OpcoesRequisicao {
    metodo?: Metodo
    corpo?: unknown
    publica?: boolean
}

export class ApiError extends Error {
    readonly status: number

    constructor(status: number, mensagem: string) {
        super(mensagem)
        this.name = 'ApiError'
        this.status = status
    }
}

let aoExpirarSessao: (() => void) | null = null

export function registrarAoExpirarSessao(funcao: (() => void) | null): void {
    aoExpirarSessao = funcao
}

function enderecoBase(): string {
    const configurado = import.meta.env.VITE_API_URL as string | undefined

    return (configurado || 'http://localhost:8080').replace(/\/+$/, '')
}

async function lerCorpo(resposta: Response): Promise<unknown> {
    const texto = await resposta.text()

    if (!texto) {
        return undefined
    }

    try {
        return JSON.parse(texto)
    } catch {
        return undefined
    }
}

function mensagemDoCorpo(corpo: unknown): string | undefined {
    if (typeof corpo === 'object' && corpo !== null && 'erro' in corpo) {
        const erro = corpo.erro

        if (typeof erro === 'string' && erro.trim()) {
            return erro
        }
    }

    return undefined
}

function mensagemPadrao(status: number): string {
    return status >= 500
        ? 'Erro no servidor. Tente novamente em instantes.'
        : 'Não foi possível concluir a requisição.'
}

export async function requisitar<T = unknown>(
    caminho: string,
    opcoes: OpcoesRequisicao = {},
): Promise<T> {
    const { metodo = 'GET', corpo, publica = false } = opcoes

    const cabecalhos: Record<string, string> = { Accept: 'application/json' }

    if (corpo !== undefined) {
        cabecalhos['Content-Type'] = 'application/json'
    }

    const token = publica ? null : lerToken()

    if (token) {
        cabecalhos.Authorization = `Bearer ${token}`
    }

    let resposta: Response

    try {
        resposta = await fetch(`${enderecoBase()}${caminho}`, {
            method: metodo,
            headers: cabecalhos,
            body: corpo === undefined ? undefined : JSON.stringify(corpo),
        })
    } catch {
        throw new ApiError(0, 'Não foi possível conectar ao servidor.')
    }

    const conteudo = await lerCorpo(resposta)

    if (resposta.ok) {
        return conteudo as T
    }

    if (resposta.status === 401 && !publica) {
        limparToken()
        aoExpirarSessao?.()
        throw new ApiError(401, 'Sua sessão expirou. Entre novamente.')
    }

    if (resposta.status === 403) {
        throw new ApiError(403, 'Você não tem permissão para esta ação.')
    }

    throw new ApiError(
        resposta.status,
        mensagemDoCorpo(conteudo) ?? mensagemPadrao(resposta.status),
    )
}