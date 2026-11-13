import { beforeEach, describe, expect, it } from 'vitest'
import { lerToken, limparToken, salvarToken } from './session'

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
})