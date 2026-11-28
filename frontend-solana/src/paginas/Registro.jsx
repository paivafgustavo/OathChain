import { useEffect, useState } from "react";
import { keccak_256 } from "@noble/hashes/sha3";
import { ST } from "../dados";
import { Aviso, BarraVotos, Ir, irPara } from "../componentes";
import { TIPOS, VEREDITOS, VEREDITOS_DO_TIPO, abreviar, definitivo, formatarData, formatarDia, restante, statusDe } from "../oathchain";
import { SOLANA_CLUSTER } from "../solana/config";
import { explorador } from "../solana/cliente";
import { MAP } from "../mapa-brasil";

const exp = (tipo, v) => explorador(tipo, v, SOLANA_CLUSTER);

// IPFS report (ipfs://CID): tries several public gateways. Any of them works, because the text's hash
// is checked against the one stored on Solana right after; a dishonest gateway would be caught at once.
const GATEWAYS_IPFS = ["https://gateway.pinata.cloud/ipfs/", "https://ipfs.io/ipfs/", "https://dweb.link/ipfs/"];
async function baixarTexto(url) {
  const urls = url.startsWith("ipfs://") ? GATEWAYS_IPFS.map((g) => g + url.slice(7)) : [url];
  let ultimoErro;
  for (const u of urls) {
    try {
      const resp = await fetch(u, { signal: AbortSignal.timeout(15000) });
      if (resp.ok) return await resp.text();
      ultimoErro = new Error("Server answered " + resp.status);
    } catch (e) {
      ultimoErro = e;
    }
  }
  throw ultimoErro;
}
const hex = (b) => "0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const VEREDITO_EN = { Verdadeira: "True", Falsa: "False", Inconclusiva: "Inconclusive" };
const AGENTE_EN = { "Avaliador de fontes": "Source evaluator", Analista: "Analyst", Contraditor: "Contrarian", Pesquisador: "Researcher" };

export default function Registro({ d, id }) {
  const r = d.registros.find((x) => x.id === Number(id));
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [sig, setSig] = useState("");

  if (!r) {
    return (
      <>
        <h2>Record not found</h2>
        <p className="mut">{d.carregando ? "Reading records from Solana…" : "This record does not exist in this program (it may still be confirming: wait a few seconds)."}</p>
        <Ir className="main-btn" para="explorar/lista">Back to Explore</Ir>
      </>
    );
  }

  const agora = d.agora;
  const chave = statusDe(r, agora);
  const def = definitivo(r, agora);
  const total = r.totalRevisores;
  const necessarios = Math.floor(total / 2) + 1;
  const janelaAberta = agora < r.fimVotacao;
  const prazoVenceu = agora >= r.prazo;
  const todosVotaram = total > 0 && r.totalVotos >= total;

  const podeAbrir = r.tipo === 1 && r.estado === 0 && prazoVenceu;
  const podeFinalizar = r.estado === 1 && (!janelaAberta || todosVotaram);

  const textoVeredito = r.estado === 2 ? VEREDITOS[r.resultado] : r.estado === 3 ? "No consensus" : r.estado === 1 ? "Under review" : r.estado === 4 ? `Provisional: ${VEREDITOS[r.ia?.veredito || 0]}` : r.tipo === 0 ? "Awaiting the AI" : "Awaiting the deadline";
  let chip = "";
  if (r.estado === 2) chip = "Final";
  else if (r.estado === 4) chip = r.ia && agora < r.ia.fimRevisao ? `Appeal window · ${restante(r.ia.fimRevisao, agora)} left` : "No appeal · ready to confirm";
  else if (r.estado === 1) chip = todosVotaram ? "Everyone voted · ready to finalize" : janelaAberta ? `Voting until ${formatarData(r.fimVotacao)}` : "Voting closed · ready to finalize";
  else if (r.estado === 0) chip = r.tipo === 1 && !prazoVenceu ? `Deadline ${formatarData(r.prazo)}` : r.tipo === 1 ? "Deadline passed · open the vote" : "The 4 AI agents are analyzing";
  else chip = "Closed without a verdict";

  const local = [r.cidade, r.uf && MAP[r.uf]?.n].filter(Boolean).join(" · ");

  async function rodar(rotulo, ixs, depois) {
    setErro("");
    setSig("");
    setOcupado(true);
    try {
      setSig(await d.enviar(ixs));
      depois?.();
    } catch (e) {
      console.error(e);
      setErro(`${rotulo}: ${e.message}`);
    } finally {
      setOcupado(false);
    }
  }

  const temIA = !!r.ia;
  const etapas = [
    { t: "Recorded", s: formatarDia(r.criadoEm), feito: true },
    r.tipo === 0
      ? { t: temIA ? "AI verified" : "AI verification", s: temIA ? `${VEREDITOS[r.ia.veredito]} · ${r.ia.confianca}%` : "the agents are analyzing", feito: temIA, agora: r.estado === 0 }
      : { t: "Promise deadline", s: formatarDia(r.prazo), feito: prazoVenceu, agora: r.estado === 0 },
    r.estado === 4
      ? { t: "Appeal window", s: chip, agora: true }
      : { t: "Reviewers", s: r.estado === 1 ? (todosVotaram ? "everyone voted" : "voting open") : r.estado >= 2 ? (r.totalVotos > 0 ? `${r.totalVotos} votes` : "nobody appealed") : "if someone appeals", feito: r.estado === 2 || r.estado === 3, agora: r.estado === 1 },
    { t: r.estado === 3 ? "No consensus" : "Final", s: def ? "stored on Solana" : r.estado === 3 ? "no verdict was stored" : "pending", feito: def || r.estado === 3 },
  ];

  return (
    <>
      <button className="voltar" onClick={() => irPara("explorar/lista")}>
        <span aria-hidden="true">←</span> Back to Explore
      </button>

      <header className="reg-cab">
        <p className="etq">{TIPOS[r.tipo]} #{r.id} · {r.assunto}{r.subassunto ? ` · ${r.subassunto}` : ""}{r.referencia ? ` · ${r.referencia}` : ""}</p>
        <h1>{r.texto}</h1>
        <p className="mut">
          Recorded by <a href={exp("address", r.autor)} target="_blank" rel="noreferrer">{abreviar(r.autor)}</a>
          {r.euSouAutor && " (you)"} on {formatarDia(r.criadoEm)}{local && ` · ${local}`}
        </p>
      </header>

      <ol className="etapas" aria-label="Progress">
        {etapas.map((e, i) => (
          <li key={i} className={e.feito ? "feito" : e.agora ? "agora" : ""}>
            <span className="etapa-bola" aria-hidden="true">{e.feito ? "✓" : i + 1}</span>
            <span className="etapa-t">{e.t}</span>
            <span className="etapa-s">{e.s}</span>
          </li>
        ))}
      </ol>

      <div className="reg-grade">
        <div className="reg-principal">
          <section className="card reg-veredito">
            <p className="etq" style={{ color: "var(--mut)" }}>Status</p>
            <p className="reg-v" style={{ color: `var(${ST[chave][1]})` }}>{textoVeredito}</p>
            <span className="selo-st" style={{ "--cor": `var(${ST[chave][1]})` }}>{chip}</span>
            {def && (
              <p className="mut" style={{ margin: "10px 0 0" }}>
                Reflects the evidence available on {formatarDia(r.finalizadoEm)}. If the facts change, record a new claim.
              </p>
            )}
            {(r.tipo === 1 || r.criterios) && (
              <dl>
                {r.tipo === 1 && (<><dt>Promise deadline</dt><dd>{formatarData(r.prazo)}</dd></>)}
                {r.criterios && (<><dt>Criteria</dt><dd>{r.criterios}</dd></>)}
                {r.estado === 2 && (<><dt>Verified on</dt><dd>{formatarData(r.finalizadoEm)}</dd></>)}
              </dl>
            )}
          </section>

          {r.tipo === 0 && <PainelIA r={r} d={d} rodar={rodar} ocupado={ocupado} />}
          {(r.estado === 1 || r.votos.length > 0) && <PainelVotos r={r} d={d} rodar={rodar} ocupado={ocupado} />}

          {r.estado !== 0 && r.estado !== 4 && (
            <details className="dobra" open={r.estado !== 1}>
              <summary>Vote count <span className="mut">{r.totalVotos > 0 ? `${r.totalVotos} votes` : ""}</span></summary>
              <div>
                <BarraVotos contagem={r.contagem} totalRevisores={total} />
                <p style={{ margin: 0, fontSize: 14 }}>
                  {r.estado === 1 && total > 0 && `A verdict needs ${necessarios} of ${total} votes (more than half of the reviewers).`}
                  {r.estado === 1 && total === 0 && "There are no active reviewers yet: the vote will close without a majority."}
                  {r.estado === 2 && r.totalVotos > 0 && `More than half of the ${total} reviewers agreed, so the verdict stands.`}
                  {r.estado === 2 && r.totalVotos === 0 && "Nobody appealed in time, so the AI verdict became final."}
                  {r.estado === 3 && `No verdict passed 50% of the ${total} reviewers, so none was stored.`}
                </p>
              </div>
            </details>
          )}

          <details className="dobra">
            <summary>Stored on Solana</summary>
            <div className="stamp">
              Record <code>#{r.id}</code> · account <code>{abreviar(r.endereco)}</code> · Solana {SOLANA_CLUSTER}.<br />
              Nobody can edit or delete it, not even the admin.{" "}
              <a className="lk2" href={exp("address", r.endereco)} target="_blank" rel="noreferrer">Check it on Solana Explorer</a>
            </div>
          </details>
        </div>

        <aside className="reg-lado">
          <section className="card reg-acao">
            <p className="etq">What you can do now</p>
            {podeAbrir && <button className="main-btn largo" disabled={ocupado} onClick={() => rodar("Open the vote", [d.ix.abrirVerificacao(r.endereco)])}>Open the reviewers' vote</button>}
            {podeFinalizar && <button className="main-btn largo" disabled={ocupado} onClick={() => rodar("Finalize", [d.ix.finalizar(r.endereco)])}>Finalize the vote</button>}
            {r.estado === 4 && !(agora < r.ia.fimRevisao) && (
              <button className="main-btn largo" disabled={ocupado} onClick={() => rodar("Confirm", [d.ix.confirmarIA(r.endereco)])}>Confirm the AI verdict</button>
            )}
            {!podeAbrir && !podeFinalizar && !(r.estado === 4 && agora >= r.ia.fimRevisao) && (
              <p className="mut" style={{ margin: 0 }}>
                {!d.conta
                  ? "Connect a wallet to act on this record."
                  : r.estado === 4 ? "You can appeal in the AI panel while the window is open."
                  : r.estado === 1 ? "Reviewers vote in the panel on the left."
                  : r.estado === 0 ? "Waiting: this page refreshes by itself."
                  : "Nothing pending: this record is closed."}
              </p>
            )}
            {!d.conta && <button className="wallet largo" style={{ marginTop: 12 }} onClick={d.conectar}>Connect Phantom</button>}
            {erro && <Aviso tipo="erro">{erro}</Aviso>}
            {sig && <Aviso tipo="ok">Confirmed! <a className="lk2" href={exp("tx", sig)} target="_blank" rel="noreferrer">See the transaction</a></Aviso>}
          </section>
        </aside>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- AI panel

function PainelIA({ r, d, rodar, ocupado }) {
  const [rel, setRel] = useState(null);
  const [falha, setFalha] = useState("");
  const [motivo, setMotivo] = useState("");
  const ia = r.ia;
  const agora = d.agora;
  useEffect(() => setRel(null), [r.id]);

  if (!ia) {
    if (r.estado !== 0) return null;
    return (
      <div className="card painel">
        <h3>Automatic verification</h3>
        <p className="mut" style={{ margin: 0 }}>
          Waiting for the 4 AI agents. When they finish, the verdict shows up here as <b>provisional</b>, and the author or any reviewer can appeal.
        </p>
      </div>
    );
  }

  async function baixar() {
    setFalha("");
    try {
      const texto = await baixarTexto(ia.urlRelatorio);
      // Proof the report was not changed: the text's keccak256 must equal the hash stored on Solana
      const confere = hex(keccak_256(new TextEncoder().encode(texto))) === ia.hashRelatorio.toLowerCase();
      setRel({ dados: JSON.parse(texto), confere });
    } catch (e) {
      console.error(e);
      setFalha("Could not download the report (the AI service may be offline). Its hash is still stored on Solana.");
    }
  }

  const provisoria = r.estado === 4;
  const janelaAberta = agora < ia.fimRevisao;
  const podeRecorrer = provisoria && janelaAberta && d.conta && (r.euSouAutor || r.euSouRevisor);

  return (
    <div className="card painel">
      <h3>Automatic verification: 4 AI agents</h3>
      <p style={{ margin: "0 0 8px" }}>
        The AI concluded <b>{VEREDITOS[ia.veredito]}</b> with <b>{ia.confianca}%</b> confidence on {formatarData(ia.em)}.
        {provisoria && " This verdict is PROVISIONAL: humans can appeal until the window closes."}
        {!provisoria && r.estado === 1 && r.votos.length === 0 && " Confidence was low (or the AI was inconclusive), so the decision went straight to the human reviewers."}
      </p>
      <div className="barra-conf" role="img" aria-label={`Confidence ${ia.confianca}%`}>
        <i style={{ width: ia.confianca + "%" }} />
      </div>
      <p className="nota-v" style={{ color: "inherit" }}>
        Report hash stored on Solana: <code title={ia.hashRelatorio}>{ia.hashRelatorio.slice(0, 12)}…{ia.hashRelatorio.slice(-6)}</code>
      </p>
      {provisoria && (
        <p style={{ margin: "8px 0" }}>
          {janelaAberta ? <>Appeal window: <b>{restante(ia.fimRevisao, agora)}</b> left.</> : "The appeal window closed with no appeal."}
        </p>
      )}

      <div className="acts2">
        {ia.urlRelatorio && <button onClick={baixar} disabled={!!rel}>Read the report and check the hash</button>}
      </div>

      {podeRecorrer && (
        <div style={{ marginTop: 10 }}>
          <input type="text" placeholder="Why might the AI be wrong? (reason for the appeal, min. 10 characters)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <div className="acts2">
            <button className="main-btn peq" disabled={ocupado || new TextEncoder().encode(motivo.trim()).length < 10}
              onClick={() => rodar("Appeal", [d.ix.recorrerDaIA(d.conta, r.endereco, !r.euSouAutor, motivo.trim())], () => setMotivo(""))}>
              Appeal: send it to the human reviewers
            </button>
          </div>
        </div>
      )}
      {provisoria && janelaAberta && d.conta && !podeRecorrer && (
        <p className="nota-v" style={{ color: "inherit" }}>Only the author or a reviewer can appeal.</p>
      )}

      {falha && <Aviso tipo="erro">{falha}</Aviso>}
      {rel && (
        <div className="relatorio">
          <Aviso tipo={rel.confere ? "ok" : "erro"}>
            {rel.confere
              ? "Report intact: the hash of the downloaded text is identical to the one stored on Solana."
              : "Warning: the downloaded text does NOT match the hash on Solana. Do not trust this report."}
          </Aviso>
          {rel.dados.simulado && <Aviso>This report was generated in DEMO MODE (simulated answers).</Aviso>}
          {rel.dados.filtro && !rel.dados.filtro.verificavel && (
            <Aviso>The fact-vs-opinion filter classified the text as <b>{rel.dados.filtro.tipo === "previsao" ? "a prediction" : "an opinion"}</b>, so the agents were not called and the decision goes to the reviewers.</Aviso>
          )}
          <h4>How each agent voted</h4>
          <ul className="agentes">
            {(rel.dados.resultado?.votos || []).map((v) => (
              <li key={v.agente}><b>{AGENTE_EN[v.agente] || v.agente}</b>: {VEREDITO_EN[v.veredito] || v.veredito} ({v.confianca}%)</li>
            ))}
          </ul>
          <details>
            <summary>Researcher: what was searched ({rel.dados.evidencias?.length || 0} sources)</summary>
            <ul>
              {(rel.dados.evidencias || []).map((e) => (
                <li key={e.id}>
                  {/^https?:\/\//.test(e.url || "") ? <a className="lk2" href={e.url} target="_blank" rel="noreferrer">{e.titulo}</a> : e.titulo}{" "}
                  <small>({e.origem})</small>
                </li>
              ))}
            </ul>
          </details>
          <details>
            <summary>Analyst summary and the contrarian's objections (original language)</summary>
            <p style={{ fontSize: 14 }}>{rel.dados.agentes?.analista?.resumo}</p>
            {(rel.dados.agentes?.contraditor?.objecoes || []).length > 0 && (
              <ul>{rel.dados.agentes.contraditor.objecoes.map((o, i) => <li key={i}>{o}</li>)}</ul>
            )}
          </details>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- reviewers' open vote

function PainelVotos({ r, d, rodar, ocupado }) {
  const [veredito, setVeredito] = useState(0);
  const [just, setJust] = useState("");
  const [link, setLink] = useState("");
  const agora = d.agora;
  const vs = VEREDITOS_DO_TIPO[r.tipo];
  const aberta = r.estado === 1 && agora < r.fimVotacao;
  const podeVotar = aberta && r.euPossoVotar && r.meuVoto === 0;
  const justOk = [...just.trim()].length >= 40;
  const linkOk = /^https?:\/\/.{6,}/.test(link.trim());

  return (
    <div className="card painel">
      <h3>Reviewers' vote · open, with justification</h3>
      <ol className="fases">
        <li className="feito">1. Vote opened</li>
        <li className={aberta ? "on" : "feito"}>2. Vote and justify</li>
        <li className={r.estado >= 2 ? "on" : ""}>3. Result</li>
      </ol>
      {r.estado === 1 && (
        <p style={{ margin: "0 0 6px" }}>
          {aberta ? <>Voting ends on {formatarData(r.fimVotacao)} ({restante(r.fimVotacao, agora)} left).</> : "Voting time is over."}{" "}
          {r.totalVotos} of {r.totalRevisores} reviewers voted. It closes early when everyone has voted.
        </p>
      )}

      {podeVotar && (
        <div>
          <div className="opcoes">
            {vs.map((v) => (
              <label key={v}><input type="radio" name="vd" checked={veredito === v} onChange={() => setVeredito(v)} /> {VEREDITOS[v]}</label>
            ))}
          </div>
          <textarea rows={3} placeholder="Justification (at least 40 characters): what did you find in the sources?" value={just} onChange={(e) => setJust(e.target.value)} />
          <input type="text" placeholder="Link to the source that supports your vote (https://...)" value={link} onChange={(e) => setLink(e.target.value.trim())} />
          <span className="mini">{[...just.trim()].length}/40 characters</span>
          <div className="acts2">
            <button className="main-btn peq" disabled={ocupado || !veredito || !justOk || !linkOk}
              onClick={() => rodar("Vote", [d.ix.votar(d.conta, r.endereco, { veredito, justificativa: just.trim(), linkFonte: link.trim() })], () => { setJust(""); setLink(""); })}>
              Vote
            </button>
          </div>
          <small>Vote and justification go together in a single transaction. Decide by the sources, not by the majority: disagreeing costs nothing.</small>
        </div>
      )}
      {aberta && d.conta && !r.euPossoVotar && <p className="nota-v" style={{ color: "inherit" }}>Only registered reviewers vote, and the author does not vote on their own record.</p>}
      {r.meuVoto > 0 && <p style={{ margin: "6px 0" }}>Your vote: <b>{VEREDITOS[r.meuVoto]}</b>.</p>}

      {r.votos.length > 0 && (
        <details open>
          <summary>Votes and reasoning ({r.votos.length})</summary>
          <ul className="agentes">
            {r.votos.map((v) => (
              <li key={v.endereco}>
                <b>{abreviar(v.revisor)}</b>: {VEREDITOS[v.veredito]} <small className="mut">· {formatarData(v.em)}</small>
                <br /><span style={{ fontSize: 14 }}>{v.justificativa}</span>{" "}
                {/^https?:\/\//.test(v.linkFonte) && <a className="lk2" href={v.linkFonte} target="_blank" rel="noreferrer nofollow">source</a>}
                {" · "}<a className="lk2" href={exp("address", v.endereco)} target="_blank" rel="noreferrer">on-chain</a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
