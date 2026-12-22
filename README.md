<h1>Richard Vieira · Planejamento e controle de paradas industriais</h1>

Portfólio com uma demo navegável de planejamento e controle de uma parada de manutenção: o
acompanhamento físico-financeiro do reparo de dois vagões, com modelo 3D, curva S física e
financeira, valor agregado, forecast por cenário e registro de riscos.

**[Abrir o portfólio](https://richard-rvo.github.io/)** · **[Ir direto para a demo](https://richard-rvo.github.io/demo/)**

> [!IMPORTANT]
> Projeto pessoal. A demo usa **datas, quantidades, custos e ocorrências fictícios**, criados
> para esta apresentação, e não contém nem representa dados, documentos ou sistemas de nenhuma
> empresa. O modelo 3D é ilustrativo e não serve para fabricação nem para decisões de manutenção.

![Controle físico-financeiro da demo](public/capturas/controle.png)

## O cenário

Um cenário fictício de parada: dois vagões precisam ter as chapas de desgaste reparadas, mas só um
pode sair de operação por vez. O reparo é dividido em pacotes, com meta diária de chapas e desvios
registrados dia a dia. Cada chapa marcada como concluída alimenta o report, a curva S, o diário de
desvios e o PDF, sem consolidação manual. Por cima disso há a camada financeira: orçamento por
pacote, valor agregado, cenários e riscos.

A demo é um retrato congelado em **20/01/2026**: o Vagão 02 terminou o fundo um dia depois do
publicado e o Vagão 01 está atrás da linha de base. A tela de controle mostra qual cenário devolve o
prazo, e quanto custa.

## Telas

| Tela | Endereço | O que mostra |
|---|---|---|
| 3D | `demo/` | Os dois vagões com as chapas coloridas pelo status; dá para marcar chapas |
| Controle físico-financeiro | `demo/#/controle` | IDP, IDC, curva S financeira (VP, VA, CR), produtividade contra a meta, cenários com recomendação, custos não previstos e riscos |
| Report físico | `demo/#/vagao-01/report` | Situação, avanço por pacote, curva S física e diário de desvios de cada vagão |
| Chapas por dia | `demo/#/registro` | O que foi feito em cada dia e o que houve |
| Timeline | `demo/#/timeline` | Gantt com previsto e realizado de cada pacote e marcos de longo prazo |

O que você marcar fica só no seu navegador. O botão de restaurar, no pé da barra lateral, volta aos
dados originais da demo.

## Como os números são calculados

- **Físico:** o previsto é o cronograma publicado (cada pacote reparte as chapas pelos dias úteis
  dele); o real vem da data de conclusão de cada chapa. O desvio é medido em pontos percentuais.
- **Financeiro:** cada pacote tem orçamento próprio, com custo direto por chapa e indireto por dia útil
  planejado. VP cresce com os dias úteis decorridos; VA, com as chapas concluídas; CR soma medição,
  indireto dos dias mobilizados e custos não previstos. IDP = VA/VP, IDC = VA/CR, ENT = ONT/IDC.
- **Cenários:** o ritmo de cada cenário vale para o pacote em execução; os seguintes mantêm a duração
  planejada. A recomendação é o cenário de menor custo total, contando a indisponibilidade do vagão.

As regras ficam em funções puras ([`src/dominio/`](src/dominio/)), cobertas por testes. Os valores
fictícios ficam em [`src/dados/custos.ts`](src/dados/custos.ts), [`src/dados/riscos.ts`](src/dados/riscos.ts)
e [`src/dados/demo.ts`](src/dados/demo.ts).

## Rodando

Requer **Node 20.19+ ou 22.12+**.

```bash
npm install
npm run dev        # http://localhost:5173 (portfólio) e /demo/
```

| Comando | O que faz |
|---|---|
| `npm test` | Testes (Vitest) |
| `npm run lint` | Lint (oxlint) |
| `npm run build` | Checagem de tipos e build em `dist/` |

A cada push na `main`, [o workflow](.github/workflows/pages.yml) testa e publica no GitHub Pages.

## Organização

```
index.html          o portfólio (apresentação)
demo/index.html     a demo
src/
├── portfolio/      script e estilo do portfólio (a curva da abertura usa os dados da demo)
├── app/            estado (Zustand)
├── dominio/        regras puras: avanço físico, valor agregado, cenários, fila de gravação
├── dados/          cronograma, custos, riscos, dados da demo, seções e layout das chapas
├── cena/           cena 3D (React Three Fiber)
└── ui/             páginas: report, controle, registro, timeline, PDF
```

Feito com React, TypeScript, Three.js (React Three Fiber), Zustand e Vite.
