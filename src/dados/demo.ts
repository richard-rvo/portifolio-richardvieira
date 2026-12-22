import type { LinhaDiario, Marcas } from '../dominio/avanco'
import type { Dados } from '../dominio/dados'
import { SEQUENCIA_FUNDO } from './sequencia'

/*
 * Dados fictícios da demo: o Vagão 02 reparou o fundo entre 15/12 e 09/01 (um dia além do
 * publicado) e o Vagão 01 começou em 12/01. Os números do dia e os desvios contam uma história
 * plausível de campo (chuva, falta de consumível, emergência, retrabalho), não um caso real.
 */

/** Chapas de fundo na ordem de execução (sequência das 20 colunas). */
const ORDEM = SEQUENCIA_FUNDO.flat()

/** [dia, chapas concluídas, desvio do dia] por vagão, na ordem em que foram feitas. */
const PRODUCAO: Record<string, [string, number, string][]> = {
  'vagao-02': [
    ['2025-12-15', 8, 'Mobilização: PT liberada às 10h, andaimes montados no primeiro turno.'],
    ['2025-12-16', 11, ''],
    ['2025-12-17', 12, ''],
    ['2025-12-18', 13, ''],
    ['2025-12-19', 7, 'Chuva das 9h às 12h: solda parada. Tenda móvel solicitada.'],
    ['2025-12-22', 12, ''],
    ['2025-12-23', 12, ''],
    ['2025-12-26', 10, 'Equipe reduzida após o feriado (2 soldadores a menos).'],
    ['2025-12-29', 13, ''],
    ['2025-12-30', 12, ''],
    ['2026-01-02', 9, 'Falta de eletrodo E7018 até as 10h: reposição fora do contrato.'],
    ['2026-01-05', 13, ''],
    ['2026-01-06', 12, ''],
    ['2026-01-07', 11, 'LP reprovou 2 chapas da coluna 14: retrabalho no mesmo dia.'],
    ['2026-01-08', 10, ''],
    ['2026-01-09', 11, 'Fim do fundo do Vagão 02 (1 dia útil após o publicado). Inversão das máquinas à tarde.'],
  ],
  'vagao-01': [
    ['2026-01-12', 9, 'Início do Vagão 01: mobilização e liberação da PT às 9h30.'],
    ['2026-01-13', 12, ''],
    ['2026-01-14', 13, ''],
    ['2026-01-15', 6, 'Guindaste deslocado para emergência na bateria das 8h às 13h.'],
    ['2026-01-16', 12, ''],
    ['2026-01-19', 14, 'Reforço de 2 soldadores no turno da tarde.'],
    ['2026-01-20', 7, 'Parcial do dia: 3 chapas em andamento.'],
  ],
}

/** Chapas trocadas por novas (desgaste acima do limite de reparo), por vagão. */
const SUBSTITUIDAS: Record<string, number[]> = { 'vagao-02': [37, 38, 95, 140], 'vagao-01': [21, 50] }
/** Observações de campo em algumas chapas (posição na ordem de execução). */
const OBS: Record<string, Record<number, string>> = {
  'vagao-02': { 37: 'Espessura residual abaixo de 6 mm: substituída.', 125: 'LP reprovado e refeito em 07/01.', 126: 'LP reprovado e refeito em 07/01.' },
  'vagao-01': { 50: 'Trinca na borda: substituída.', 60: 'Reparo com chapa de reforço.' },
}
const EM_ANDAMENTO = 3

function montar(vagao: string): { marcas: Marcas; diario: Record<string, LinhaDiario> } {
  const marcas: Marcas = {}
  const diario: Record<string, LinhaDiario> = {}
  let i = 0
  for (const [dia, n, desvio] of PRODUCAO[vagao]) {
    for (let k = 0; k < n; k++, i++) {
      marcas[ORDEM[i]] = {
        status: SUBSTITUIDAS[vagao].includes(i) ? 'substituida' : 'concluida',
        data: dia,
        obs: OBS[vagao][i] ?? '',
      }
    }
    if (desvio) diario[dia] = { planejado: null, desvio }
  }
  if (i < ORDEM.length) for (let k = 0; k < EM_ANDAMENTO; k++, i++) marcas[ORDEM[i]] = { status: 'em-andamento', data: null, obs: '' }
  return { marcas, diario }
}

/** O estado inicial da demo (e o que "Restaurar a demo" devolve). */
export function dadosDemo(): Dados {
  const v1 = montar('vagao-01'), v2 = montar('vagao-02')
  return {
    chapas: { 'vagao-01': v1.marcas, 'vagao-02': v2.marcas },
    diario: { 'vagao-01': v1.diario, 'vagao-02': v2.diario },
  }
}
