import { expect, test } from 'vitest'
import { curvaFinanceira, indicadores, ont, producaoDiaria, projetarCenario, ritmoRecente } from '../dominio/controle'
import { progresso } from '../dominio/progresso'
import { chapasDoReport } from './cronograma'
import { CUSTOS, INDISPONIBILIDADE_DIA, MOBILIZACAO, PACOTES_CUSTO, cenarios } from './custos'
import { dadosDemo } from './demo'
import { HOJE_DEMO } from './hoje'

const { chapas } = dadosDemo()

test('a história da demo: 02 pronto, 01 em andamento', () => {
  expect(progresso(chapasDoReport('vagao-02'), chapas['vagao-02']).concluidas).toBe(176)
  const p1 = progresso(chapasDoReport('vagao-01'), chapas['vagao-01'])
  expect([p1.concluidas, p1.emAndamento]).toEqual([73, 3])
})

test('indicadores e cenários contam uma história coerente', () => {
  const total = ont(PACOTES_CUSTO, CUSTOS)
  const curva = curvaFinanceira(PACOTES_CUSTO, CUSTOS, chapas, MOBILIZACAO, HOJE_DEMO)
  const k = indicadores(curva, total, HOJE_DEMO)
  const ritmo = ritmoRecente(producaoDiaria(PACOTES_CUSTO, chapas, MOBILIZACAO, HOJE_DEMO), HOJE_DEMO)
  const r = cenarios(ritmo).map(c => projetarCenario(c, PACOTES_CUSTO, CUSTOS, chapas, k.cr, HOJE_DEMO, INDISPONIBILIDADE_DIA)!)
  console.log({ total, ...k, ritmo }, r.map(x => [x.cenario.id, x.fimPacote, x.termino, x.atraso, Math.round(x.ent), Math.round(x.custoTotal)]))
  // atrasado e acima do custo, mas sem drama
  expect(k.idp).toBeGreaterThan(0.85); expect(k.idp).toBeLessThan(1)
  expect(k.idc).toBeGreaterThan(0.85); expect(k.idc).toBeLessThan(1)
  // só o reforço devolve o prazo, e é o de menor custo total
  const [atual, meta, reforco] = r
  expect(atual.atraso).toBeGreaterThan(0)
  expect(meta.atraso).toBeGreaterThan(0)
  expect(reforco.atraso).toBeLessThanOrEqual(0)
  expect(reforco.custoTotal).toBeLessThan(Math.min(atual.custoTotal, meta.custoTotal))
})
