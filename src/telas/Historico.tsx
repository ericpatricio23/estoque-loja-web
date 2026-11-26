import { useEffect, useId, useState } from 'react'
import { ApiError } from '../api/http'
import { cancelarVenda, relatorioDoMes, vendasDoDia } from '../api/relatorios'
import type { RelatorioDoMes, VendaDoDia } from '../api/relatorios'

type Estado =
    | { situacao: 'carregando' }
    | { situacao: 'erro'; mensagem: string }
    | { situacao: 'pronto'; relatorio: RelatorioDoMes }

interface DiaAberto {
    data: string
    vendas: VendaDoDia[] | null
}

interface Cancelamento {
    venda: VendaDoDia
    cancelando: boolean
    erro: string | null
}

interface Props {
    mesInicial?: string
}

const formatoMoeda = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
})

function mesAtual(): string {
    const agora = new Date()
    return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`
}

function deslocarMes(mes: string, passo: number): string {
    const [ano, numero] = mes.split('-').map(Number)
    const data = new Date(ano, numero - 1 + passo, 1)
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`
}

function tituloDoMes(mes: string): string {
    const [ano, numero] = mes.split('-').map(Number)
    return new Date(ano, numero - 1, 1).toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
    })
}

function diaMes(data: string): string {
    const [, mes, dia] = data.split('-')
    return `${dia}/${mes}`
}

function hora(dataHora: string): string {
    return dataHora.slice(11, 16)
}

function Historico({ mesInicial }: Props) {
    const idConfirmacao = useId()

    const [mes, setMes] = useState(mesInicial ?? mesAtual())
    const [estado, setEstado] = useState<Estado>({ situacao: 'carregando' })
    const [tentativa, setTentativa] = useState(0)
    const [diaAberto, setDiaAberto] = useState<DiaAberto | null>(null)
    const [cancelamento, setCancelamento] = useState<Cancelamento | null>(null)

    useEffect(() => {
        let cancelado = false

        relatorioDoMes(mes)
            .then((relatorio) => {
                if (!cancelado) {
                    setEstado({ situacao: 'pronto', relatorio })
                }
            })
            .catch((falha) => {
                if (!cancelado) {
                    setEstado({
                        situacao: 'erro',
                        mensagem:
                            falha instanceof ApiError
                                ? falha.message
                                : 'Não foi possível carregar o histórico.',
                    })
                }
            })

        return () => {
            cancelado = true
        }
    }, [mes, tentativa])

    function recarregar() {
        setEstado({ situacao: 'carregando' })
        setTentativa((valor) => valor + 1)
    }

    function mudarMes(passo: number) {
        setEstado({ situacao: 'carregando' })
        setMes((atual) => deslocarMes(atual, passo))
        setDiaAberto(null)
        setCancelamento(null)
    }

    async function abrirDia(data: string) {
        setDiaAberto({ data, vendas: null })
        setCancelamento(null)

        try {
            const vendas = await vendasDoDia(data)
            setDiaAberto((atual) => (atual?.data === data ? { data, vendas } : atual))
        } catch {
            setDiaAberto((atual) => (atual?.data === data ? { data, vendas: [] } : atual))
        }
    }

    async function confirmarCancelamento() {
        if (!cancelamento || !diaAberto) {
            return
        }

        const { venda } = cancelamento
        const data = diaAberto.data

        setCancelamento({ venda, cancelando: true, erro: null })

        try {
            await cancelarVenda(venda.id)
        } catch (falha) {
            setCancelamento({
                venda,
                cancelando: false,
                erro:
                    falha instanceof ApiError
                        ? falha.message
                        : 'Não foi possível cancelar a venda.',
            })
            return
        }

        setCancelamento(null)
        recarregar()
        abrirDia(data)
    }

    return (
        <section className="historico">
            <div className="cabecalho-secao">
                <button type="button" onClick={() => mudarMes(-1)}>
                    Mês anterior
                </button>
                <h2>{tituloDoMes(mes)}</h2>
                <button type="button" onClick={() => mudarMes(1)}>
                    Próximo mês
                </button>
            </div>

            {estado.situacao === 'carregando' && <p role="status">Carregando histórico...</p>}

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

            {estado.situacao === 'pronto' && estado.relatorio.mes.quantidade === 0 && (
                <p>Nenhuma venda neste mês.</p>
            )}

            {estado.situacao === 'pronto' && estado.relatorio.mes.quantidade > 0 && (
                <>
                    <p>
                        {estado.relatorio.mes.quantidade} vendas no mês:{' '}
                        <strong>{formatoMoeda.format(estado.relatorio.mes.total)}</strong>
                    </p>

                    <h3>Vendas por dia</h3>
                    <ul>
                        {estado.relatorio.dias.map((dia) => (
                            <li key={dia.data}>
                                <button type="button" onClick={() => abrirDia(dia.data)}>
                                    {diaMes(dia.data)} — {dia.quantidade} vendas —{' '}
                                    {formatoMoeda.format(dia.total)}
                                </button>
                            </li>
                        ))}
                    </ul>

                    <h3>Vendas por semana</h3>
                    <ul>
                        {estado.relatorio.semanas.map((semana) => (
                            <li key={semana.inicio}>
                                {diaMes(semana.inicio)} a {diaMes(semana.fim)}:{' '}
                                {formatoMoeda.format(semana.total)}
                            </li>
                        ))}
                    </ul>
                </>
            )}

            {diaAberto && (
                <div className="vendas-do-dia">
                    <h3>Vendas de {diaMes(diaAberto.data)}</h3>

                    {diaAberto.vendas === null && <p role="status">Carregando vendas...</p>}

                    {diaAberto.vendas?.map((venda) => (
                        <div key={venda.id} className="venda">
                            <p>
                                {hora(venda.data)} — {formatoMoeda.format(venda.total)}
                            </p>
                            <ul>
                                {venda.itens.map((item) => (
                                    <li key={item.id}>
                                        {item.quantidade} × {item.nomeProduto}
                                    </li>
                                ))}
                            </ul>
                            <button
                                type="button"
                                className="perigo"
                                onClick={() =>
                                    setCancelamento({ venda, cancelando: false, erro: null })
                                }
                            >
                                Cancelar venda
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {cancelamento && (
                <div role="alertdialog" aria-labelledby={idConfirmacao} className="confirmacao">
                    <p id={idConfirmacao}>
                        Cancelar a venda de {formatoMoeda.format(cancelamento.venda.total)} feita às{' '}
                        {hora(cancelamento.venda.data)}? O estoque dos itens volta.
                    </p>

                    {cancelamento.erro && (
                        <p role="alert" className="erro">
                            {cancelamento.erro}
                        </p>
                    )}

                    <div className="acoes">
                        <button
                            type="button"
                            className="perigo"
                            disabled={cancelamento.cancelando}
                            onClick={confirmarCancelamento}
                        >
                            {cancelamento.cancelando ? 'Cancelando...' : 'Confirmar cancelamento'}
                        </button>
                        <button
                            type="button"
                            className="secundario"
                            disabled={cancelamento.cancelando}
                            onClick={() => setCancelamento(null)}
                        >
                            Manter venda
                        </button>
                    </div>
                </div>
            )}
        </section>
    )
}

export default Historico
