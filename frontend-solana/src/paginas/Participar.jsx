// Get involved: how verification works, the reviewer dashboard, the reviewer list and (for the admin)
// program setup. On Solana, reviewers are added by the admin for now (test phase).
import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { ST } from "../dados";
import { Aviso, Ir, curto } from "../componentes";
import { abreviar, formatarDuracao, restante } from "../oathchain";
import { SOLANA_CLUSTER } from "../solana/config";
import { explorador } from "../solana/cliente";

const PASSOS = [
  ["1", "Record a claim", "Any Solana wallet can record a claim or a promise. It costs about 0.006 SOL of rent, a deposit held by the record account."],
  ["2", "The AI gives a provisional verdict", "Four agents debate it. The verdict, confidence and the report's hash are written to the record's account."],
  ["3", "Reviewers decide appeals", "Each reviewer votes openly with a justification and a source. More than 50% of reviewers sets the verdict."],
];
const valido = (x) => { try { new PublicKey(x); return true; } catch { return false; } };

export default function Participar({ d }) {
  const [msg, setMsg] = useState(null);
  const acao = (rotulo, fazer) => async () => {
    setMsg({ tipo: "", texto: rotulo + "… approve it in your wallet." });
    try {
      const sig = await fazer();
      setMsg({ tipo: "ok", texto: rotulo + ": done.", sig });
    } catch (e) {
      setMsg({ tipo: "erro", texto: rotulo + ": " + e.message });
    }
  };
  const aguardando = d.registros.filter((r) => r.estado === 1 && r.euPossoVotar && r.meuVoto === 0 && d.agora < r.fimVotacao);
  const eu = d.revisores.find((x) => x.quem === d.conta);

  return (
    <>
      <section className="part-topo">
        <p className="etq">Get involved</p>
        <h1>The AI proposes. People decide.</h1>
        <p className="mut">
          Every claim gets a fast provisional verdict from four AI agents. Anyone who disagrees can appeal, and then registered reviewers vote in the open.
          Disagreeing with the majority is never punished: a vote only needs a justification and a source.
        </p>
      </section>

      <ol className="part-passos">
        {PASSOS.map(([n, t, txt], i) => (
          <li key={n} className="card inclina" style={{ animationDelay: i * 90 + "ms" }}>
            <span className={"part-n" + (i === 2 ? " ok" : "")}>{n}</span>
            <h2>{t}</h2>
            <p className="mut">{txt}</p>
          </li>
        ))}
      </ol>

      {msg && (
        <Aviso tipo={msg.tipo}>
          {msg.texto}{" "}
          {msg.sig && <a className="lk2" href={explorador("tx", msg.sig, SOLANA_CLUSTER)} target="_blank" rel="noreferrer">See the transaction on Solana Explorer</a>}
        </Aviso>
      )}

      <div className="part-blocos">
        {d.enderecoValido && d.publicado && !d.carregando && !d.inicializado && <Inicializar d={d} acao={acao} />}

        <div className="rvg">
          <div className="card">
            <small>Reviewer dashboard</small>
            {d.euSouRevisor ? (
              <>
                <h3 style={{ font: "600 30px Sora,sans-serif", margin: "4px 0 8px" }}>{abreviar(d.conta)}</h3>
                <span className="tag">Registered reviewer · wallet connected</span>
                <div className="rvs">
                  <div><div className="stat">{eu ? eu.votos : "…"}</div><small>votes cast</small></div>
                  <div><div className="stat">{aguardando.length}</div><small>waiting for your vote</small></div>
                </div>
                <h3>Waiting for your vote</h3>
                {aguardando.length === 0 && <p className="mut" style={{ fontSize: 14 }}>No record is waiting for your vote right now.</p>}
                {aguardando.map((r) => (
                  <Ir key={r.id} className="res" para={"registro/" + r.id}>
                    <span className="sp" style={{ background: `var(${ST.w[1]})` }} />
                    <span>
                      <b>{curto(r.texto, 90)}</b>
                      <small>{r.assunto} · {restante(r.fimVotacao, d.agora)} left</small>
                    </span>
                    <span className="votar">Vote</span>
                  </Ir>
                ))}
              </>
            ) : (
              <>
                <h3 style={{ font: "600 26px Sora,sans-serif", margin: "4px 0 8px" }}>
                  {d.conta ? "This wallet is not a reviewer" : "Connect a reviewer wallet"}
                </h3>
                <p className="mut" style={{ fontSize: 14 }}>
                  {d.conta ? `Connected: ${abreviar(d.conta)}. ` : ""}Registered reviewers see here the votes that depend on them.
                  During the test phase, the admin adds reviewers. Next: open applications with a deposit and a probation period.
                </p>
                {!d.conta && <button className="wallet" onClick={d.conectar}>Connect Phantom</button>}
              </>
            )}
            <p className="mut" style={{ margin: "14px 0 8px", fontSize: 14 }}>Before recording, search: if the claim already exists, there is no need to record it again.</p>
            <Ir className="wallet" para="explorar/lista">Search before recording a claim</Ir>
          </div>

          <div className="card">
            <h3>Registered reviewers</h3>
            {d.revisores.length === 0 ? (
              <p className="mut">{d.carregando ? "Reading the list…" : "No reviewers yet."}</p>
            ) : (
              <table className="tb">
                <thead><tr><th>Wallet</th><th>Votes</th><th>Status</th></tr></thead>
                <tbody>
                  {d.revisores.map((x) => (
                    <tr key={x.endereco} style={{ opacity: x.ativo ? 1 : 0.5 }}>
                      <td>
                        <a className="lk2" href={explorador("address", x.quem, SOLANA_CLUSTER)} target="_blank" rel="noreferrer"><code>{abreviar(x.quem)}</code></a>
                        {x.quem === d.conta && <> <span className="tag">you</span></>}
                      </td>
                      <td>{x.votos}</td>
                      <td>{x.ativo ? "active" : "removed"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="mut" style={{ fontSize: 14, margin: "12px 0 0" }}>Every vote is signed in your wallet. We never ask for your secret recovery phrase.</p>
          </div>
        </div>

        {d.resumo?.euSouAdmin && <PainelAdmin d={d} acao={acao} />}
        {d.resumo && (
          <p className="mini">
            AI agent: {abreviar(d.resumo.agenteVerificador)} · appeal window {formatarDuracao(d.resumo.janelaRevisaoIA)} · voting window {formatarDuracao(d.resumo.janelaVotacao)} · minimum AI confidence {d.resumo.limiteConfianca}% · admin {abreviar(d.resumo.admin)}
          </p>
        )}
      </div>
    </>
  );
}

function Inicializar({ d, acao }) {
  const [agente, setAgente] = useState("");
  return (
    <div className="card painel">
      <h3>The program is deployed: initialize it</h3>
      <p className="mut">Whoever initializes becomes the admin (adds reviewers and chooses the AI agent's wallet). Demo windows: 5 minutes, which you can change later.</p>
      <input type="text" placeholder="AI agent wallet (empty = yours)" value={agente} onChange={(e) => setAgente(e.target.value.trim())} />
      <button className="main-btn" disabled={!d.conta || (agente && !valido(agente))}
        onClick={acao("Initialize", () => d.enviar([d.ix.inicializar(d.conta, agente || d.conta, 300, 300)]))}>
        Initialize
      </button>
      {!d.conta && <p className="nota-v">Connect your wallet first.</p>}
    </div>
  );
}

function PainelAdmin({ d, acao }) {
  const c = d.resumo;
  const [quem, setQuem] = useState("");
  const [agente, setAgente] = useState(c.agenteVerificador);
  const [jr, setJr] = useState(String(c.janelaRevisaoIA));
  const [jv, setJv] = useState(String(c.janelaVotacao));
  const [lim, setLim] = useState(String(c.limiteConfianca));
  return (
    <div className="card painel">
      <h3>Admin panel (test phase)</h3>
      <h4>Reviewers</h4>
      <ul className="agentes">
        {d.revisores.map((r) => (
          <li key={r.endereco}>
            <code>{r.quem}</code> · {r.ativo ? "active" : "removed"}{" "}
            <button className="lk-btn" onClick={acao(r.ativo ? "Remove reviewer" : "Restore reviewer", () => d.enviar([d.ix.alterarRevisor(d.conta, r.quem, !r.ativo)]))}>
              {r.ativo ? "remove" : "restore"}
            </button>
          </li>
        ))}
      </ul>
      <input type="text" placeholder="New reviewer's wallet address" value={quem} onChange={(e) => setQuem(e.target.value.trim())} />
      <div className="acts2">
        <button className="main-btn peq" disabled={!valido(quem)} onClick={acao("Add reviewer", async () => { const s = await d.enviar([d.ix.adicionarRevisor(d.conta, quem)]); setQuem(""); return s; })}>Add reviewer</button>
      </div>

      <h4>AI agent and windows (seconds)</h4>
      <input type="text" value={agente} onChange={(e) => setAgente(e.target.value.trim())} aria-label="AI agent wallet" />
      <div className="linha-adm">
        <label className="mini">Appeal window<input type="text" value={jr} onChange={(e) => setJr(e.target.value)} /></label>
        <label className="mini">Voting window<input type="text" value={jv} onChange={(e) => setJv(e.target.value)} /></label>
        <label className="mini">Min. AI confidence (%)<input type="text" value={lim} onChange={(e) => setLim(e.target.value)} /></label>
      </div>
      <div className="acts2">
        <button className="main-btn peq" disabled={!valido(agente)} onClick={acao("Save settings", () => d.enviar([d.ix.configurar(d.conta, agente, Number(jr), Number(jv), Number(lim))]))}>Save settings</button>
      </div>
      <small>Demo: 300 s. Production: appeal 259200 s (3 days), voting 604800 s (7 days). Records already under review keep the deadline they were opened with.</small>
    </div>
  );
}
