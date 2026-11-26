import { useEffect, useState } from 'react'
import { estaAutenticado, perfilDoUsuario, sair } from './api/auth'
import { registrarAoExpirarSessao } from './api/http'
import type { Perfil } from './api/session'
import Login from './telas/Login'
import NovaVenda from './telas/NovaVenda'
import Historico from './telas/Historico'
import Produtos from './telas/Produtos'
import Usuarios from './telas/Usuarios'

type Secao = 'vendas' | 'produtos' | 'historico' | 'usuarios'

const ROTULO_DO_PERFIL: Record<Perfil, string> = {
    ADMIN: 'Administrador',
    FUNCIONARIO: 'Funcionário',
}

function lerSessao(): Perfil | null {
    return estaAutenticado() ? perfilDoUsuario() : null
}

function App() {
    const [perfil, setPerfil] = useState<Perfil | null>(lerSessao)
    const [secao, setSecao] = useState<Secao>('vendas')

    useEffect(() => {
        registrarAoExpirarSessao(() => {
            setPerfil(null)
            setSecao('vendas')
        })

        return () => registrarAoExpirarSessao(null)
    }, [])

    function aoSair() {
        sair()
        setPerfil(null)
        setSecao('vendas')
    }

    if (!perfil) {
        return <Login aoEntrar={() => setPerfil(lerSessao())} />
    }

    const ehAdministrador = perfil === 'ADMIN'
    const secaoAtual: Secao = ehAdministrador ? secao : 'vendas'

    return (
        <div className="painel">
            <header>
                <h1>Painel</h1>

                <nav aria-label="Seções do painel">
                    <button
                        type="button"
                        className="aba"
                        aria-current={secaoAtual === 'vendas' ? 'page' : undefined}
                        onClick={() => setSecao('vendas')}
                    >
                        Vendas
                    </button>

                    {ehAdministrador && (
                        <>
                            <button
                                type="button"
                                className="aba"
                                aria-current={secaoAtual === 'produtos' ? 'page' : undefined}
                                onClick={() => setSecao('produtos')}
                            >
                                Produtos
                            </button>
                            <button
                                type="button"
                                className="aba"
                                aria-current={secaoAtual === 'historico' ? 'page' : undefined}
                                onClick={() => setSecao('historico')}
                            >
                                Histórico
                            </button>
                            <button
                                type="button"
                                className="aba"
                                aria-current={secaoAtual === 'usuarios' ? 'page' : undefined}
                                onClick={() => setSecao('usuarios')}
                            >
                                Usuários
                            </button>
                        </>
                    )}
                </nav>

                <span className="perfil">{ROTULO_DO_PERFIL[perfil]}</span>

                <button type="button" onClick={aoSair}>
                    Sair
                </button>
            </header>

            <main>
                {secaoAtual === 'vendas' && <NovaVenda />}
                {secaoAtual === 'produtos' && <Produtos />}
                {secaoAtual === 'historico' && <Historico />}
                {secaoAtual === 'usuarios' && <Usuarios />}
            </main>
        </div>
    )
}

export default App