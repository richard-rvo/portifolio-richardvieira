import type { ReactNode } from 'react'
import { useApp, type Pagina, type Sync } from '../app/store'

/** Ícones de traço, 24×24. */
const ICONES = {
  report: <path d="M4 4v16h16M7.5 15l3.5-4 3 2.5 4.5-6" />,
  modelo: <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />,
  timeline: <path d="M4 6h9M9 12h11M6 18h9" />,
  registro: <path d="M5 5h14v15H5zM5 9.5h14M9 3v4m6-4v4M9.5 14.5l2 2 3.5-3.5" />,
  pdf: <path d="M13 3H6v18h12V8zm0 0v5h5M12 11v6m-2.5-2.5L12 17l2.5-2.5" />,
  cadeado: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3" />,
  aberto: <path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 016.9-.9" />,
  controle: <path d="M4 17a8 8 0 1116 0M12 17l4.5-5.5M4 21h16" />,
  restaurar: <path d="M4.5 12a7.5 7.5 0 107.5-7.5 7.5 7.5 0 00-5.6 2.5M5 3.5V7h3.5" />,
}

const PAGINAS: [Pagina, string][] = [['modelo', '3D'], ['report', 'Report físico'], ['controle', 'Controle físico-financeiro'], ['registro', 'Chapas por dia'], ['timeline', 'Timeline']]
const SITUACAO: Record<Sync, string> = {
  carregando: 'Carregando…', ok: 'Salvo na planilha', salvando: 'Salvando…',
  offline: 'Sem conexão', local: 'Só neste navegador', senha: 'Aguardando a senha',
}
const AUTOR = 'Desenvolvido por Richard Vieira'

/** Botão só com ícone; o nome aparece ao passar o mouse ou focar. */
export function BotaoMenu({ icone, nome, atual, onClick }: { icone: keyof typeof ICONES; nome: string; atual?: boolean; onClick(): void }) {
  return (
    <button type="button" data-nome={nome} aria-label={nome} aria-current={atual ? 'page' : undefined} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden>{ICONES[icone]}</svg>
    </button>
  )
}

/** Barra à esquerda (embaixo, no celular): marca, páginas, ações da página, gravação e autoria. */
export function Menu({ children }: { children?: ReactNode }) {
  const pagina = useApp(s => s.pagina)
  const sync = useApp(s => s.sync)
  const senha = useApp(s => s.senha)
  const irPagina = useApp.getState().irPagina
  return (
    <aside className="menu">
      <a className="marca" href="../" data-nome="Voltar ao portfólio">
        <img src="../favicon.svg" alt="Voltar ao portfólio" width={40} height={40} />
      </a>
      <span className="selo-demo" data-nome="Demo com dados fictícios" tabIndex={0}>Demo</span>
      <nav aria-label="Páginas">
        {PAGINAS.map(([p, nome]) => <BotaoMenu key={p} icone={p} nome={nome} atual={pagina === p} onClick={() => irPagina(p)} />)}
      </nav>
      {children && <div className="menu-acoes">{children}</div>}
      <div className="menu-pe">
        {senha !== '' && (
          <BotaoMenu icone={senha === null ? 'cadeado' : 'aberto'} nome={senha === null ? 'Edição bloqueada: liberar com a senha' : 'Edição liberada: bloquear'}
            onClick={senha === null ? useApp.getState().abrirSenha : useApp.getState().bloquear} />
        )}
        <span className={`sync sync-${sync}`} role="status" data-nome={SITUACAO[sync]} tabIndex={0}>
          <span className={sync === 'offline' ? 'alerta' : 'sr'}>{sync === 'offline' ? 'Offline' : SITUACAO[sync]}</span>
        </span>
        <BotaoMenu icone="restaurar" nome="Restaurar os dados da demo" onClick={useApp.getState().restaurarDemo} />
        <span className="autor" data-nome={AUTOR} aria-label={AUTOR} role="img" tabIndex={0}>RV</span>
      </div>
    </aside>
  )
}
