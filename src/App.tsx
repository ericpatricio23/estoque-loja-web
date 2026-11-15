import { useEffect, useState } from 'react'
import { estaAutenticado, sair } from './api/auth'
import { registrarAoExpirarSessao } from './api/http'
import Login from './telas/Login'
import NovaVenda from './telas/NovaVenda'
import Produtos from './telas/Produtos'

type Secao = 'vendas' | 'produtos'

function App() {
    const [autenticado, setAutenticado] = useState(estaAutenticado)
    const [secao, setSecao] = useState<Secao>('vendas')

    useEffect(() => {
        registrarAoExpirarSessao(() => {
            setAutenticado(false)
            setSecao('vendas')
        })

        return () => registrarAoExpirarSessao(null)
    }, [])

    function aoSair() {
        sair()
        setAutenticado(false)
        setSecao('vendas')
    }

    if (!autenticado) {
        return <Login aoEntrar={() => setAutenticado(true)} />
    }

    return (
        <div className="painel">
            <header>
                <h1>Painel</h1>

                <nav aria-label="Seções do painel">
                    <button
                        type="button"
                        className="aba"
                        aria-current={secao === 'vendas' ? 'page' : undefined}
                        onClick={() => setSecao('vendas')}
                    >
                        Vendas
                    </button>
                    <button
                        type="button"
                        className="aba"
                        aria-current={secao === 'produtos' ? 'page' : undefined}
                        onClick={() => setSecao('produtos')}
                    >
                        Produtos
                    </button>
                </nav>

                <button type="button" onClick={aoSair}>
                    Sair
                </button>
            </header>

            <main>{secao === 'vendas' ? <NovaVenda /> : <Produtos />}</main>
        </div>
    )
}

export default App