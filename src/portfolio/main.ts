import { CUSTOS, MOBILIZACAO, PACOTES_CUSTO } from '../dados/custos'
import { dadosDemo } from '../dados/demo'
import { HOJE_DEMO } from '../dados/hoje'
import { curvaFinanceira, indicadores, ont } from '../dominio/controle'
import { dataBR, diaMes, indice, moeda } from '../ui/formatos'

/*
 * A curva da abertura sai dos mesmos dados e das mesmas funções da demo: o que aparece aqui é o
 * que o visitante encontra ao abrir o controle físico-financeiro.
 */
const curva = curvaFinanceira(PACOTES_CUSTO, CUSTOS, dadosDemo().chapas, MOBILIZACAO, HOJE_DEMO)
const k = indicadores(curva, ont(PACOTES_CUSTO, CUSTOS), HOJE_DEMO)

const figura = document.getElementById('curva-abertura')!
for (const el of figura.querySelectorAll<HTMLElement>('[data-k]')) {
  el.textContent = el.dataset.k === 'idp' ? indice(k.idp) : el.dataset.k === 'idc' ? indice(k.idc) : dataBR(HOJE_DEMO)
}

const W = 560, H = 340, E = 8, D = 120, T = 18, B = 30
const DIA = 86_400_000
const t = (iso: string) => Date.parse(iso) / DIA
const t0 = t(curva[0].dia), vao = t(curva.at(-1)!.dia) - t0
const topo = Math.max(...curva.map(p => Math.max(p.vp, p.cr ?? 0))) * 1.04
const x = (dia: string) => E + ((t(dia) - t0) / vao) * (W - E - D)
const y = (v: number) => T + (H - T - B) * (1 - v / topo)
const caminho = (campo: 'vp' | 'va' | 'cr') => curva
  .flatMap(p => (p[campo] === null ? [] : [[x(p.dia), y(p[campo]!)]]))
  .map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('')

const hoje = curva.findLast(p => p.dia <= HOJE_DEMO)!
const fim = curva.at(-1)!
const svg = figura.querySelector('svg')!
const ns = 'http://www.w3.org/2000/svg'
const add = (tag: string, attrs: Record<string, string | number>, texto?: string) => {
  const el = document.createElementNS(ns, tag)
  for (const [a, v] of Object.entries(attrs)) el.setAttribute(a, String(v))
  if (texto) el.textContent = texto
  svg.appendChild(el)
  return el
}

add('line', { class: 'base', x1: E, x2: W - D, y1: H - B, y2: H - B })
for (const dia of [curva[0].dia, HOJE_DEMO, fim.dia]) add('text', { class: 'eixo', x: x(dia), y: H - 8, 'text-anchor': dia === curva[0].dia ? 'start' : 'middle' }, diaMes(dia))
add('line', { class: 'hoje', x1: x(HOJE_DEMO), x2: x(HOJE_DEMO), y1: T, y2: H - B })
add('path', { class: 'linha vp', d: caminho('vp'), pathLength: 1 })
add('path', { class: 'linha cr', d: caminho('cr'), pathLength: 1 })
add('path', { class: 'linha va', d: caminho('va'), pathLength: 1 })
add('circle', { class: 'ponto cr', cx: x(hoje.dia), cy: y(hoje.cr!), r: 5 })
add('circle', { class: 'ponto va', cx: x(hoje.dia), cy: y(hoje.va!), r: 5 })
// rótulos no fim de cada linha, sem legenda separada
const rotulo = (classe: string, px: number, py: number, nome: string, valor: number) => {
  const g = add('text', { class: `rotulo ${classe}`, x: px + 10, y: py + 4 })
  const a = document.createElementNS(ns, 'tspan'); a.textContent = nome; g.appendChild(a)
  const b = document.createElementNS(ns, 'tspan'); b.setAttribute('class', 'valor'); b.setAttribute('x', String(px + 10)); b.setAttribute('dy', '16'); b.textContent = moeda(valor); g.appendChild(b)
}
rotulo('vp', x(fim.dia), y(fim.vp) - 6, 'Planejado (VP)', fim.vp)
rotulo('cr', x(hoje.dia), y(hoje.cr!) - 12, 'Custo real (CR)', hoje.cr!)
rotulo('va', x(hoje.dia), y(hoje.va!) + 10, 'Agregado (VA)', hoje.va!)

requestAnimationFrame(() => figura.classList.add('desenhar'))
