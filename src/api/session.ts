export type Perfil = 'ADMIN' | 'FUNCIONARIO'

const CHAVE_TOKEN = 'estoque.token'
const CHAVE_PERFIL = 'estoque.perfil'

function ehPerfil(valor: unknown): valor is Perfil {
    return valor === 'ADMIN' || valor === 'FUNCIONARIO'
}

export function salvarToken(token: string): void {
    sessionStorage.setItem(CHAVE_TOKEN, token)
}

export function lerToken(): string | null {
    return sessionStorage.getItem(CHAVE_TOKEN)
}

export function salvarPerfil(perfil: Perfil): void {
    sessionStorage.setItem(CHAVE_PERFIL, perfil)
}

export function lerPerfil(): Perfil | null {
    const guardado = sessionStorage.getItem(CHAVE_PERFIL)

    return ehPerfil(guardado) ? guardado : null
}

export function limparToken(): void {
    sessionStorage.removeItem(CHAVE_TOKEN)
    sessionStorage.removeItem(CHAVE_PERFIL)
}