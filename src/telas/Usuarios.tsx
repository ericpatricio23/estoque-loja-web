import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { usuarioLogado } from '../api/auth'
import { ApiError } from '../api/http'
import type { Perfil } from '../api/session'
import { criarUsuario, listarUsuarios, removerUsuario } from '../api/usuarios'
import type { Usuario } from '../api/usuarios'

const TAMANHO_MINIMO_DA_SENHA = 8

const ROTULO_DO_PERFIL: Record<Perfil, string> = {
    ADMIN: 'Administrador',
    FUNCIONARIO: 'Funcionário',
}

type Lista =
    | { situacao: 'carregando' }
    | { situacao: 'erro'; mensagem: string }
    | { situacao: 'pronto'; usuarios: Usuario[] }

interface Remocao {
    usuario: Usuario
    removendo: boolean
    erro: string | null
}

function Usuarios() {
    const idUsuario = useId()
    const idSenha = useId()
    const idConfirmacao = useId()
    const idPerfil = useId()
    const idDialogo = useId()

    const [username, setUsername] = useState('')
    const [senha, setSenha] = useState('')
    const [confirmacao, setConfirmacao] = useState('')
    const [perfil, setPerfil] = useState<Perfil>('FUNCIONARIO')
    const [erro, setErro] = useState<string | null>(null)
    const [sucessoCriacao, setSucessoCriacao] = useState<string | null>(null)
    const [criando, setCriando] = useState(false)

    const [lista, setLista] = useState<Lista>({ situacao: 'carregando' })
    const [tentativa, setTentativa] = useState(0)
    const [remocao, setRemocao] = useState<Remocao | null>(null)
    const [sucessoRemocao, setSucessoRemocao] = useState<string | null>(null)

    useEffect(() => {
        let cancelado = false

        listarUsuarios()
            .then((usuarios) => {
                if (!cancelado) {
                    setLista({ situacao: 'pronto', usuarios })
                }
            })
            .catch((falha: unknown) => {
                if (!cancelado) {
                    setLista({
                        situacao: 'erro',
                        mensagem:
                            falha instanceof ApiError
                                ? falha.message
                                : 'Não foi possível carregar os usuários.',
                    })
                }
            })

        return () => {
            cancelado = true
        }
    }, [tentativa])

    function recarregarEmSilencio() {
        setTentativa((atual) => atual + 1)
    }

    function tentarNovamente() {
        setLista({ situacao: 'carregando' })
        setTentativa((atual) => atual + 1)
    }

    async function enviar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()
        setSucessoCriacao(null)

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

            setSucessoCriacao(`Usuário ${criado.username} criado.`)
            setSucessoRemocao(null)
            setUsername('')
            setSenha('')
            setConfirmacao('')
            setPerfil('FUNCIONARIO')
            recarregarEmSilencio()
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

    async function confirmarRemocao() {
        if (!remocao) {
            return
        }

        const { usuario } = remocao

        setRemocao({ usuario, removendo: true, erro: null })

        try {
            await removerUsuario(usuario.id)
        } catch (falha) {
            setRemocao({
                usuario,
                removendo: false,
                erro:
                    falha instanceof ApiError
                        ? falha.message
                        : 'Não foi possível remover o usuário.',
            })
            return
        }

        setRemocao(null)
        setSucessoCriacao(null)
        setSucessoRemocao(`Usuário ${usuario.username} removido.`)
        recarregarEmSilencio()
    }

    const nomeDeQuemEstaLogado = usuarioLogado()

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

                {sucessoCriacao && (
                    <p role="status" className="sucesso">
                        {sucessoCriacao}
                    </p>
                )}

                <button type="submit" disabled={criando}>
                    {criando ? 'Criando...' : 'Criar usuário'}
                </button>
            </form>

            <h2 className="subtitulo">Usuários cadastrados</h2>

            {lista.situacao === 'carregando' && <p role="status">Carregando usuários...</p>}

            {lista.situacao === 'erro' && (
                <>
                    <p role="alert" className="erro">
                        {lista.mensagem}
                    </p>
                    <button type="button" onClick={tentarNovamente}>
                        Tentar novamente
                    </button>
                </>
            )}

            {sucessoRemocao && (
                <p role="status" className="sucesso">
                    {sucessoRemocao}
                </p>
            )}

            {lista.situacao === 'pronto' && remocao && (
                <div role="alertdialog" aria-labelledby={idDialogo} className="confirmacao">
                    <p id={idDialogo}>
                        Remover {remocao.usuario.username}? Esta pessoa perde o acesso na hora.
                    </p>

                    {remocao.erro && (
                        <p role="alert" className="erro">
                            {remocao.erro}
                        </p>
                    )}

                    <div className="acoes">
                        <button
                            type="button"
                            className="perigo"
                            disabled={remocao.removendo}
                            onClick={confirmarRemocao}
                        >
                            {remocao.removendo ? 'Removendo...' : 'Confirmar remoção'}
                        </button>
                        <button
                            type="button"
                            className="secundario"
                            disabled={remocao.removendo}
                            onClick={() => setRemocao(null)}
                        >
                            Manter usuário
                        </button>
                    </div>
                </div>
            )}

            {lista.situacao === 'pronto' && lista.usuarios.length === 0 && (
                <p>Nenhum usuário cadastrado.</p>
            )}

            {lista.situacao === 'pronto' && lista.usuarios.length > 0 && (
                <table>
                    <thead>
                    <tr>
                        <th scope="col">Usuário</th>
                        <th scope="col">Perfil</th>
                        <th scope="col" className="numero">
                            Ações
                        </th>
                    </tr>
                    </thead>
                    <tbody>
                    {lista.usuarios.map((usuario) => (
                        <tr key={usuario.id}>
                            <td>{usuario.username}</td>
                            <td>{ROTULO_DO_PERFIL[usuario.perfil]}</td>
                            <td className="numero">
                                <div className="acoes-linha">
                                    <button
                                        type="button"
                                        className="secundario perigo"
                                        aria-label={`Remover ${usuario.username}`}
                                        disabled={usuario.username === nomeDeQuemEstaLogado}
                                        onClick={() => {
                                            setSucessoRemocao(null)
                                            setRemocao({ usuario, removendo: false, erro: null })
                                        }}
                                    >
                                        Remover
                                    </button>
                                </div>
                            </td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            )}
        </section>
    )
}

export default Usuarios