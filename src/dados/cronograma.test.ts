import { expect, test } from 'vitest'
import { diasUteis } from '../dominio/avanco'
import { FASES, MARCOS, chapasDaFase, chapasDoReport, faixa, plano } from './cronograma'

test('dias úteis e chapas por fase', () => {
  expect(FASES.map(f => diasUteis(f.inicio, f.fim).length)).toEqual([15, 15, 2, 2, 2])
  expect(FASES.map(f => chapasDaFase(f).length)).toEqual([176, 176, 12, 71, 64])
  expect(chapasDoReport('vagao-01')).toHaveLength(323)
  expect(chapasDoReport('vagao-02')).toHaveLength(176)
})

test('faixa na linha do tempo', () => {
  expect(faixa('2025-12-08', '2025-12-14')).toEqual({ esquerda: 0, largura: (7 / 63) * 100 })
  expect(faixa('2026-01-09', '2026-01-29').esquerda).toBeCloseTo((32 / 63) * 100)
  // o que passa das bordas do quadro é cortado
  expect(faixa('2025-12-02', '2026-03-02')).toEqual({ esquerda: 0, largura: 100 })
})

test('marcos de longo prazo dos dois vagões', () => {
  expect(MARCOS['vagao-01'].map(m => m.mes)).toEqual(['JAN 26', 'JAN 26', 'FEV 26', 'FEV 26', 'MAR 26', 'NOV 26', 'DEZ 26', 'JAN 27', 'FEV 27'])
  expect(MARCOS['vagao-02'].map(m => m.mes)).toEqual(['DEZ 25', 'JAN 26', 'MAR 26', 'AGO 26', 'SET 26'])
})

test('turnos: o 02 de 15/12 até a inversão; o 01 a partir de 12/01, sem fim de semana e feriado', () => {
  expect(plano('vagao-02').dias.slice(6, 10)).toEqual(['2025-12-23', '2025-12-26', '2025-12-29', '2025-12-30'])
  expect(plano('vagao-02').dias.at(-1)).toBe('2026-01-09')
  expect(plano('vagao-01').dias.slice(0, 2)).toEqual(['2026-01-12', '2026-01-13'])
  expect(plano('vagao-02').meta).toBe(12)
})
