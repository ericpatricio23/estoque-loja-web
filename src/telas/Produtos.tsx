import { useEffect, useId, useState } from 'react'
import { ApiError } from '../api/http'
import {
    atualizarProduto,
    criarProduto,
    excluirProduto,
    listarProdutos,
} from '../api/produtos'
import type { DadosProduto, Produto } from '../api/produtos'
import FormularioProduto from './FormularioProduto'

type Estado =
    | { situacao: 'carregando' }
    | { situacao: 'erro'; mensagem: string }
    | { situacao: 'pronto'; produtos: Produto[] }

type Formulario = { aberto: false } | { aberto: true; produto?: Produto }

interface Exclusao {
    produto: Produto
    excluindo: boolean
    erro: string | null
}

const formatoMoeda = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
})

function Produtos() {
    const idConfirmacao = useId()

    const [estado, setEstado] = useState<Estado>({ situacao: 'carregando' })
    const [formulario, setFormulario] = useState<Formulario>({ aberto: false })
    const [exclusao, setExclusao] = useState<Exclusao | null>(null)
    const [tentativa, setTentativa] = useState(0)

    useEffect(() => {
        let cancelado = false

        listarProdutos()
            .then((produtos) => {
                if (!cancelado) {
                    setEstado({ situacao: 'pronto', produtos })
                }
            })
            .catch((falha: unknown) => {
                if (!cancelado) {
                    setEstado({
                        situacao: 'erro',
                        mensagem:
                            falha instanceof ApiError
                                ? falha.message
                                : 'Não foi possível carregar os produtos.',
                    })
                }
            })

        return () => {
            cancelado = true
        }
    }, [tentativa])

    function recarregar() {
        setEstado({ situacao: 'carregando' })
        setTentativa((atual) => atual + 1)
    }

    function abrirFormulario(produto?: Produto) {
        setExclusao(null)
        setFormulario({ aberto: true, produto })
    }

    async function salvar(dados: DadosProduto) {
        if (formulario.aberto && formulario.produto) {
            await atualizarProduto(formulario.produto.id, dados)
        } else {
            await criarProduto(dados)
        }

        setFormulario({ aberto: false })
        recarregar()
    }

    async function confirmarExclusao() {
        if (!exclusao) {
            return
        }

        const { produto } = exclusao

        setExclusao({ produto, excluindo: true, erro: null })

        try {
            await excluirProduto(produto.id)
        } catch (falha) {
            setExclusao({
                produto,
                excluindo: false,
                erro:
                    falha instanceof ApiError
                        ? falha.message
                        : 'Não foi possível excluir o produto.',
            })
            return
        }

        setExclusao(null)
        recarregar()
    }

    if (formulario.aberto) {
        return (
            <section className="produtos">
                <h2>{formulario.produto ? 'Editar produto' : 'Novo produto'}</h2>

                <FormularioProduto
                    key={formulario.produto?.id ?? 'novo'}
                    produto={formulario.produto}
                    aoSalvar={salvar}
                    aoCancelar={() => {
                        setFormulario({ aberto: false })
                        recarregar()
                    }}
                />
            </section>
        )
    }

    return (
        <section className="produtos">
            <div className="cabecalho-secao">
                <h2>Produtos</h2>

                {estado.situacao === 'pronto' && (
                    <button type="button" onClick={() => abrirFormulario()}>
                        Novo produto
                    </button>
                )}
            </div>

            {estado.situacao === 'carregando' && (
                <p role="status">Carregando produtos...</p>
            )}

            {estado.situacao === 'erro' && (
                <>
                    <p role="alert" className="erro">
                        {estado.mensagem}
                    </p>
                    <button type="button" onClick={recarregar}>
                        Tentar novamente
                    </button>
                </>
            )}

            {estado.situacao === 'pronto' && exclusao && (
                <div
                    role="alertdialog"
                    aria-labelledby={idConfirmacao}
                    className="confirmacao"
                >
                    <p id={idConfirmacao}>
                        Excluir {exclusao.produto.nome}? Esta ação não pode ser desfeita.
                    </p>

                    {exclusao.erro && (
                        <p role="alert" className="erro">
                            {exclusao.erro}
                        </p>
                    )}

                    <div className="acoes">
                        <button
                            type="button"
                            className="perigo"
                            disabled={exclusao.excluindo}
                            onClick={confirmarExclusao}
                        >
                            {exclusao.excluindo ? 'Excluindo...' : 'Confirmar exclusão'}
                        </button>
                        <button
                            type="button"
                            className="secundario"
                            disabled={exclusao.excluindo}
                            onClick={() => setExclusao(null)}
                        >
                            Manter produto
                        </button>
                    </div>
                </div>
            )}

            {estado.situacao === 'pronto' && estado.produtos.length === 0 && (
                <p>Nenhum produto cadastrado.</p>
            )}

            {estado.situacao === 'pronto' && estado.produtos.length > 0 && (
                <table>
                    <thead>
                    <tr>
                        <th scope="col">Nome</th>
                        <th scope="col" className="numero">
                            Preço
                        </th>
                        <th scope="col" className="numero">
                            Estoque
                        </th>
                        <th scope="col" className="numero">
                            Ações
                        </th>
                    </tr>
                    </thead>
                    <tbody>
                    {estado.produtos.map((produto) => (
                        <tr key={produto.id}>
                            <td>{produto.nome}</td>
                            <td className="numero">{formatoMoeda.format(produto.preco)}</td>
                            <td className="numero">{produto.estoque}</td>
                            <td className="numero">
                                <div className="acoes-linha">
                                    <button
                                        type="button"
                                        className="secundario"
                                        aria-label={`Editar ${produto.nome}`}
                                        onClick={() => abrirFormulario(produto)}
                                    >
                                        Editar
                                    </button>
                                    <button
                                        type="button"
                                        className="secundario perigo"
                                        aria-label={`Excluir ${produto.nome}`}
                                        onClick={() =>
                                            setExclusao({ produto, excluindo: false, erro: null })
                                        }
                                    >
                                        Excluir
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

export default Produtos