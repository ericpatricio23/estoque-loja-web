import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { entrar } from '../api/auth'
import { ApiError } from '../api/http'

interface LoginProps {
    aoEntrar: () => void
}

function Login({ aoEntrar }: LoginProps) {
    const idUsuario = useId()
    const idSenha = useId()

    const [usuario, setUsuario] = useState('')
    const [senha, setSenha] = useState('')
    const [erro, setErro] = useState<string | null>(null)
    const [enviando, setEnviando] = useState(false)

    async function enviar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()

        const nomeUsuario = usuario.trim()

        if (!nomeUsuario || !senha) {
            setErro('Informe usuário e senha.')
            return
        }

        setErro(null)
        setEnviando(true)

        try {
            await entrar(nomeUsuario, senha)
        } catch (falha) {
            setErro(
                falha instanceof ApiError
                    ? falha.message
                    : 'Não foi possível entrar. Tente novamente.',
            )
            setEnviando(false)
            return
        }

        aoEntrar()
    }

    return (
        <main className="login">
            <h1>Gerenciador de estoque</h1>

            <form onSubmit={enviar}>
                <div className="campo">
                    <label htmlFor={idUsuario}>Usuário</label>
                    <input
                        id={idUsuario}
                        type="text"
                        autoComplete="username"
                        value={usuario}
                        onChange={(evento) => setUsuario(evento.target.value)}
                    />
                </div>

                <div className="campo">
                    <label htmlFor={idSenha}>Senha</label>
                    <input
                        id={idSenha}
                        type="password"
                        autoComplete="current-password"
                        value={senha}
                        onChange={(evento) => setSenha(evento.target.value)}
                    />
                </div>

                {erro && (
                    <p role="alert" className="erro">
                        {erro}
                    </p>
                )}

                <button type="submit" disabled={enviando}>
                    {enviando ? 'Entrando...' : 'Entrar'}
                </button>
            </form>
        </main>
    )
}

export default Login