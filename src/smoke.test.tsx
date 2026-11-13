import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

function Contador() {
    const [valor, setValor] = useState(0)

    return (
        <button onClick={() => setValor(valor + 1)}>cliques: {valor}</button>
    )
}

describe('ambiente de testes', () => {
    it('renderiza um componente', () => {
        render(<Contador />)

        expect(screen.getByRole('button', { name: 'cliques: 0' })).toBeInTheDocument()
    })

    it('reage a um clique do usuário', async () => {
        const usuario = userEvent.setup()
        render(<Contador />)

        await usuario.click(screen.getByRole('button'))

        expect(screen.getByRole('button', { name: 'cliques: 1' })).toBeInTheDocument()
    })

    it('limpa a tela entre um teste e outro', () => {
        render(<Contador />)

        expect(screen.getAllByRole('button')).toHaveLength(1)
    })
})