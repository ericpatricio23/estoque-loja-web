import { beforeEach, describe, expect, it } from 'vitest'
import {
    lerNomeDeUsuario,
    lerPerfil,
    lerToken,
    limparToken,
    salvarNomeDeUsuario,
    salvarPerfil,
    salvarToken,
} from './session'

describe('session', () => {
    beforeEach(() => {
        sessionStorage.clear()
    })

    it('devolve null quando não há token salvo', () => {
        expect(lerToken()).toBeNull()
    })

    it('salva e lê o token', () => {
        salvarToken('abc123')

        expect(lerToken()).toBe('abc123')
    })

    it('remove o token ao limpar', () => {
        salvarToken('abc123')

        limparToken()

        expect(lerToken()).toBeNull()
    })

    it('devolve null quando não há perfil salvo', () => {
        expect(lerPerfil()).toBeNull()
    })

    it.each(['ADMIN', 'FUNCIONARIO'] as const)('salva e lê o perfil %s', (perfil) => {
        salvarPerfil(perfil)

        expect(lerPerfil()).toBe(perfil)
    })

    it('trata um perfil desconhecido guardado como ausente', () => {
        sessionStorage.setItem('estoque.perfil', 'DONO')

        expect(lerPerfil()).toBeNull()
    })

    it('devolve null quando não há nome de usuário salvo', () => {
        expect(lerNomeDeUsuario()).toBeNull()
    })

    it('salva e lê o nome de usuário', () => {
        salvarNomeDeUsuario('caixa-1')

        expect(lerNomeDeUsuario()).toBe('caixa-1')
    })

    it('remove também o perfil e o nome de usuário ao limpar a sessão', () => {
        salvarToken('abc123')
        salvarPerfil('ADMIN')
        salvarNomeDeUsuario('admin')

        limparToken()

        expect(lerToken()).toBeNull()
        expect(lerPerfil()).toBeNull()
        expect(lerNomeDeUsuario()).toBeNull()
    })
})