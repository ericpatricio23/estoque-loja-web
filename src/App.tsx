import { useEffect, useState } from 'react'
import { estaAutenticado, sair } from './api/auth'
import { registrarAoExpirarSessao } from './api/http'
import Login from './telas/Login'
import Produtos from './telas/Produtos'

function App() {
    const [autenticado, setAutenticado] = useState(estaAutenticado)

    useEffect(() => {
        registrarAoExpirarSessao(() => setAutenticado(false))

        return () => registrarAoExpirarSessao(null)
    }, [])

    function aoSair() {
        sair()
        setAutenticado(false)
    }

    if (!autenticado) {
        return <Login aoEntrar={() => setAutenticado(true)} />
    }

    return (
        <div className="painel">
            <header>
                <h1>Painel</h1>
                <button type="button" onClick={aoSair}>
                    Sair
                </button>
            </header>

            <main>
                <Produtos />
            </main>
        </div>
    )
}

export default App