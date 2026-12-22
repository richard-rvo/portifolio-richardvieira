import { expect, test } from 'vitest'
import { FASES, chapasDaFase, pacotes, plano } from '../dados/cronograma'
import { SEQUENCIA_FUNDO } from '../dados/sequencia'
import { diaUtilAnterior, diasUteis, folgaPublicada, linhaPublicada, montarAvanco, projetar, type Marcas, type Plano } from './avanco'

/** O realizado de 07 a 11/12: 9 no dia 07, 14 no dia 09 e 9 no dia 10. */
const trintaEDuas: Marcas = Object.fromEntries(SEQUENCIA_FUNDO.flat().slice(0, 32).map((id, i) =>
  [id, { status: 'substituida', data: i < 9 ? '2025-12-08' : i < 23 ? '2025-12-10' : '2025-12-11', obs: '' }]))
const feita = (data: string | null) => ({ status: 'concluida', data, obs: '' }) as const

/** Vagão 01 inteiro a 12 por dia a partir de 16/12, sem interrupção. */
const v01 = plano('vagao-01')
const corrido: Plano = { ...v01, dias: diasUteis('2025-12-17', '2028-01-02') }
const v02 = plano('vagao-02')

const p01 = pacotes('vagao-01')
const p02 = pacotes('vagao-02')

test('previsto segue o cronograma publicado: Vagão 01 só começa em janeiro', () => {
  const marcas = Object.fromEntries(v01.ids.slice(0, 36).map(id => [id, feita('2025-12-17')]))
  const r = montarAvanco(v01, p01, marcas, {}, '2025-12-19')
  expect(r).toMatchObject({ total: 323, feitas: 36, previstoPct: 0, realPct: 11.1, desvioPct: 11.1, desvioChapas: 36, situacao: 'adiantado', inicio: '2026-01-09', fim: '2026-02-06' })
  expect(r.dias.at(-1)!.previstoPct).toBe(100)
  expect(r.dias.find(d => d.dia === '2025-12-17')).toMatchObject({ previsto: null, real: 36 })
})

test('Vagão 02: previsto do P0 até hoje e desvio em pontos percentuais', () => {
  const r = montarAvanco(v02, p02, trintaEDuas, {}, '2025-12-18')
  const base = linhaPublicada(p02).find(p => p.dia === '2025-12-18')!.chapas
  expect(r.previstoPct).toBe(Math.round((base / 176) * 1000) / 10)
  expect(r.desvioPct).toBe(Math.round((18.2 - r.previstoPct) * 10) / 10)
  expect(r.dias.at(-1)!.previstoPct).toBe(100)
})

test('planejado do diário substitui o do dia e o texto aparece', () => {
  const r = montarAvanco(v01, p01, {}, { '2026-01-09': { planejado: 0, desvio: 'Chuva' } }, '2026-01-09')
  expect(r.previstoPct).toBe(0)
  expect(r.dias.find(d => d.dia === '2026-01-09')).toMatchObject({ previsto: 0, texto: 'Chuva' })
})

test('antes do publicado e sem nada feito: a iniciar', () => {
  expect(montarAvanco(v01, p01, {}, {}, '2025-12-19')).toMatchObject({ situacao: 'a iniciar', previstoPct: 0, desvioPct: 0 })
})

test('concluída sem data conta hoje', () => {
  const r = montarAvanco(v01, p01, { [v01.ids[0]]: feita(null) }, {}, '2025-12-17')
  expect(r.feitas).toBe(1)
  expect(r.dias.find(d => d.dia === '2025-12-17')!.real).toBe(1)
})

test('projeção: pacotes em sequência a 12 por dia, da linha de base ao realizado', () => {
  const p = (inicio: string, fim: string, antes: number) => ({ inicio, realAte: null, projDe: inicio, fim, antes })
  expect(projetar(pacotes('vagao-01'), corrido, {}, '2025-12-17')).toEqual([
    p('2025-12-17', '2026-01-12', 23), p('2026-01-12', '2026-01-13', 18), p('2026-01-13', '2026-01-21', 21), p('2026-01-21', '2026-01-28', 15),
  ])
})

test('Vagão 02: realizado de 07 a 10/12 e projeção a partir de hoje até o fim publicado', () => {
  expect(projetar(pacotes('vagao-02'), v02, trintaEDuas, '2025-12-18'))
    .toEqual([{ inicio: '2025-12-08', realAte: '2025-12-11', projDe: '2025-12-18', fim: '2026-01-08', antes: 7 }])
})

test('Vagão 02 parado depois da inversão: só o realizado, sem projeção', () => {
  const marcas = Object.fromEntries(v02.ids.slice(0, 16).map(id => [id, feita('2025-12-17')]))
  expect(projetar(p02, v02, marcas, '2026-01-13')[0])
    .toEqual({ inicio: '2025-12-17', realAte: '2025-12-17', projDe: null, fim: null, antes: -2 })
})

test('chapa de outro pacote feita antes da hora marca o início dele', () => {
  const comporta = chapasDaFase(FASES[2])[0].id
  const [, p2] = projetar(pacotes('vagao-01'), corrido, { [comporta]: feita('2025-12-18') }, '2025-12-18')
  expect(p2.inicio).toBe('2025-12-18')
})

test('dia útil anterior pula fim de semana e feriado', () => {
  expect(diaUtilAnterior('2025-12-18')).toBe('2025-12-17')
  expect(diaUtilAnterior('2025-12-15')).toBe('2025-12-12')
  expect(diaUtilAnterior('2025-12-26')).toBe('2025-12-23')
})

test('linha publicada: cada pacote reparte as chapas nos dias úteis dele e fecha no total', () => {
  const base = linhaPublicada(pacotes('vagao-01'))
  expect(base[0]).toEqual({ dia: '2026-01-08', chapas: 0 })
  expect(base.find(p => p.dia === '2026-01-09')!.chapas).toBeGreaterThan(0)
  expect(base.at(-1)).toEqual({ dia: '2026-02-06', chapas: v01.ids.length })
})

test('folga: o real de hoje só estava previsto para o dia em que o publicado chega nele', () => {
  const base = linhaPublicada(pacotes('vagao-01'))
  const dia = base.find(p => p.chapas >= 16)!.dia
  expect(folgaPublicada(base, 16, '2025-12-18')).toEqual({ dias: Math.round((Date.parse(dia) - Date.parse('2025-12-18')) / 86_400_000), dia })
  expect(folgaPublicada(base, 16, '2025-12-18')!.dias).toBeGreaterThan(20)
  expect(folgaPublicada(base, 0, '2025-12-18')).toBeNull()
  expect(folgaPublicada(base, 16, '2026-02-21')!.dias).toBeLessThan(0)
})
