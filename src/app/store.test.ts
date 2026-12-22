import { expect, test } from 'vitest'
import config from '../../vite.config'
import { DADOS_VAZIOS } from '../dominio/dados'
import { useApp } from './store'

const st = () => useApp.getState()
const fila = () => JSON.parse(localStorage.getItem('demo-vagao:v1:fila') ?? '[]')

test('a demo abre com os dados fictícios e volta a eles', () => {
  expect(Object.keys(st().dados.chapas['vagao-02'])).toHaveLength(176)
  useApp.setState({ dados: DADOS_VAZIOS })
  localStorage.setItem('demo-vagao:v1:dados', JSON.stringify(DADOS_VAZIOS))
  st().restaurarDemo()
  expect(Object.keys(st().dados.chapas['vagao-02'])).toHaveLength(176)
  expect(localStorage.getItem('demo-vagao:v1:dados')).toBeNull()
  // os testes seguintes partem de dados vazios
  useApp.setState({ dados: DADOS_VAZIOS })
})

test('porta fixa: sem trocar de origem (o que esconderia os dados salvos)', () => {
  const c = config as { server?: { port?: number; strictPort?: boolean }; preview?: { port?: number; strictPort?: boolean } }
  expect(c.server).toMatchObject({ port: 5173, strictPort: true })
  expect(c.preview).toMatchObject({ port: 4173, strictPort: true })
})

test('marcar salva local e enfileira, por vagão', () => {
  st().trocarVagao('vagao-02')
  st().definirStatus('FUNDO-02-L2-C05', 'substituida')
  expect(st().dados.chapas['vagao-02']['FUNDO-02-L2-C05'].status).toBe('substituida')
  expect(st().dados.chapas['vagao-01']?.['FUNDO-02-L2-C05']).toBeUndefined()
  expect(JSON.parse(localStorage.getItem('demo-vagao:v1:dados')!).chapas['vagao-02']['FUNDO-02-L2-C05'].status).toBe('substituida')
  expect(fila()).toHaveLength(1)
})

test('diário guarda planejado e texto sem apagar um ao outro', () => {
  st().definirDia('2025-12-16', { desvio: 'Chuva' })
  st().definirDia('2025-12-16', { planejado: 8 })
  expect(st().dados.diario['vagao-02']['2025-12-16']).toEqual({ planejado: 8, desvio: 'Chuva' })
})

test('textos são cortados em 500 caracteres (limite da planilha)', () => {
  st().definirDia('2025-12-17', { desvio: 'a'.repeat(600) })
  st().definirObs('FUNDO-02-L2-C05', 'b'.repeat(600))
  expect(st().dados.diario['vagao-02']['2025-12-17'].desvio).toHaveLength(500)
  expect(st().dados.chapas['vagao-02']['FUNDO-02-L2-C05'].obs).toHaveLength(500)
})

test('toggle do 3D', () => {
  st().verVagao('vagao-01')
  expect([st().vagaoId, st().nav.nivel]).toEqual(['vagao-01', 'carro'])
  st().verVagao('vagao-02')
  expect([st().vagaoId, st().nav.nivel]).toEqual(['vagao-02', 'carro'])
  st().enviar({ tipo: 'irPara', secaoId: 'FUNDO-01' })
  st().verVagao('vagao-02')
  expect(st().nav).toEqual({ nivel: 'carro', secaoId: null })
  st().verVagao('ambos')
  expect(st().nav.nivel).toBe('geral')
})

test('endereços', () => {
  st().irPagina('timeline')
  expect(location.hash).toBe('#/timeline')
  st().irPagina('modelo') // página inicial: o endereço fica só o do site
  expect(location.hash).toBe('')
  st().irPagina('report')
  expect(location.hash).toBe(`#/${st().vagaoId}/report`)
})

test('outra aba salvou: esta recarrega em vez de sobrescrever', () => {
  const novo = JSON.stringify({ chapas: { 'vagao-01': { 'COMPORTA-03-L1-C01': { status: 'concluida', data: '2025-12-09', obs: '' } } }, diario: {} })
  localStorage.setItem('demo-vagao:v1:dados', novo)
  window.dispatchEvent(new StorageEvent('storage', { key: 'demo-vagao:v1:dados', newValue: novo }))
  expect(st().dados.chapas['vagao-01']['COMPORTA-03-L1-C01'].status).toBe('concluida')
})

test('chapa marcada recebe o dia do registro, não o de hoje', () => {
  st().trocarVagao('vagao-01')
  st().definirDiaRegistro('2025-12-17')
  st().definirStatus('FUNDO-01-L1-C01', 'concluida')
  expect(st().dados.chapas['vagao-01']['FUNDO-01-L1-C01'].data).toBe('2025-12-17')
  st().definirDiaRegistro('2025-12-18')
  st().definirStatus('FUNDO-01-L1-C01', 'substituida')
  expect(st().dados.chapas['vagao-01']['FUNDO-01-L1-C01'].data).toBe('2025-12-17')
})

test('registro do dia: criar, mudar o dia e apagar', () => {
  const novo = { dia: '2025-12-15', vagaoId: 'vagao-01', chapas: ['FUNDO-01-L1-C01', 'FUNDO-01-L1-C02'], texto: ' Parada ' }
  st().salvarRegistro(null, novo)
  expect(['FUNDO-01-L1-C01', 'FUNDO-01-L1-C02'].map(id => st().dados.chapas['vagao-01'][id].data)).toEqual(['2025-12-15', '2025-12-15'])
  expect(st().dados.diario['vagao-01']['2025-12-15'].desvio).toBe('Parada')
  const antes = { ...novo, texto: 'Parada' }
  st().salvarRegistro(antes, { ...antes, dia: '2025-12-16' })
  expect(st().dados.chapas['vagao-01']['FUNDO-01-L1-C01'].data).toBe('2025-12-16')
  expect(st().dados.diario['vagao-01']['2025-12-15'].desvio).toBe('')
  st().salvarRegistro({ ...antes, dia: '2025-12-16' }, null)
  expect(st().dados.chapas['vagao-01']['FUNDO-01-L1-C01'].status).toBe('pendente')
  expect(st().dados.diario['vagao-01']['2025-12-16'].desvio).toBe('')
  st().definirDia('2025-12-16', { desvio: 'Emergência' }, 'vagao-01')
  expect(st().dados.diario['vagao-01']['2025-12-16'].desvio).toBe('Emergência')
})

test('endereço do registro', () => {
  st().irPagina('registro')
  expect(location.hash).toBe('#/registro')
})

test('bloqueado: nada é gravado e o painel da senha abre; liberar volta a gravar', async () => {
  useApp.setState({ senha: null })
  const antes = fila().length
  st().definirStatus('FUNDO-02-L2-C06', 'substituida')
  expect(st().dados.chapas[st().vagaoId]?.['FUNDO-02-L2-C06']).toBeUndefined()
  expect(fila()).toHaveLength(antes)
  expect(st().pedirSenha).toBe(true)
  expect(st().salvarRegistro(null, { dia: '2025-12-17', vagaoId: 'vagao-02', chapas: [], texto: 'x' })).toBe(false)
  expect(await st().liberar('   ')).toBe('Digite a senha.')
  expect(await st().liberar('abc')).toBeNull() // sem planilha configurada, não há o que conferir
  expect(st()).toMatchObject({ senha: 'abc', pedirSenha: false })
  st().definirStatus('FUNDO-02-L2-C06', 'substituida')
  expect(st().dados.chapas[st().vagaoId]['FUNDO-02-L2-C06'].status).toBe('substituida')
  st().bloquear()
  expect(st().senha).toBe('') // sem planilha, nada a proteger
})
