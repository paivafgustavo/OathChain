// Explorar: tudo o que foi registrado, em 4 formas de ver (Lista, Estante, Mapa, Linha do tempo).
// Cada assunto tem a sua sala (#assunto/Nome), aberta pelo nome do assunto na Estante.
import { useState } from "react";
import { ST, ASSUNTOS } from "../dados";
import { Prateleira, Filtro, Legenda, irPara } from "../componentes";
import { statusDe, rotuloStatus, formatarDia } from "../oathchain";
import Cena from "../Cena";
import Mapa from "./Mapa";

const ABAS = [
  ["lista", "List"],
  ["estante", "Bookshelf"],
  ["mapa", "Map"],
  ["linha", "Timeline"],
];
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export default function Explorar({ d, aba: aba0 = "lista", q0 = "" }) {
  // a antiga aba "Assuntos" foi tirada: quem chegar por um link velho vai para a Estante
  const abaPedida = aba0 === "assuntos" ? "estante" : aba0;
  const [aba, setAba] = useState(ABAS.some(([k]) => k === abaPedida) ? abaPedida : "lista");
  const [q, setQ] = useState(q0);
  const [filtro, setFiltro] = useState("all");
  const { registros, agora } = d;

  // Troca de aba sem recarregar a página (a busca digitada continua lá); o endereço acompanha
  function trocar(k) {
    setAba(k);
    window.history.replaceState(null, "", "#explorar/" + k);
  }

  const palavras = norm(q).split(/\s+/).filter((p) => p.length > 2);
  const filtrados = registros.filter(
    (r) =>
      (palavras.length === 0 || palavras.every((p) => norm(r.texto + " " + r.assunto + " " + (r.cidade || "")).includes(p))) &&
      (filtro === "all" || statusDe(r, agora) === filtro)
  );
  const podeRegistrar = !!d.conta && d.inicializado;
  const assuntos = [...ASSUNTOS, ...(registros.some((r) => r.assunto === "Other") ? ["Other"] : [])];

  return (
    <>
      <div className="exp-topo">
        <div>
          <h1>Explore</h1>
          <p className="mut" style={{ margin: "6px 0 0" }}>Everything recorded and verified on Solana, in whichever view makes the most sense to you.</p>
        </div>
        {podeRegistrar && (
          <button className="main-btn" onClick={() => irPara("registrar/" + encodeURIComponent(q))}>
            <span aria-hidden="true">+</span> Record a claim
          </button>
        )}
      </div>

      <label className="busca">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
        </svg>
        <span className="so-leitor">Search for a claim</span>
        <input
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); if (aba === "mapa") trocar("lista"); }}
          placeholder="Search a claim, subject or city. E.g.: inflation, deforestation"
        />
      </label>

      <div className="exp-barra">
        <div className="abas" role="tablist" aria-label="Views">
          {ABAS.map(([k, nome]) => (
            <button key={k} role="tab" aria-selected={aba === k} onClick={() => trocar(k)}>{nome}</button>
          ))}
        </div>
        {(aba === "lista" || aba === "estante" || aba === "linha") && <Filtro valor={filtro} aoMudar={setFiltro} presentes={new Set(registros.map((r) => statusDe(r, agora)))} />}
      </div>

      <div key={aba} className="aba-vista" role="tabpanel">
        {aba === "lista" && (
          <>
            <p className="mut" style={{ margin: "0 0 14px", fontSize: 14 }}>
              {d.carregando && registros.length === 0 ? "Reading records from Solana…" : `${filtrados.length} ${filtrados.length === 1 ? "record" : "records"}`}
            </p>
            <div className="grade-reg">
              {filtrados.map((r, i) => {
                const k = statusDe(r, agora);
                return (
                  <button key={r.id} className="cartao-reg inclina" style={{ animationDelay: Math.min(i, 12) * 40 + "ms" }} onClick={() => irPara("registro/" + r.id)}>
                    <span className="cr-topo"><span>{r.assunto}</span><span>{r.referencia || formatarDia(r.criadoEm)}</span></span>
                    <span className="cr-texto">{r.texto}</span>
                    <span className="cr-pe">
                      <span className="selo-st" style={{ "--cor": `var(${ST[k][1]})` }}>{rotuloStatus(r, agora)}</span>
                      <span className="mut">#{r.id}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {q.trim() && filtrados.length === 0 && (
              <div className="card vazio">
                <b>Not verified yet.</b>{" "}
                <span className="mut">
                  {podeRegistrar ? "No similar record. You can record this claim." : "No similar record. Connect your Phantom wallet to record this claim."}
                </span>
                {podeRegistrar && (
                  <div style={{ marginTop: 14 }}>
                    <button className="main-btn" onClick={() => irPara("registrar/" + encodeURIComponent(q))}>Record this claim</button>
                  </div>
                )}
              </div>
            )}
            {!q.trim() && !d.carregando && registros.length === 0 && <div className="card vazio">No records yet. The first one can be yours.</div>}
          </>
        )}

        {aba === "estante" && <Legenda />}
        {aba === "estante" &&
          assuntos.map((a) => {
            const lista = filtrados.filter((r) => r.assunto === a);
            return (
              <section className="estante" key={a}>
                <button className="estante-tit" onClick={() => irPara("assunto/" + encodeURIComponent(a))}>
                  {a} <span aria-hidden="true">›</span>
                </button>
                <div className="estante-moldura">
                  <div className="estante-fundo"><Cena tema={a} /></div>
                  <Prateleira registros={lista} agora={agora} vazio="No records in this subject yet." />
                </div>
              </section>
            );
          })}

        {aba === "mapa" && <Mapa d={d} />}
        {aba === "linha" && (
          <>
            {/* Linha do tempo vertical: do registro mais novo ao mais antigo, com a cor da situação */}
            <ol className="linha-v">
              {[...filtrados].sort((a, b) => b.criadoEm - a.criadoEm).map((r, i) => {
                const k = statusDe(r, agora);
                return (
                  <li key={r.id} style={{ "--cor": `var(${ST[k][1]})`, animationDelay: Math.min(i, 12) * 50 + "ms" }}>
                    <span className="linha-marca" aria-hidden="true" />
                    <p className="linha-quando">{r.referencia || formatarDia(r.criadoEm)} · {r.assunto}</p>
                    <button className="linha-texto" onClick={() => irPara("registro/" + r.id)}>{r.texto}</button>
                    <span className="selo-st">{rotuloStatus(r, agora)}</span>
                  </li>
                );
              })}
            </ol>
            {filtrados.length === 0 && <div className="card vazio">{q.trim() ? "No records match this search." : "No records yet."}</div>}
          </>
        )}
      </div>
    </>
  );
}

