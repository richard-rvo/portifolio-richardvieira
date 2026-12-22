import { diasUteis, diaUtilAnterior, type Marcas } from './avanco'
import { feita } from './estado'

/**
 * Controle físico-financeiro por valor agregado (EVM), na nomenclatura do PMBOK em português:
 * VP (valor planejado), VA (valor agregado), CR (custo real), ONT (orçamento no término),
 * ENT (estimativa no término), VNT (variação no término), IDP = VA/VP e IDC = VA/CR.
 *
 * Cada pacote do cronograma tem orçamento próprio: custo direto por chapa mais o indireto (equipe
 * de apoio, andaimes, guindaste, supervisão) por dia útil planejado. O VP de um pacote cresce com os
 * dias úteis decorridos; o VA, com as chapas concluídas.
 */

export interface PacoteCusto {
  id: string
  vagaoId: string
  inicio: string
  fim: string
  ids: string[]
  /** custo direto orçado por chapa (material e mão de obra) */
  custoChapa: number
  /** custo direto realizado por chapa (medição) */
  custoChapaReal: number
}

export interface Lancamento { dia: string; valor: number; texto: string }

export interface Custos {
  /** indireto orçado por dia útil planejado */
  indiretoDia: number
  /** indireto realizado por dia útil com a equipe mobilizada */
  indiretoDiaReal: number
  /** custos não previstos (pleitos, locações extras, retrabalho) */
  extras: Lancamento[]
}

export interface PontoFinanceiro { dia: string; vp: number; va: number | null; cr: number | null }

export interface Indicadores {
  ont: number
  vp: number
  va: number
  cr: number
  idp: number
  idc: number
  ent: number
  vnt: number
}

const duracao = (p: PacoteCusto) => diasUteis(p.inicio, p.fim).length

export const orcamento = (p: PacoteCusto, c: Custos) => p.ids.length * p.custoChapa + duracao(p) * c.indiretoDia
export const ont = (pacotes: PacoteCusto[], c: Custos) => pacotes.reduce((s, p) => s + orcamento(p, c), 0)

/** Chapas do pacote concluídas até `dia` (concluída sem data conta hoje). */
export function concluidasAte(p: PacoteCusto, marcas: Record<string, Marcas>, dia: string, hoje: string): number {
  const m = marcas[p.vagaoId] ?? {}
  return p.ids.filter(id => m[id] && feita(m[id].status) && (m[id].data ?? hoje) <= dia).length
}

/** Fração do pacote planejada até `dia`, pelos dias úteis decorridos. */
function planejadoAte(p: PacoteCusto, dia: string): number {
  if (dia < p.inicio) return 0
  if (dia >= p.fim) return 1
  return diasUteis(p.inicio, dia).length / duracao(p)
}

/**
 * Curva S financeira acumulada, em dias úteis: do dia útil anterior ao primeiro pacote até o
 * último dia do cronograma (ou hoje, se passar dele). VA e CR só existem até hoje.
 */
export function curvaFinanceira(pacotes: PacoteCusto[], c: Custos, marcas: Record<string, Marcas>, mobilizacao: string, hoje: string): PontoFinanceiro[] {
  const ordem = [...pacotes].sort((a, b) => a.inicio.localeCompare(b.inicio))
  if (!ordem.length) return []
  const fim = [ordem.at(-1)!.fim, hoje].sort()[1]
  const dias = [diaUtilAnterior(ordem[0].inicio), ...diasUteis(ordem[0].inicio, fim)]
  return dias.map(dia => {
    const vp = ordem.reduce((s, p) => s + orcamento(p, c) * planejadoAte(p, dia), 0)
    if (dia > hoje) return { dia, vp, va: null, cr: null }
    const va = ordem.reduce((s, p) => s + (orcamento(p, c) * concluidasAte(p, marcas, dia, hoje)) / p.ids.length, 0)
    const diretos = ordem.reduce((s, p) => s + p.custoChapaReal * concluidasAte(p, marcas, dia, hoje), 0)
    const indiretos = dia < mobilizacao ? 0 : diasUteis(mobilizacao, dia).length * c.indiretoDiaReal
    const extras = c.extras.reduce((s, e) => (e.dia <= dia ? s + e.valor : s), 0)
    return { dia, vp, va, cr: diretos + indiretos + extras }
  })
}

/** Indicadores na data de hoje. A ENT supõe que o desempenho de custo até aqui se mantém. */
export function indicadores(curva: PontoFinanceiro[], orcamentoTotal: number, hoje: string): Indicadores {
  const p = curva.findLast(x => x.dia <= hoje) ?? { vp: 0, va: 0, cr: 0 }
  const va = p.va ?? 0, cr = p.cr ?? 0
  const idp = p.vp ? va / p.vp : 1
  const idc = cr ? va / cr : 1
  const ent = orcamentoTotal / idc
  return { ont: orcamentoTotal, vp: p.vp, va, cr, idp, idc, ent, vnt: orcamentoTotal - ent }
}

export interface DiaProducao { dia: string; porVagao: Record<string, number>; total: number; media: number | null }

/** Chapas concluídas por dia útil (por vagão), com a média móvel dos últimos `janela` dias. */
export function producaoDiaria(pacotes: PacoteCusto[], marcas: Record<string, Marcas>, de: string, hoje: string, janela = 5): DiaProducao[] {
  const contagem: Record<string, Record<string, number>> = {}
  for (const p of pacotes) {
    const m = marcas[p.vagaoId] ?? {}
    for (const id of p.ids) {
      const r = m[id]
      if (!r || !feita(r.status)) continue
      const dia = r.data ?? hoje
      contagem[dia] ??= {}
      contagem[dia][p.vagaoId] = (contagem[dia][p.vagaoId] ?? 0) + 1
    }
  }
  const linhas = diasUteis(de, hoje).map(dia => {
    const porVagao = contagem[dia] ?? {}
    return { dia, porVagao, total: Object.values(porVagao).reduce((s, n) => s + n, 0), media: null as number | null }
  })
  linhas.forEach((l, i) => {
    if (i + 1 >= janela) l.media = linhas.slice(i + 1 - janela, i + 1).reduce((s, x) => s + x.total, 0) / janela
  })
  return linhas
}

/** Média de chapas/dia nos últimos `n` dias úteis completos (antes de hoje) em que houve produção. */
export function ritmoRecente(producao: DiaProducao[], hoje: string, n = 5): number {
  const dias = producao.filter(d => d.dia < hoje && d.total > 0).slice(-n)
  return dias.length ? dias.reduce((s, d) => s + d.total, 0) / dias.length : 0
}

export interface Cenario {
  id: string
  nome: string
  descricao: string
  /** chapas por dia útil no pacote em execução */
  ritmo: number
  /** indireto por dia útil enquanto o pacote em execução não termina */
  indiretoDia: number
  /** custo único para pôr o cenário em prática (mobilização de equipe, por exemplo) */
  mobilizacao: number
}

export interface ResultadoCenario {
  cenario: Cenario
  pacote: string
  faltam: number
  diasPacote: number
  fimPacote: string
  termino: string
  /** dias úteis além (+) ou aquém (−) do fim do cronograma publicado */
  atraso: number
  ent: number
  /** ENT mais a indisponibilidade do vagão em cada dia útil de atraso */
  custoTotal: number
}

/**
 * Forecast por cenário. O ritmo vale para o pacote em execução (o primeiro, na ordem do
 * cronograma, com chapas por fazer); os seguintes mantêm a duração planejada e começam no dia útil
 * seguinte. Hoje fica como está: a projeção começa amanhã.
 */
export function projetarCenario(cen: Cenario, pacotes: PacoteCusto[], c: Custos, marcas: Record<string, Marcas>, crHoje: number, hoje: string, indisponibilidadeDia: number): ResultadoCenario | null {
  const ordem = [...pacotes].sort((a, b) => a.inicio.localeCompare(b.inicio))
  const i = ordem.findIndex(p => concluidasAte(p, marcas, hoje, hoje) < p.ids.length)
  if (i < 0 || cen.ritmo <= 0) return null
  const atual = ordem[i], seguintes = ordem.slice(i + 1)
  const faltam = atual.ids.length - concluidasAte(atual, marcas, hoje, hoje)
  const diasPacote = Math.ceil(faltam / cen.ritmo)
  const depois = seguintes.reduce((s, p) => s + duracao(p), 0)
  const futuro = diasUteis(hoje, '2030-12-31').filter(d => d > hoje).slice(0, diasPacote + depois)
  const fimPacote = futuro[diasPacote - 1], termino = futuro.at(-1)!
  const publicado = ordem.at(-1)!.fim
  const atraso = termino === publicado ? 0
    : termino > publicado ? diasUteis(publicado, termino).length - 1 : 1 - diasUteis(termino, publicado).length
  const ent = crHoje
    + faltam * atual.custoChapaReal
    + seguintes.reduce((s, p) => s + p.ids.length * p.custoChapaReal, 0)
    + diasPacote * cen.indiretoDia
    + depois * c.indiretoDiaReal
    + cen.mobilizacao
  return { cenario: cen, pacote: atual.id, faltam, diasPacote, fimPacote, termino, atraso, ent, custoTotal: ent + Math.max(0, atraso) * indisponibilidadeDia }
}
