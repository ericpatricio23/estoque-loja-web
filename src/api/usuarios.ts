import { requisitar } from './http'
import type { Perfil } from './session'

export interface DadosUsuario {
    username: string
    senha: string
    perfil: Perfil
}

export interface Usuario {
    id: number
    username: string
    perfil: Perfil
}

export function criarUsuario(dados: DadosUsuario): Promise<Usuario> {
    return requisitar<Usuario>('/usuarios', {
        metodo: 'POST',
        corpo: dados,
    })
}

export function listarUsuarios(): Promise<Usuario[]> {
    return requisitar<Usuario[]>('/usuarios')
}

export async function removerUsuario(id: number): Promise<void> {
    await requisitar(`/usuarios/${id}`, { metodo: 'DELETE' })
}