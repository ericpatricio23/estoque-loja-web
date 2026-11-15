import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError } from '../api/http'
import type { DadosProduto, Produto } from '../api/produtos'

interface FormularioProdutoProps {
    produto?: Produto
    aoSalvar: (dados: DadosProduto) => Promise<void>
    aoCancelar: () => void
}

function formatarPreco(valor: number): string {
    return valor.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: false,
    })
}

function lerPreco(texto: string): number | null {
    const limpo = texto.replace(/\s/g, '')
    const normalizado = limpo.includes(',')
        ? limpo.replace(/\./g, '').replace(',', '.')
        : limpo

    if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) {
        return null
    }

    const valor = Number(normalizado)

    return valor > 0 ? valor : null
}

function lerEstoque(texto: string): number | null {
    const limpo = texto.trim()

    return /^\d+$/.test(limpo) ? Number(limpo) : null
}

function FormularioProduto({ produto, aoSalvar, aoCancelar }: FormularioProdutoProps) {
    const idNome = useId()
    const idPreco = useId()
    const idEstoque = useId()

    const [nome, setNome] = useState(produto?.nome ?? '')
    const [preco, setPreco] = useState(produto ? formatarPreco(produto.preco) : '')
    const [estoque, setEstoque] = useState(produto ? String(produto.estoque) : '')
    const [erro, setErro] = useState<string | null>(null)
    const [salvando, setSalvando] = useState(false)

    async function enviar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()

        const nomeLimpo = nome.trim()

        if (!nomeLimpo) {
            setErro('Informe o nome do produto.')
            return
        }

        const precoLido = lerPreco(preco)

        if (precoLido === null) {
            setErro('Informe um preço maior que zero.')
            return
        }

        const estoqueLido = lerEstoque(estoque)

        if (estoqueLido === null) {
            setErro('Informe um estoque inteiro, zero ou maior.')
            return
        }

        setErro(null)
        setSalvando(true)

        try {
            await aoSalvar({ nome: nomeLimpo, preco: precoLido, estoque: estoqueLido })
        } catch (falha) {
            setErro(
                falha instanceof ApiError
                    ? falha.message
                    : 'Não foi possível salvar o produto.',
            )
        } finally {
            setSalvando(false)
        }
    }

    return (
        <form onSubmit={enviar} className="formulario">
            <div className="campo">
                <label htmlFor={idNome}>Nome</label>
                <input
                    id={idNome}
                    type="text"
                    value={nome}
                    onChange={(evento) => setNome(evento.target.value)}
                />
            </div>

            <div className="campo">
                <label htmlFor={idPreco}>Preço</label>
                <input
                    id={idPreco}
                    type="text"
                    inputMode="decimal"
                    value={preco}
                    onChange={(evento) => setPreco(evento.target.value)}
                />
            </div>

            <div className="campo">
                <label htmlFor={idEstoque}>Estoque</label>
                <input
                    id={idEstoque}
                    type="text"
                    inputMode="numeric"
                    value={estoque}
                    onChange={(evento) => setEstoque(evento.target.value)}
                />
            </div>

            {erro && (
                <p role="alert" className="erro">
                    {erro}
                </p>
            )}

            <div className="acoes">
                <button type="submit" disabled={salvando}>
                    {salvando ? 'Salvando...' : 'Salvar'}
                </button>
                <button type="button" className="secundario" onClick={aoCancelar}>
                    Cancelar
                </button>
            </div>
        </form>
    )
}

export default FormularioProduto