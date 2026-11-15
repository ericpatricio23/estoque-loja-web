import { useEffect, useState } from 'react'
import { ApiError } from '../api/http'
import { listarProdutos } from '../api/produtos'
import type { Produto } from '../api/produtos'

type Estado =
    | { situacao: 'carregando' }
    | { situacao: 'erro'; mensagem: string }
    | { situacao: 'pronto'; produtos: Produto[] }

const formatoMoeda = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
})

function Produtos() {
    const [estado, setEstado] = useState<Estado>({ situacao: 'carregando' })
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

    function tentarNovamente() {
        setEstado({ situacao: 'carregando' })
        setTentativa((atual) => atual + 1)
    }

    return (
        <section className="produtos">
            <h2>Produtos</h2>

            {estado.situacao === 'carregando' && (
                <p role="status">Carregando produtos...</p>
            )}

            {estado.situacao === 'erro' && (
                <>
                    <p role="alert" className="erro">
                        {estado.mensagem}
                    </p>
                    <button type="button" onClick={tentarNovamente}>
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
                    </tr>
                    </thead>
                    <tbody>
                    {estado.produtos.map((produto) => (
                        <tr key={produto.id}>
                            <td>{produto.nome}</td>
                            <td className="numero">{formatoMoeda.format(produto.preco)}</td>
                            <td className="numero">{produto.estoque}</td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            )}
        </section>
    )
}

export default Produtos