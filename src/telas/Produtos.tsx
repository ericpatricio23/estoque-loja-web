import { useEffect, useState } from 'react'
import { ApiError } from '../api/http'
import { atualizarProduto, criarProduto, listarProdutos } from '../api/produtos'
import type { DadosProduto, Produto } from '../api/produtos'
import FormularioProduto from './FormularioProduto'

type Estado =
    | { situacao: 'carregando' }
    | { situacao: 'erro'; mensagem: string }
    | { situacao: 'pronto'; produtos: Produto[] }

type Formulario = { aberto: false } | { aberto: true; produto?: Produto }

const formatoMoeda = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
})

function Produtos() {
    const [estado, setEstado] = useState<Estado>({ situacao: 'carregando' })
    const [formulario, setFormulario] = useState<Formulario>({ aberto: false })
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

    async function salvar(dados: DadosProduto) {
        if (formulario.aberto && formulario.produto) {
            await atualizarProduto(formulario.produto.id, dados)
        } else {
            await criarProduto(dados)
        }

        setFormulario({ aberto: false })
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
                    <button type="button" onClick={() => setFormulario({ aberto: true })}>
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
                                <button
                                    type="button"
                                    className="secundario"
                                    aria-label={`Editar ${produto.nome}`}
                                    onClick={() => setFormulario({ aberto: true, produto })}
                                >
                                    Editar
                                </button>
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