import { useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitImpl } from 'three-stdlib'
import { SECOES } from '../dados/secoes'
import type { Nav } from '../dominio/navegacao'
import type { Secao } from '../dominio/tipos'
import { todos, type MateriaisSecao } from './materiais'
import { explodir } from './animacoes'
import { centroLocal } from './SecaoMalha'
import { limites } from '../dados/layout'
import { CARRO } from '../dados/estrutura'
import { VAGOES } from '../dados/vagoes'

export const reduzMovimento = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

let transicao: gsap.core.Timeline | null = null
let secaoAberta: string | null = null
/** Seção atualmente aberta (chapas dela repousam em z = Z_ABERTA). */
export const secaoAbertaAgora = () => secaoAberta
export const Z_ABERTA = 0.1
/** Cliques são ignorados enquanto a câmera se move (evita pular níveis com cliques repetidos). */
export const emTransicao = () => transicao !== null

// geral: os dois vagões lado a lado (trilhos em z = ±3,5), mirando o meio deles.
// carro: relativa ao centro do vagão aberto (somada ao z dele).
export const VISTA_GERAL = { pos: new THREE.Vector3(19, 13.5, 25), alvo: new THREE.Vector3(0, 0.6, 0) }
const VISTA_CARRO = { pos: new THREE.Vector3(10, 8.5, 15), alvo: new THREE.Vector3(0, 1.1, 0) }

/** Abaixo desta proporção (largura/altura) a tela é "em pé", como um celular na vertical. */
export const RETRATO = 1.2
/** Tela de celular: em pé, ou deitada com pouca altura (as vistas são reenquadradas para caber). */
export type Tela = 'ampla' | 'retrato' | 'baixa'
export const tipoDeTela = (largura: number, altura: number): Tela =>
  largura / Math.max(1, altura) < RETRATO ? 'retrato' : altura < 500 ? 'baixa' : 'ampla'
// em pé, a câmera olha mais ao longo dos trilhos: o comprimento dos vagões vai para a profundidade
const DIR_RETRATO = new THREE.Vector3(1, 0.95, 0.26).normalize()
// deitado e baixo, um vagão só: mais de lado, para o comprimento dele ocupar a largura da tela
const DIR_BAIXA_CARRO = new THREE.Vector3(0.45, 0.8, 1).normalize()
const MEIO_C = CARRO.comprimento / 2, MEIO_L = CARRO.largura / 2
const zs = VAGOES.map(v => v.z)
// o que precisa caber: os dois vagões (com as etiquetas por cima) ou um só
const CAIXA_GERAL = new THREE.Box3(new THREE.Vector3(-MEIO_C, -1, Math.min(...zs) - MEIO_L), new THREE.Vector3(MEIO_C, CARRO.altura + 1.3, Math.max(...zs) + MEIO_L))
const CAIXA_CARRO = new THREE.Box3(new THREE.Vector3(-MEIO_C, -1, -MEIO_L), new THREE.Vector3(MEIO_C, CARRO.altura + 0.4, MEIO_L))
// folga para colunas, rodas e etiquetas que passam um pouco das medidas do carro
CAIXA_GERAL.expandByScalar(0.6)
CAIXA_CARRO.expandByScalar(0.6)

const provisoria = new THREE.PerspectiveCamera()
const canto = new THREE.Vector3()
/**
 * Distância, na direção `dir` a partir de `alvo`, em que a caixa inteira cabe na tela. Em cima
 * sobra espaço para os controles que ficam sobre a cena (no celular, duas linhas).
 */
function distanciaQueCabe(dir: THREE.Vector3, alvo: THREE.Vector3, caixa: THREE.Box3, cam: THREE.PerspectiveCamera) {
  provisoria.fov = cam.fov
  provisoria.aspect = cam.aspect
  provisoria.updateProjectionMatrix()
  const cabe = (d: number) => {
    provisoria.position.copy(alvo).addScaledVector(dir, d)
    provisoria.lookAt(alvo)
    provisoria.updateMatrixWorld()
    for (let i = 0; i < 8; i++) {
      canto.set(i & 1 ? caixa.max.x : caixa.min.x, i & 2 ? caixa.max.y : caixa.min.y, i & 4 ? caixa.max.z : caixa.min.z).project(provisoria)
      if (canto.z > 1 || Math.abs(canto.x) > 0.94 || canto.y > 0.6 || canto.y < -0.94) return false
    }
    return true
  }
  let [perto, longe] = [2, 120]
  for (let i = 0; i < 24; i++) {
    const meio = (perto + longe) / 2
    if (cabe(meio)) longe = meio
    else perto = meio
  }
  return longe
}

/**
 * Vista geral ou de um vagão. Na tela ampla, a vista desenhada; no celular, enquadrada para a
 * caixa caber inteira (em pé, também com outro ângulo).
 */
export function vistaQueCabe(base: { pos: THREE.Vector3; alvo: THREE.Vector3 }, caixa: THREE.Box3, cam: THREE.PerspectiveCamera, tela: Tela, dirBaixa?: THREE.Vector3) {
  if (tela === 'ampla') return { pos: base.pos.clone(), alvo: base.alvo.clone() }
  const alvo = caixa.getCenter(new THREE.Vector3())
  const dir = tela === 'retrato' ? DIR_RETRATO : dirBaixa ?? base.pos.clone().sub(base.alvo).normalize()
  return { pos: alvo.clone().addScaledVector(dir, distanciaQueCabe(dir, alvo, caixa, cam)), alvo }
}

function dimensoes(s: Secao) {
  const b = limites(s)
  return { larg: b.x1 - b.x0, alt: b.y1 - b.y0 }
}

/** Centro e normal (para fora) da seção no sistema do carro (some o z do vagão para a cena). */
export function quadroSecao(s: Secao) {
  const o = new THREE.Object3D()
  o.position.set(...s.transform.pos)
  o.rotation.set(...s.transform.rot)
  o.updateMatrixWorld()
  return { centro: o.localToWorld(centroLocal(s)), normal: new THREE.Vector3(0, 0, 1).applyQuaternion(o.quaternion) }
}

function vistaSecao(s: Secao, cam: THREE.PerspectiveCamera, z: number) {
  const { centro, normal } = quadroSecao(s)
  centro.z += z
  const { larg, alt } = dimensoes(s)
  const tf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
  const d = Math.max(alt / 2 / tf, larg / 2 / (tf * cam.aspect)) * 1.18 + 0.6
  const pos = centro.clone().addScaledVector(normal, d)
  // pontas: olhar de cima, por dentro do carro, para a rampa não cobrir o corte das chapas
  if (s.grupo === 'lados') pos.y += d * 0.55
  return { pos, alvo: centro }
}

/** `z`: posição do vagão aberto na cena (dados/vagoes.ts). */
export function useCamera(nav: Nav, z: number) {
  const camera = useThree(s => s.camera) as THREE.PerspectiveCamera
  const controls = useThree(s => s.controls) as unknown as OrbitImpl | null
  const scene = useThree(s => s.scene)
  // virar o celular troca o enquadramento (a câmera refaz a vista ao mudar o tipo de tela)
  const tela = useThree(s => tipoDeTela(s.size.width, s.size.height))
  const aberta = useRef<string | null>(null)

  useEffect(() => {
    if (!controls) return
    const reduz = reduzMovimento()
    const dur = (x: number) => (reduz ? 0.2 : x)
    const secao = nav.nivel === 'secao' ? SECOES.find(s => s.id === nav.secaoId) ?? null : null
    const desloca = new THREE.Vector3(0, 0, z)
    const v = secao ? vistaSecao(secao, camera, z)
      : nav.nivel === 'carro' ? vistaQueCabe({ pos: VISTA_CARRO.pos.clone().add(desloca), alvo: VISTA_CARRO.alvo.clone().add(desloca) }, CAIXA_CARRO.clone().translate(desloca), camera, tela, DIR_BAIXA_CARRO)
      : vistaQueCabe(VISTA_GERAL, CAIXA_GERAL, camera, tela)
    transicao?.kill()
    controls.autoRotate = false
    controls.enabled = false
    const tl = gsap.timeline({
      onComplete: () => {
        transicao = null
        controls.enabled = true
        // no celular o giro automático tiraria os vagões do quadro
        controls.autoRotate = nav.nivel === 'geral' && !reduz && tela === 'ampla'
      },
    })
    transicao = tl
    tl.to(camera.position, { x: v.pos.x, y: v.pos.y, z: v.pos.z, duration: dur(1.1), ease: 'power2.inOut' }, 0)
      .to(controls.target, { x: v.alvo.x, y: v.alvo.y, z: v.alvo.z, duration: dur(1.1), ease: 'power2.inOut', onUpdate: () => controls.update() }, 0)

    // esmaecer as outras seções e a estrutura
    scene.traverse(o => {
      const mats = o.userData.mats as MateriaisSecao | undefined
      if (mats) todos(mats).forEach(m => gsap.to(m, { opacity: !secao || o.name === secao.id ? 1 : 0.07, duration: dur(0.5), overwrite: true }))
      if (o.userData.estrutura) {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial
        gsap.to(m, { opacity: !secao ? 1 : o.userData.junto?.includes(secao.id) ? 0.55 : 0.08, duration: dur(0.5), overwrite: true })
      }
    })

    // separar as juntas da seção aberta; fechar a anterior
    const abrirFechar = (id: string, z: number, stagger: number) => {
      const g = scene.getObjectByName(id)
      if (!g) return
      explodir(g.children.filter(c => c.userData.chapaId).map(c => c.position), z, dur(0.45), reduz ? 0 : stagger)
    }
    if (aberta.current && aberta.current !== secao?.id) abrirFechar(aberta.current, 0, 0)
    if (secao && aberta.current !== secao.id) abrirFechar(secao.id, Z_ABERTA, 0.004)
    aberta.current = secao?.id ?? null
    secaoAberta = aberta.current
  }, [nav, z, camera, controls, scene, tela])
}
