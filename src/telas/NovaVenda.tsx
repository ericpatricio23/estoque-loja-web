import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../api/http'
import { listarProdutos } from '../api/produtos'
import type { Produto } from '../api/produtos'
import { registrarVenda } from '../api/vendas'
import type { ItemDaVenda, Venda } from '../api/vendas'

type Estado =
    | { situacao: 'carregando' }
    | { situacao: 'erro'; mensagem: string }
    | { situacao: 'pronto'; produtos: Produto[] }

interface ItemEmEdicao {
    chave: number
    produtoId: string
    quantidade: string
}

const formatoMoeda = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
})

function lerQuantidade(texto: string): number | null {
    const limpo = texto.trim()

    if (!/^\d+$/.test(limpo)) {
        return null
    }

    const valor = Number(limpo)

    return valor >= 1 ? valor : null
}

function NovaVenda() {
    const idBase = useId()
    const ultimaChave = useRef(1)

    const [estado, setEstado] = useState<Estado>({ situacao: 'carregando' })
    const [tentativa, setTentativa] = useState(0)
    const [itens, setItens] = useState<ItemEmEdicao[]>([
        { chave: 1, produtoId: '', quantidade: '1' },
    ])
    const [erro, setErro] = useState<string | null>(null)
    const [resultado, setResultado] = useState<string | null>(null)
    const [registrando, setRegistrando] = useState(false)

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

    function novoItem(): ItemEmEdicao {
        ultimaChave.current += 1

        return { chave: ultimaChave.current, produtoId: '', quantidade: '1' }
    }

    function alterarItem(
        chave: number,
        campos: Partial<Pick<ItemEmEdicao, 'produtoId' | 'quantidade'>>,
    ) {
        setItens((atuais) =>
            atuais.map((item) => (item.chave === chave ? { ...item, ...campos } : item)),
        )
        setResultado(null)
    }

    function adicionarItem() {
        setItens((atuais) => [...atuais, novoItem()])
        setResultado(null)
    }

    function removerItem(chave: number) {
        setItens((atuais) => atuais.filter((item) => item.chave !== chave))
        setResultado(null)
    }

    async function registrar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()

        if (itens.some((item) => item.produtoId === '')) {
            setErro('Escolha o produto em todos os itens.')
            return
        }

        const itensDaVenda: ItemDaVenda[] = []

        for (const item of itens) {
            const quantidade = lerQuantidade(item.quantidade)

            if (quantidade === null) {
                setErro('Informe uma quantidade inteira de 1 ou mais em todos os itens.')
                return
            }

            itensDaVenda.push({ produtoId: Number(item.produtoId), quantidade })
        }

        const idsEscolhidos = itensDaVenda.map((item) => item.produtoId)

        if (new Set(idsEscolhidos).size !== idsEscolhidos.length) {
            setErro('O mesmo produto aparece mais de uma vez.')
            return
        }

        setErro(null)
        setResultado(null)
        setRegistrando(true)

        let venda: Venda

        try {
            venda = await registrarVenda(itensDaVenda)
        } catch (falha) {
            setErro(
                falha instanceof ApiError
                    ? falha.message
                    : 'Não foi possível registrar a venda.',
            )
            setRegistrando(false)
            return
        }

        const atualizados = await listarProdutos().catch(() => null)

        if (atualizados) {
            setEstado({ situacao: 'pronto', produtos: atualizados })
        }

        setItens([novoItem()])
        setResultado(`Venda registrada: total ${formatoMoeda.format(venda.total)}.`)
        setRegistrando(false)
    }

    if (estado.situacao === 'carregando') {
        return (
            <section className="venda">
                <h2>Nova venda</h2>
                <p role="status">Carregando produtos...</p>
            </section>
        )
    }

    if (estado.situacao === 'erro') {
        return (
            <section className="venda">
                <h2>Nova venda</h2>
                <p role="alert" className="erro">
                    {estado.mensagem}
                </p>
                <button type="button" onClick={tentarNovamente}>
                    Tentar novamente
                </button>
            </section>
        )
    }

    const { produtos } = estado

    const subtotais = itens.map((item) => {
        const produto = produtos.find((candidato) => String(candidato.id) === item.produtoId)
        const quantidade = lerQuantidade(item.quantidade)

        return produto && quantidade !== null ? produto.preco * quantidade : null
    })

    const total = subtotais.reduce<number>((soma, subtotal) => soma + (subtotal ?? 0), 0)

    return (
        <section className="venda">
            <h2>Nova venda</h2>

            <form onSubmit={registrar} noValidate>
                {itens.map((item, indice) => {
                    const numero = indice + 1
                    const idProduto = `${idBase}-produto-${item.chave}`
                    const idQuantidade = `${idBase}-quantidade-${item.chave}`
                    const subtotal = subtotais[indice]

                    return (
                        <div key={item.chave} className="item-venda">
                            <div className="campo">
                                <label htmlFor={idProduto}>{`Produto ${numero}`}</label>
                                <select
                                    id={idProduto}
                                    value={item.produtoId}
                                    onChange={(evento) =>
                                        alterarItem(item.chave, { produtoId: evento.target.value })
                                    }
                                >
                                    <option value="">Escolha um produto</option>
                                    {produtos.map((produto) => (
                                        <option
                                            key={produto.id}
                                            value={String(produto.id)}
                                            disabled={produto.estoque <= 0}
                                        >
                                            {produto.estoque > 0
                                                ? `${produto.nome} (estoque: ${produto.estoque})`
                                                : `${produto.nome} (sem estoque)`}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="campo">
                                <label htmlFor={idQuantidade}>{`Quantidade ${numero}`}</label>
                                <input
                                    id={idQuantidade}
                                    type="text"
                                    inputMode="numeric"
                                    value={item.quantidade}
                                    onChange={(evento) =>
                                        alterarItem(item.chave, { quantidade: evento.target.value })
                                    }
                                />
                            </div>

                            {subtotal !== null && (
                                <p className="subtotal">{`Subtotal: ${formatoMoeda.format(subtotal)}`}</p>
                            )}

                            <button
                                type="button"
                                className="secundario"
                                aria-label={`Remover item ${numero}`}
                                disabled={itens.length === 1}
                                onClick={() => removerItem(item.chave)}
                            >
                                Remover
                            </button>
                        </div>
                    )
                })}

                <button type="button" className="secundario" onClick={adicionarItem}>
                    Adicionar item
                </button>

                <p className="total">{`Total: ${formatoMoeda.format(total)}`}</p>

                {erro && (
                    <p role="alert" className="erro">
                        {erro}
                    </p>
                )}

                {resultado && (
                    <p role="status" className="sucesso">
                        {resultado}
                    </p>
                )}

                <button type="submit" disabled={registrando}>
                    {registrando ? 'Registrando...' : 'Registrar venda'}
                </button>
            </form>
        </section>
    )
}

export default NovaVenda