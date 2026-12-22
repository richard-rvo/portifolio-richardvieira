import type { Cenario, Custos, PacoteCusto } from '../dominio/controle'
import { FASES, META, TURNOS, chapasDaFase } from './cronograma'

/*
 * Orçamento e custos FICTÍCIOS da demo, em reais. Servem para mostrar o método (curva S financeira,
 * IDP/IDC, forecast e cenários), não representam preços de nenhum contrato.
 */

/** Custo direto por chapa em cada pacote: [orçado, realizado na medição]. */
const POR_CHAPA: Record<string, [number, number]> = {
  P0: [1350, 1420], // fundo do 02: consumíveis acima do previsto
  P1: [1350, 1400],
  P2: [4800, 4950], // comporta: chapa nova e montagem
  P3: [2100, 2160],
  P4: [2600, 2680],
}

export const PACOTES_CUSTO: PacoteCusto[] = FASES.map(f => ({
  id: f.id, vagaoId: f.vagaoId, inicio: f.inicio, fim: f.fim,
  ids: chapasDaFase(f).map(c => c.id),
  custoChapa: POR_CHAPA[f.id][0], custoChapaReal: POR_CHAPA[f.id][1],
}))

export const CUSTOS: Custos = {
  indiretoDia: 9500,
  indiretoDiaReal: 9900, // horas extras da equipe de apoio
  extras: [
    { dia: '2025-12-19', valor: 3800, texto: 'Tenda móvel e lonas para trabalhar com chuva' },
    { dia: '2026-01-02', valor: 2600, texto: 'Eletrodos comprados fora do contrato' },
    { dia: '2026-01-07', valor: 5200, texto: 'Retrabalho e ensaio LP adicional (2 chapas)' },
    { dia: '2026-01-15', valor: 7500, texto: 'Diária de guindaste reserva' },
  ],
}

/** Primeiro dia com a equipe mobilizada (o indireto realizado conta a partir dele). */
export const MOBILIZACAO = TURNOS[0].desde

/** Quanto custa cada dia útil a mais com o vagão fora de operação (perda de disponibilidade). */
export const INDISPONIBILIDADE_DIA = 15000

/** Os três cenários do forecast; o ritmo atual vem da produção recente. */
export const cenarios = (ritmoAtual: number): Cenario[] => [
  {
    id: 'atual', nome: 'Ritmo atual', ritmo: ritmoAtual, indiretoDia: CUSTOS.indiretoDiaReal, mobilizacao: 0,
    descricao: `Média dos últimos 5 dias úteis: ${ritmoAtual.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} chapas/dia.`,
  },
  {
    id: 'meta', nome: 'Meta do plano', ritmo: META, indiretoDia: CUSTOS.indiretoDiaReal, mobilizacao: 0,
    descricao: `${META} chapas/dia com a equipe atual, sem novas interferências.`,
  },
  {
    id: 'reforco', nome: 'Reforço de equipe', ritmo: 16, indiretoDia: Math.round(CUSTOS.indiretoDiaReal * 1.35), mobilizacao: 18000,
    descricao: '2ª equipe no turno da tarde (+4 soldadores): 16 chapas/dia, indireto +35% e R$ 18 mil de mobilização.',
  },
]
