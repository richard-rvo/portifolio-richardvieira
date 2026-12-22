/** Registro de riscos FICTÍCIO da demo. Probabilidade e impacto de 1 (baixo) a 3 (alto). */
export interface Risco {
  id: string
  risco: string
  tipo: 'ameaça' | 'oportunidade'
  probabilidade: 1 | 2 | 3
  impacto: 1 | 2 | 3
  resposta: string
  dono: string
  status: 'aberto' | 'em tratamento' | 'fechado'
}

export const RISCOS: Risco[] = [
  {
    id: 'R01', tipo: 'ameaça', probabilidade: 2, impacto: 3, status: 'em tratamento', dono: 'Suprimentos',
    risco: 'Chapas da comporta 03 chegarem depois de 29/01 e travarem o P2',
    resposta: 'Diligenciamento semanal com o fornecedor; inspeção de fábrica em 22/01; plano B de fabricação local.',
  },
  {
    id: 'R02', tipo: 'ameaça', probabilidade: 3, impacto: 2, status: 'em tratamento', dono: 'Execução',
    risco: 'Chuva no pátio interromper a solda (janeiro é período chuvoso)',
    resposta: 'Tenda móvel no ponto de solda; antecipar os serviços internos da galeria nos dias de chuva.',
  },
  {
    id: 'R03', tipo: 'ameaça', probabilidade: 2, impacto: 3, status: 'aberto', dono: 'Planejamento',
    risco: 'Emergência na operação exigir o guindaste ou o retorno do vagão antes do fim',
    resposta: 'Guindaste reserva em contrato de diária; janela de inversão pré-acordada com a operação.',
  },
  {
    id: 'R04', tipo: 'ameaça', probabilidade: 2, impacto: 2, status: 'em tratamento', dono: 'Qualidade',
    risco: 'Retrabalho por solda reprovada no ensaio de líquido penetrante (LP)',
    resposta: 'LP em 100% das 20 primeiras chapas do vagão; requalificar o soldador com reprovação.',
  },
  {
    id: 'R05', tipo: 'ameaça', probabilidade: 1, impacto: 3, status: 'aberto', dono: 'SSMA',
    risco: 'Trabalho a quente perto de resíduo de coque: princípio de incêndio',
    resposta: 'PT com vigia de fogo, limpeza do fundo antes da solda e extintores no ponto de trabalho.',
  },
  {
    id: 'R06', tipo: 'oportunidade', probabilidade: 2, impacto: 2, status: 'aberto', dono: 'Planejamento',
    risco: 'Fazer galeria (P3) em paralelo ao fundo com a equipe de montagem ociosa',
    resposta: 'Avaliar interferência de área com a execução; se liberar, antecipa 2 dias do término.',
  },
]
