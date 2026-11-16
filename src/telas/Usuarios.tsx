import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../api/http'
import type { Perfil } from '../api/session'
import { criarUsuario } from '../api/usuarios'

const TAMANHO_MINIMO_DA_SENHA = 8

function Usuarios() {
    const idUsuario = useId()
    const idSenha = useId()
    const idConfirmacao = useId()
    const idPerfil = useId()

    const [username, setUsername] = useState('')
    const [senha, setSenha] = useState('')
    const [confirmacao, setConfirmacao] = useState('')
    const [perfil, setPerfil] = useState<Perfil>('FUNCIONARIO')
    const [erro, setErro] = useState<string | null>(null)
    const [sucesso, setSucesso] = useState<string | null>(null)
    const [criando, setCriando] = useState(false)

    async function enviar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()
        setSucesso(null)

        const nomeLimpo = username.trim()

        if (!nomeLimpo) {
            setErro('Informe o nome de usuário.')
            return
        }

        if (senha.length < TAMANHO_MINIMO_DA_SENHA) {
            setErro(`A senha deve ter pelo menos ${TAMANHO_MINIMO_DA_SENHA} caracteres.`)
            return
        }

        if (senha !== confirmacao) {
            setErro('As senhas não conferem.')
            return
        }

        setErro(null)
        setCriando(true)

        try {
            const criado = await criarUsuario({ username: nomeLimpo, senha, perfil })

            setSucesso(`Usuário ${criado.username} criado.`)
            setUsername('')
            setSenha('')
            setConfirmacao('')
            setPerfil('FUNCIONARIO')
        } catch (falha) {
            setErro(
                falha instanceof ApiError
                    ? falha.message
                    : 'Não foi possível criar o usuário.',
            )
            setSenha('')
            setConfirmacao('')
        } finally {
            setCriando(false)
        }
    }

    return (
        <section className="usuarios">
            <h2>Novo usuário</h2>

            <form onSubmit={enviar} noValidate className="formulario">
                <div className="campo">
                    <label htmlFor={idUsuario}>Nome de usuário</label>
                    <input
                        id={idUsuario}
                        type="text"
                        autoComplete="off"
                        value={username}
                        onChange={(evento) => setUsername(evento.target.value)}
                    />
                </div>

                <div className="campo">
                    <label htmlFor={idSenha}>Senha</label>
                    <input
                        id={idSenha}
                        type="password"
                        autoComplete="new-password"
                        value={senha}
                        onChange={(evento) => setSenha(evento.target.value)}
                    />
                </div>

                <div className="campo">
                    <label htmlFor={idConfirmacao}>Confirmar senha</label>
                    <input
                        id={idConfirmacao}
                        type="password"
                        autoComplete="new-password"
                        value={confirmacao}
                        onChange={(evento) => setConfirmacao(evento.target.value)}
                    />
                </div>

                <div className="campo">
                    <label htmlFor={idPerfil}>Perfil</label>
                    <select
                        id={idPerfil}
                        value={perfil}
                        onChange={(evento) => setPerfil(evento.target.value as Perfil)}
                    >
                        <option value="FUNCIONARIO">Funcionário</option>
                        <option value="ADMIN">Administrador</option>
                    </select>
                </div>

                {erro && (
                    <p role="alert" className="erro">
                        {erro}
                    </p>
                )}

                {sucesso && (
                    <p role="status" className="sucesso">
                        {sucesso}
                    </p>
                )}

                <button type="submit" disabled={criando}>
                    {criando ? 'Criando...' : 'Criar usuário'}
                </button>
            </form>
        </section>
    )
}

export default Usuarios