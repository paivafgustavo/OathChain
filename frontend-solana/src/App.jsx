import { useEffect, useState } from "react";
import { useDados } from "./useDados";
import { Aviso } from "./componentes";
import { abreviar } from "./oathchain";
import { SOLANA_PROGRAM_ID, SOLANA_CLUSTER } from "./solana/config";
import { explorador } from "./solana/cliente";
import Explorar from "./paginas/Explorar";
import Registrar from "./paginas/Registrar";
import Registro from "./paginas/Registro";
import Participar from "./paginas/Participar";
import { Sala } from "./paginas/Assuntos";
import Inicio from "./paginas/Inicio";
import { useRolagemSuave, irAoTopo } from "./rolagem";
import { useMovimentoReduzido } from "./movimento";

// The current page comes from the hash (#explore/map, #registro/3, #assunto/Economy...)
function useRota() {
  const ler = () => {
    const [primeira, ...resto] = window.location.hash.slice(1).split("/");
    return { rota: primeira || "inicio", param: decodeURIComponent(resto.join("/")) };
  };
  const [r, setR] = useState(ler);
  useEffect(() => {
    const aoMudar = () => {
      setR(ler());
      irAoTopo();
    };
    window.addEventListener("hashchange", aoMudar);
    return () => window.removeEventListener("hashchange", aoMudar);
  }, []);
  return r;
}

const MENU = [
  ["inicio", "Home"],
  ["explorar", "Explore"],
  ["participar", "Get involved"],
];
// Menu icons: only visible on mobile, where the menu becomes a bottom bar
const ICONE = {
  inicio: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />,
  explorar: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
  participar: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><path d="M15.5 5.6a3.2 3.2 0 0 1 0 5.8M17.5 14.4c1.6.7 2.7 2.3 3 4.6" /></>,
};
const ABA_ANTIGA = { estante: "estante", mapa: "mapa", linha: "linha", assuntos: "estante", verificar: "lista" };
const SECAO = {
  explorar: "explorar", estante: "explorar", mapa: "explorar", linha: "explorar", assuntos: "explorar", verificar: "explorar",
  assunto: "explorar", registro: "explorar", registrar: "explorar",
  participar: "participar", revisores: "participar", revisor: "participar",
};

export default function App() {
  const d = useDados();
  const { rota, param } = useRota();
  useRolagemSuave(useMovimentoReduzido());
  const ativo = SECAO[rota] || "inicio";

  let pagina;
  if (rota === "explorar") pagina = <Explorar d={d} aba={param || "lista"} />;
  else if (ABA_ANTIGA[rota]) pagina = <Explorar d={d} aba={ABA_ANTIGA[rota]} q0={rota === "verificar" ? param : ""} />;
  else if (rota === "registrar") pagina = <Registrar d={d} texto0={param} />;
  else if (rota === "registro") pagina = <Registro d={d} id={param} />;
  else if (rota === "assunto") pagina = <Sala d={d} nome={param} />;
  else if (SECAO[rota] === "participar") pagina = <Participar d={d} />;
  else pagina = <Inicio d={d} />;
  const inicio = ativo === "inicio";

  return (
    <>
      <header className="topo">
        <div className="topo-in">
          <button className="marca" aria-label="OathChain, home page" onClick={() => { window.location.hash = "inicio"; }}>
            <img src="/logo-fundo-escuro.png" alt="OathChain" />
          </button>
          <nav className="menu" aria-label="Main">
            {MENU.map(([k, nome]) => (
              <button key={k} aria-current={ativo === k ? "page" : undefined} onClick={() => { window.location.hash = k; }}>
                <svg className="menu-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONE[k]}</svg>
                {nome}
              </button>
            ))}
          </nav>
          <span className="rede-sol" title={`This site runs on Solana ${SOLANA_CLUSTER}`}>Solana {SOLANA_CLUSTER[0].toUpperCase() + SOLANA_CLUSTER.slice(1)}</span>
          {d.conta ? (
            <span className="carteira">
              <span className="wallet on" title={d.conta}>
                {abreviar(d.conta)}{d.saldo !== null && <small className="saldo">{d.saldo.toFixed(2)} SOL</small>}
              </span>
              <button className="wallet sair" onClick={d.desconectar} title="Disconnect wallet" aria-label="Disconnect wallet">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />
                </svg>
                <span className="sair-txt">Disconnect</span>
              </button>
            </span>
          ) : (
            <button className="wallet" onClick={d.conectar}>Connect Phantom</button>
          )}
        </div>
      </header>

      <main className={inicio ? "cheia" : undefined}>
        <div className="avisos" style={inicio ? { maxWidth: 1200, margin: "0 auto", padding: "0 20px" } : undefined}>
          {!d.enderecoValido && (
            <Aviso>
              The program address is missing. Deploy the program from Solana Playground and paste the Program ID in <code>src/solana/solana.json</code>.
            </Aviso>
          )}
          {d.enderecoValido && d.publicado === false && (
            <Aviso tipo="erro">
              There is no program with this Program ID on Solana {SOLANA_CLUSTER}. Deploy it from Solana Playground (same network) and paste the Program ID in <code>src/solana/solana.json</code>.
            </Aviso>
          )}
          {d.enderecoValido && d.publicado && !d.carregando && !d.inicializado && !d.erro && (
            <Aviso>
              The program is deployed but not initialized yet. Connect the admin wallet and open <a className="lk2" href="#participar">Get involved</a> to initialize it.
            </Aviso>
          )}
          {d.conta && d.saldo !== null && d.saldo < 0.01 && (
            <Aviso>
              Your wallet has no test SOL. Get some for free at <a className="lk2" href="https://faucet.solana.com" target="_blank" rel="noreferrer">faucet.solana.com</a> (choose {SOLANA_CLUSTER[0].toUpperCase() + SOLANA_CLUSTER.slice(1)}).
            </Aviso>
          )}
          {d.erro && <Aviso tipo="erro">{d.erro}</Aviso>}
        </div>
        {/* key changes on every page: React remounts and the entry transition plays again */}
        <section key={rota + "/" + param} className="pg on troca">{pagina}</section>
      </main>

      <footer className="rodape">
        <span>Academic prototype on Solana {SOLANA_CLUSTER}. Nothing here is an official ruling.</span>
        <span style={{ display: "flex", gap: 20 }}>
          {SOLANA_PROGRAM_ID && <a href={explorador("address", SOLANA_PROGRAM_ID, SOLANA_CLUSTER)} target="_blank" rel="noreferrer">Program on Solana Explorer</a>}
          <a href="https://github.com/paivafgustavo/OathChain" target="_blank" rel="noreferrer">Source code</a>
        </span>
      </footer>
    </>
  );
}
