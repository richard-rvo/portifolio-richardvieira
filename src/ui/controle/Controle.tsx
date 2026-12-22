import { useApp } from '../../app/store'
import { CUSTOS, INDISPONIBILIDADE_DIA, MOBILIZACAO, PACOTES_CUSTO, cenarios } from '../../dados/custos'
import { FASES, META } from '../../dados/cronograma'
import { RISCOS } from '../../dados/riscos'
import { VAGOES } from '../../dados/vagoes'
import { curvaFinanceira, indicadores, ont, producaoDiaria, projetarCenario, ritmoRecente, type DiaProducao, type PontoFinanceiro, type ResultadoCenario } from '../../dominio/controle'
import { hojeISO } from '../../dominio/estado'
import { dataBR, diaMes, indice, moeda, plural } from '../formatos'
import '../report/report.css'
import './controle.css'

/**
 * Visão gerencial da contingência inteira (os dois vagões): valor agregado, curva S financeira,
 * produtividade contra a meta, forecast por cenário e registro de riscos. Valores fictícios.
 */
export function Controle() {
  const chapas = useApp(s => s.dados.chapas)
  const hoje = hojeISO()
  const total = ont(PACOTES_CUSTO, CUSTOS)
  const curva = curvaFinanceira(PACOTES_CUSTO, CUSTOS, chapas, MOBILIZACAO, hoje)
  const producao = producaoDiaria(PACOTES_CUSTO, chapas, MOBILIZACAO, hoje)
  const k = indicadores(curva, total, hoje)
  const ritmo = ritmoRecente(producao, hoje)
  const resultados = cenarios(ritmo).flatMap(c => projetarCenario(c, PACOTES_CUSTO, CUSTOS, chapas, k.cr, hoje, INDISPONIBILIDADE_DIA) ?? [])

  return (
    <main className="report controle">
      <header>
        <div>
          <h1>Controle físico-financeiro</h1>
          <p className="mu">Contingência – Vagões 01 e 02 · valor agregado, forecast e riscos · posição em {dataBR(hoje)} · <b>valores fictícios</b></p>
        </div>
      </header>

      <dl className="resumo">
        <div className={k.idp < 1 ? 'atrasado' : 'no-prazo'}><dt>IDP · prazo</dt><dd>{indice(k.idp)}<small>VA {moeda(k.va)} ÷ VP {moeda(k.vp)}</small></dd></div>
        <div className={k.idc < 1 ? 'atrasado' : 'no-prazo'}><dt>IDC · custo</dt><dd>{indice(k.idc)}<small>VA ÷ CR {moeda(k.cr)}</small></dd></div>
        <div><dt>Orçamento (ONT)</dt><dd>{moeda(total)}<small>{Math.round((k.cr / total) * 100)}% já gasto</small></dd></div>
        <div><dt>Estimativa no término (ENT)</dt><dd className={k.vnt < 0 ? 'negativo' : ''}>{moeda(k.ent)}<small>VNT {moeda(k.vnt)}</small></dd></div>
      </dl>

      <div className="colunas">
        <div>
          <CurvaFinanceira curva={curva} hoje={hoje} />
          <Produtividade producao={producao} hoje={hoje} ritmo={ritmo} />
        </div>
        <div>
          <Cenarios resultados={resultados} />
          <Extras />
        </div>
      </div>

      <Riscos />
      <Metodo />
    </main>
  )
}

/* ---------- curva S financeira ---------- */
const W = 640, E = 76, D = 12, T = 16, B = 28, H = 260
const DIA_MS = 86_400_000
const tempo = (iso: string) => Date.parse(iso) / DIA_MS

function CurvaFinanceira({ curva, hoje }: { curva: PontoFinanceiro[]; hoje: string }) {
  const t0 = tempo(curva[0].dia), vao = Math.max(1, tempo(curva.at(-1)!.dia) - t0)
  const topo = Math.ceil(Math.max(...curva.map(p => Math.max(p.vp, p.cr ?? 0))) / 250_000) * 250_000
  const x = (dia: string) => E + ((tempo(dia) - t0) / vao) * (W - E - D)
  const y = (v: number) => T + (H - T - B) * (1 - v / topo)
  const traco = (pts: { dia: string; v: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.dia)},${y(p.v)}`).join('')
  const serie = (k: 'vp' | 'va' | 'cr') => curva.flatMap(p => (p[k] === null ? [] : [{ dia: p.dia, v: p[k]! }]))
  const atual = curva.findLast(p => p.dia <= hoje)!
  const marcas = Array.from({ length: Math.floor(vao / 14) + 1 }, (_, i) => new Date((t0 + i * 14) * DIA_MS).toISOString().slice(0, 10))
  const grade = Array.from({ length: topo / 250_000 + 1 }, (_, i) => i * 250_000)
  return (
    <section>
      <h2>Curva S financeira <small>acumulado, R$</small></h2>
      <svg className="curva" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Curva S financeira: valor planejado, valor agregado e custo real acumulados">
        {grade.map(v => (
          <g key={v}>
            <line className="grade" x1={E} x2={W - D} y1={y(v)} y2={y(v)} />
            <text x={E - 8} y={y(v) + 4} textAnchor="end">{v ? moeda(v).replace('R$ ', '') : '0'}</text>
          </g>
        ))}
        {marcas.map(d => <text key={d} x={x(d)} y={H - 6} textAnchor={x(d) > W - 30 ? 'end' : 'middle'}>{diaMes(d)}</text>)}
        <line className="linha-hoje" x1={x(hoje)} x2={x(hoje)} y1={T} y2={H - B} />
        <path className="previsto" d={traco(serie('vp'))} />
        <path className="custo" d={traco(serie('cr'))} />
        <path className="real" d={traco(serie('va'))} />
        <circle className="ponto" cx={x(atual.dia)} cy={y(atual.va!)} r="4" />
        <circle className="ponto-custo" cx={x(atual.dia)} cy={y(atual.cr!)} r="4" />
        <text className="valor custo-texto" x={x(atual.dia) - 8} y={y(atual.cr!) - 10} textAnchor="end">CR {moeda(atual.cr!)}</text>
        <text className="valor" x={x(atual.dia) + 8} y={y(atual.va!) + 20}>VA {moeda(atual.va!)}</text>
      </svg>
      <p className="legenda">
        <span><i className="traco previsto" />VP · valor planejado (linha de base)</span>
        <span><i className="traco real" />VA · valor agregado</span>
        <span><i className="traco custo" />CR · custo real</span>
      </p>
    </section>
  )
}

/* ---------- produtividade ---------- */
const HP = 200

function Produtividade({ producao, hoje, ritmo }: { producao: DiaProducao[]; hoje: string; ritmo: number }) {
  const topo = Math.max(16, ...producao.map(d => d.total))
  const passo = (W - E - D) / producao.length
  const y = (v: number) => T + (HP - T - B) * (1 - v / topo)
  const media = producao.flatMap((d, i) => (d.media === null ? [] : [`${i && producao[i - 1].media !== null ? 'L' : 'M'}${E + passo * (i + 0.5)},${y(d.media)}`])).join('')
  const abaixo = producao.filter(d => d.dia < hoje && d.total > 0 && d.total < META).length
  return (
    <section>
      <h2>Produtividade <small>chapas por dia útil · meta {META}</small></h2>
      <svg className="curva barras" viewBox={`0 0 ${W} ${HP}`} role="img" aria-label={`Chapas concluídas por dia; ritmo recente de ${ritmo.toLocaleString('pt-BR')} por dia`}>
        {[0, 4, 8, 12, 16].filter(v => v <= topo).map(v => (
          <g key={v}>
            <line className="grade" x1={E} x2={W - D} y1={y(v)} y2={y(v)} />
            <text x={E - 8} y={y(v) + 4} textAnchor="end">{v}</text>
          </g>
        ))}
        {producao.map((d, i) => {
          let base = 0
          return (
            <g key={d.dia} className={d.dia === hoje ? 'parcial' : ''}>
              {VAGOES.map(v => {
                const n = d.porVagao[v.id] ?? 0
                if (!n) return null
                const r = <rect key={v.id} data-vagao={v.id} x={E + passo * i + 2} width={Math.max(2, passo - 4)} y={y(base + n)} height={y(base) - y(base + n)} rx="2"><title>{`${diaMes(d.dia)} · ${v.nome}: ${n} chapas${d.dia === hoje ? ' (parcial)' : ''}`}</title></rect>
                base += n
                return r
              })}
              {((i % 3 === 0 && producao.length - i > 2) || d.dia === hoje) && <text x={E + passo * (i + 0.5)} y={HP - 6} textAnchor="middle">{diaMes(d.dia)}</text>}
            </g>
          )
        })}
        <line className="meta" x1={E} x2={W - D} y1={y(META)} y2={y(META)} />
        <path className="media" d={media} />
      </svg>
      <p className="legenda">
        {VAGOES.map(v => <span key={v.id}><i className="cor" data-vagao={v.id} />{v.nome}</span>)}
        <span><i className="traco meta" />Meta</span>
        <span><i className="traco media" />Média móvel de 5 dias</span>
      </p>
      <p className="nota">Ritmo recente de <b>{ritmo.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} chapas/dia</b>; {plural(abaixo, 'dia', 'dias')} abaixo da meta, todos com desvio anotado no diário (chuva, consumível, guindaste, retrabalho).</p>
    </section>
  )
}

/* ---------- cenários ---------- */
function Cenarios({ resultados }: { resultados: ResultadoCenario[] }) {
  if (!resultados.length) return null
  const melhor = resultados.reduce((a, b) => (b.custoTotal < a.custoTotal ? b : a))
  const atual = resultados.find(r => r.cenario.id === 'atual') ?? resultados[0]
  const publicado = FASES.at(-1)!.fim
  const atraso = (n: number) => (n > 0 ? `+${plural(n, 'dia', 'dias')}` : n < 0 ? `${plural(-n, 'dia', 'dias')} antes` : 'no prazo')
  return (
    <section className="cenarios">
      <h2>Forecast e cenários <small>término publicado: {dataBR(publicado)}</small></h2>
      <div className="tabela">
        <table>
          <thead><tr><th>Cenário</th><th>Fim do {resultados[0].pacote}</th><th>Término</th><th>ENT</th><th>Com indisponibilidade</th></tr></thead>
          <tbody>
            {resultados.map(r => (
              <tr key={r.cenario.id} className={r === melhor ? 'melhor' : ''}>
                <td><b>{r.cenario.nome}</b><small>{r.cenario.descricao}</small></td>
                <td>{diaMes(r.fimPacote)}</td>
                <td>{diaMes(r.termino)}<small className={r.atraso > 0 ? 'negativo' : 'positivo'}>{atraso(r.atraso)}</small></td>
                <td>{moeda(r.ent)}</td>
                <td><b>{moeda(r.custoTotal)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="recomendacao">
        <b>Recomendação: {melhor.cenario.nome.toLowerCase()}.</b>{' '}
        {melhor === atual
          ? 'Seguir no ritmo atual é a opção de menor custo total.'
          : <>Termina em {dataBR(melhor.termino)} ({atraso(melhor.atraso)}) e custa {moeda(atual.custoTotal - melhor.custoTotal)} a menos que seguir no ritmo atual, já contando {moeda(INDISPONIBILIDADE_DIA)} por dia útil de vagão parado além do publicado.</>}
      </p>
      <p className="nota">Faltam {melhor.faltam} chapas no {melhor.pacote}, o pacote em execução. O ritmo de cada cenário vale para ele; os pacotes seguintes mantêm a duração planejada.</p>
    </section>
  )
}

function Extras() {
  const total = CUSTOS.extras.reduce((s, e) => s + e.valor, 0)
  return (
    <section>
      <h2>Custos não previstos <small>{moeda(total)} até hoje</small></h2>
      <ul className="extras">
        {CUSTOS.extras.map(e => <li key={e.dia + e.texto}><time>{diaMes(e.dia)}</time><span>{e.texto}</span><b>{moeda(e.valor)}</b></li>)}
      </ul>
    </section>
  )
}

/* ---------- riscos ---------- */
const NIVEL = (n: number) => (n >= 6 ? 'alto' : n >= 3 ? 'medio' : 'baixo')

function Riscos() {
  const ordem = [...RISCOS].sort((a, b) => b.probabilidade * b.impacto - a.probabilidade * a.impacto)
  return (
    <section className="riscos">
      <h2>Riscos e oportunidades <small>probabilidade × impacto, de 1 a 9</small></h2>
      <div className="tabela">
        <table>
          <thead><tr><th>ID</th><th className="largo">Risco</th><th>P×I</th><th className="largo">Resposta</th><th>Dono</th><th>Status</th></tr></thead>
          <tbody>
            {ordem.map(r => {
              const n = r.probabilidade * r.impacto
              return (
                <tr key={r.id}>
                  <td><b>{r.id}</b></td>
                  <td>{r.tipo === 'oportunidade' && <span className="selo oportunidade">Oportunidade</span>}{r.risco}</td>
                  <td><span className={'nivel ' + (r.tipo === 'oportunidade' ? 'oportunidade' : NIVEL(n))}>{n}</span></td>
                  <td>{r.resposta}</td>
                  <td>{r.dono}</td>
                  <td className="status">{r.status}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Metodo() {
  return (
    <details className="metodo">
      <summary>Como os números são calculados</summary>
      <ul>
        <li><b>Orçamento por pacote:</b> custo direto por chapa (material e mão de obra) mais o indireto por dia útil planejado (equipe de apoio, andaimes, guindaste, supervisão). A soma é o ONT.</li>
        <li><b>VP</b> cresce com os dias úteis decorridos de cada pacote no cronograma publicado. <b>VA</b> é o orçamento do pacote vezes a fração de chapas concluídas. <b>CR</b> soma a medição das chapas, o indireto de cada dia mobilizado e os custos não previstos.</li>
        <li><b>IDP</b> = VA ÷ VP e <b>IDC</b> = VA ÷ CR. Abaixo de 1, atraso e custo acima do orçado. <b>ENT</b> = ONT ÷ IDC, supondo que o desempenho de custo se mantenha; <b>VNT</b> = ONT − ENT.</li>
        <li><b>Cenários:</b> o ritmo vale para o pacote em execução, a partir do próximo dia útil; os pacotes seguintes mantêm a duração planejada. A ENT de cada cenário é o CR de hoje mais o que falta (chapas, indireto por dia e mobilização). O custo com indisponibilidade soma {moeda(INDISPONIBILIDADE_DIA)} por dia útil além do término publicado.</li>
        <li>As regras ficam em funções puras e testadas (<code>src/dominio/controle.ts</code>); os valores, em <code>src/dados/custos.ts</code>.</li>
      </ul>
    </details>
  )
}
