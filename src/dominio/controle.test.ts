import { describe, expect, test } from 'vitest'
import { concluidasAte, curvaFinanceira, indicadores, ont, orcamento, producaoDiaria, projetarCenario, ritmoRecente, type Cenario, type Custos, type PacoteCusto } from './controle'
import type { Marcas } from './avanco'

// dois pacotes de 4 chapas, um depois do outro: seg–ter e qua–qui
const A: PacoteCusto = { id: 'A', vagaoId: 'v', inicio: '2026-03-02', fim: '2026-03-03', ids: ['a1', 'a2', 'a3', 'a4'], custoChapa: 100, custoChapaReal: 120 }
const B: PacoteCusto = { id: 'B', vagaoId: 'v', inicio: '2026-03-04', fim: '2026-03-05', ids: ['b1', 'b2', 'b3', 'b4'], custoChapa: 200, custoChapaReal: 200 }
const C: Custos = { indiretoDia: 50, indiretoDiaReal: 60, extras: [{ dia: '2026-03-03', valor: 30, texto: 'extra' }] }
const feita = (data: string) => ({ status: 'concluida' as const, data, obs: '' })
const marcas: Record<string, Marcas> = { v: { a1: feita('2026-03-02'), a2: feita('2026-03-02'), a3: feita('2026-03-03'), a4: { status: 'em-andamento', data: null, obs: '' } } }

describe('orçamento', () => {
  test('direto por chapa mais indireto por dia útil planejado', () => {
    expect(orcamento(A, C)).toBe(4 * 100 + 2 * 50)
    expect(ont([A, B], C)).toBe(500 + 900)
  })
  test('concluídas até um dia', () => {
    expect(concluidasAte(A, marcas, '2026-03-02', '2026-03-03')).toBe(2)
    expect(concluidasAte(A, marcas, '2026-03-03', '2026-03-03')).toBe(3)
  })
})

describe('curva financeira', () => {
  const curva = curvaFinanceira([B, A], C, marcas, '2026-03-02', '2026-03-03')
  test('começa zerada no dia útil anterior e vai até o fim do cronograma', () => {
    expect(curva.map(p => p.dia)).toEqual(['2026-02-27', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'])
    expect(curva[0]).toEqual({ dia: '2026-02-27', vp: 0, va: 0, cr: 0 })
  })
  test('VP pelos dias decorridos, VA pelas chapas, CR com indireto e extras', () => {
    expect(curva[1]).toEqual({ dia: '2026-03-02', vp: 250, va: 250, cr: 2 * 120 + 60 })
    expect(curva[2]).toEqual({ dia: '2026-03-03', vp: 500, va: 375, cr: 3 * 120 + 2 * 60 + 30 })
    expect(curva[4]).toEqual({ dia: '2026-03-05', vp: 1400, va: null, cr: null })
  })
  test('IDP, IDC e ENT na data de hoje', () => {
    const k = indicadores(curva, 1400, '2026-03-03')
    expect(k.idp).toBeCloseTo(0.75)
    expect(k.idc).toBeCloseTo(375 / 510)
    expect(k.ent).toBeCloseTo(1400 / (375 / 510))
    expect(k.vnt).toBeCloseTo(1400 - k.ent)
  })
})

describe('produção e cenários', () => {
  test('chapas por dia e média móvel', () => {
    const p = producaoDiaria([A, B], marcas, '2026-03-02', '2026-03-03', 2)
    expect(p.map(d => [d.total, d.media])).toEqual([[2, null], [1, 1.5]])
    expect(ritmoRecente(p, '2026-03-03')).toBe(2)
  })
  test('o ritmo vale para o pacote em execução; os seguintes mantêm a duração', () => {
    const cen: Cenario = { id: 'x', nome: 'x', descricao: '', ritmo: 1, indiretoDia: 60, mobilizacao: 10 }
    const r = projetarCenario(cen, [A, B], C, marcas, 510, '2026-03-03', 1000)!
    expect(r.pacote).toBe('A')
    expect(r.faltam).toBe(1)
    expect(r.fimPacote).toBe('2026-03-04')
    expect(r.termino).toBe('2026-03-06')
    expect(r.atraso).toBe(1)
    expect(r.ent).toBe(510 + 120 + 4 * 200 + 60 + 2 * 60 + 10)
    expect(r.custoTotal).toBe(r.ent + 1000)
  })
  test('adiantado tem atraso negativo; nada a fazer, nenhum cenário', () => {
    const tudo: Record<string, Marcas> = { v: Object.fromEntries([...A.ids, ...B.ids].map(id => [id, feita('2026-03-02')])) }
    const cen: Cenario = { id: 'x', nome: 'x', descricao: '', ritmo: 10, indiretoDia: 0, mobilizacao: 0 }
    expect(projetarCenario(cen, [A, B], C, tudo, 0, '2026-03-02', 0)).toBeNull()
    const quase: Record<string, Marcas> = { v: { ...tudo.v, b4: { status: 'pendente', data: null, obs: '' } } }
    expect(projetarCenario(cen, [A, B], C, quase, 0, '2026-03-02', 0)!.atraso).toBe(-2)
  })
})
