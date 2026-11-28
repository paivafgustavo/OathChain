import { useState } from "react";
import { SUB, ASSUNTOS } from "../dados";
import { MAP } from "../mapa-brasil";
import { montarConteudo } from "../oathchain";
import { Aviso, irPara } from "../componentes";
import { SOLANA_CLUSTER } from "../solana/config";

const pad = (n) => String(n).padStart(2, "0");
const paraCampo = (dt) =>
  `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
const bytes = (s) => new TextEncoder().encode(s).length;
const LIMITE = 600; // bytes the program accepts in the content field

export default function Registrar({ d, texto0 }) {
  const [tipo, setTipo] = useState("afirmacao");
  const [texto, setTexto] = useState(texto0 || "");
  const [referencia, setReferencia] = useState(String(new Date().getFullYear()));
  const [criterios, setCriterios] = useState("");
  const [prazo, setPrazo] = useState("");
  const [assunto, setAssunto] = useState(ASSUNTOS[0]);
  const [subassunto, setSubassunto] = useState("");
  const [uf, setUf] = useState("");
  const [cidade, setCidade] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  if (!d.conta) {
    return (
      <>
        <h2>Record</h2>
        <Aviso>
          Connect your Phantom wallet (Solana {SOLANA_CLUSTER}) to record. <button className="wallet" onClick={d.conectar}>Connect Phantom</button>
        </Aviso>
      </>
    );
  }
  if (!d.inicializado) {
    return (
      <>
        <h2>Record</h2>
        <Aviso>The program has not been initialized yet. The admin does it in Get involved.</Aviso>
      </>
    );
  }

  const conteudo = montarConteudo({ texto, criterios: tipo === "promessa" ? criterios : "", subassunto, uf, cidade });
  const usados = bytes(conteudo);

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    if (texto.trim().length < 10) return setErro("Write at least 10 characters.");
    if (usados > LIMITE) return setErro(`Too long: ${usados} of ${LIMITE} bytes. Shorten the text or the criteria.`);
    let prazoSeg = 0;
    if (tipo === "afirmacao" && !referencia.trim()) return setErro("Tell us which period the claim refers to (e.g. 2025).");
    if (tipo === "promessa") {
      if (criterios.trim().length < 10) return setErro("Every promise needs measurable criteria (at least 10 characters).");
      if (!prazo) return setErro("Pick the promise deadline.");
      prazoSeg = Math.floor(new Date(prazo).getTime() / 1000);
      if (prazoSeg <= Math.floor(Date.now() / 1000) + 60) return setErro("The deadline must be at least 1 minute in the future.");
    }
    setEnviando(true);
    try {
      // The new record's PDA uses the current counter, so read it fresh right before sending
      const cfg = await d.cliente.lerConta("Config", d.cliente.pdas.config());
      const n = cfg.totalRegistros;
      const ix = tipo === "afirmacao"
        ? d.ix.registrarAfirmacao(d.conta, n, { assunto, referencia: referencia.trim(), texto: conteudo })
        : d.ix.registrarPromessa(d.conta, n, { assunto, texto: conteudo, prazo: prazoSeg });
      await d.enviar([ix]);
      irPara("registro/" + (n + 1));
    } catch (err) {
      console.error(err);
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <h2>Record a {tipo === "afirmacao" ? "claim" : "promise"}</h2>
      <p className="mut" style={{ maxWidth: "62ch" }}>
        This writes the record permanently to a Solana program account and costs a tiny amount of test SOL (rent for the account). Phantom will ask you to approve it.
      </p>
      <form className="f card" onSubmit={enviar}>
        <div className="tabs">
          <button type="button" aria-pressed={tipo === "afirmacao"} onClick={() => setTipo("afirmacao")}>Claim</button>
          <button type="button" aria-pressed={tipo === "promessa"} onClick={() => setTipo("promessa")}>Promise</button>
        </div>

        <label>
          {tipo === "afirmacao" ? "What was claimed" : "What was promised"}
          <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)}
            placeholder={tipo === "afirmacao" ? "E.g.: Brazil's unemployment rate fell below 7% in Q3 2024." : "E.g.: The city will open 10 new schools by Dec 31, 2027."} />
        </label>

        <div className="linha2">
          <label>Subject
            <select value={assunto} onChange={(e) => { setAssunto(e.target.value); setSubassunto(""); }}>
              {ASSUNTOS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label>Topic (optional)
            <select value={subassunto} onChange={(e) => setSubassunto(e.target.value)}>
              <option value="">—</option>
              {SUB[assunto].map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>

        <div className="linha2">
          <label>Brazilian state (optional)
            <select value={uf} onChange={(e) => setUf(e.target.value)}>
              <option value="">National / not defined</option>
              {Object.entries(MAP).sort((a, b) => a[1].n.localeCompare(b[1].n)).map(([k, m]) => <option key={k} value={k}>{m.n}</option>)}
            </select>
          </label>
          <label>City (optional)
            <input type="text" value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="E.g.: Goiânia" />
          </label>
        </div>

        {tipo === "afirmacao" ? (
          <label>Period it refers to
            <input type="text" maxLength={40} value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="E.g.: 2025, Oct 2026, H1 2026" />
          </label>
        ) : (
          <>
            <label>Measurable criteria (how to tell if it was kept)
              <textarea rows={2} value={criterios} onChange={(e) => setCriterios(e.target.value)} placeholder="E.g.: 10 schools opened, according to the city's public works portal." />
            </label>
            <label>Deadline
              <input type="datetime-local" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
            </label>
            <div className="mini">
              For testing:{" "}
              <button type="button" className="wallet" onClick={() => setPrazo(paraCampo(new Date(Date.now() + 3 * 60000)))}>in 3 min</button>{" "}
              <button type="button" className="wallet" onClick={() => setPrazo(paraCampo(new Date(Date.now() + 10 * 60000)))}>in 10 min</button>
            </div>
          </>
        )}

        <span className={"mini" + (usados > LIMITE ? " erro-t" : "")}>{usados}/{LIMITE} bytes stored on-chain</span>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div>
          <button className="main-btn" type="submit" disabled={enviando}>
            {enviando ? "Waiting for Solana…" : "Record on Solana"}
          </button>
        </div>
      </form>
    </>
  );
}
