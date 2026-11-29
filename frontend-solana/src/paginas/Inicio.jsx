// Home page. The opening is driven by SCROLL (CSS scroll-driven animations):
// each "track" is a tall section; inside it a stage stays pinned and scrolling moves the pieces.
// Without browser support or with "reduce motion", everything shows in its final state.
//
// Positioning (mentor review, Nov 28): lead with the value thesis ("public claims deserve public proof"),
// explain the problem before the solution, translate features into benefits, keep Solana as the
// enabler (not the headline), and never present the AI as the final authority on truth.
import { ST } from "../dados";
import { irPara, curto } from "../componentes";
import { VEREDITOS, statusDe, rotuloStatus, abreviar } from "../oathchain";
import Simbolo from "../Simbolo";
import "./inicio.css";

const LOMBADAS = ["#2E8B5E", "#B9823A", "#5B6FB8", "#B8505A", "#3E5A9A", "#2E7FA6", "#3FA86F", "#C99A4B"];

const PROBLEMAS = [
  ["Said, then forgotten", "Months later, nobody remembers exactly what was claimed, by whom, or when. The original quietly disappears."],
  ["Checked, then changed", "A fact-check can be edited or taken down without a trace. Readers have to trust whoever runs the website."],
  ["Hard to challenge", "If you disagree with a verdict, there is rarely a way to bring new evidence and get a reasoned, public answer."],
];

const PASSOS = [
  ["01", "Submit a claim", "Record a public statement, who said it and the period it refers to."],
  ["02", "Evaluate the evidence", "Four AI agents analyze sources and give a provisional verdict, never a final one."],
  ["03", "Challenge the verdict", "The author or a reviewer appeals. Reviewers vote openly, each with a justification and a source."],
  ["04", "Preserve the record", "Verdicts, reports and votes stay on a public ledger that anyone can audit."],
];

// Simple line icons (24x24), no emojis
const I = {
  perspectivas: <><circle cx="8" cy="9" r="3" /><circle cx="16" cy="9" r="3" /><path d="M3 19c.7-2.8 2.6-4.3 5-4.3s4.3 1.5 5 4.3M11 19c.7-2.8 2.6-4.3 5-4.3s4.3 1.5 5 4.3" /></>,
  evidencia: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  humano: <><path d="M12 4v16M5 20h14M5 8h14" /><path d="M5 8l-3 6a3 3 0 0 0 6 0zM19 8l-3 6a3 3 0 0 0 6 0z" /></>,
  historico: <><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
};
const VALOR = [
  ["perspectivas", "Multiple perspectives", "Four AI agents assess each claim in different roles: one researches, one weighs the sources, one decides and one tries to tear the conclusion down."],
  ["evidencia", "Open evidence", "Read the sources, the agents' votes and every reviewer's justification behind a verdict."],
  ["humano", "Human oversight", "The AI is never the last word. Anyone involved can appeal, and reviewers decide in the open."],
  ["historico", "Verifiable history", "Each AI report has a fingerprint stored on-chain. Change one comma and it no longer matches."],
];

const SOLANA = [
  ["On-chain records", "Claims, verdicts and reviewer votes are stored in Solana program accounts that nobody can edit, not even the admin."],
  ["Evidence reports", "The full AI report and its sources live on IPFS; Solana keeps the report's hash."],
  ["Integrity checks", "The website downloads a report and compares it with its recorded hash, so any change is caught."],
];

function Icone({ nome }) {
  return (
    <svg className="val-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {I[nome]}
    </svg>
  );
}

export default function Inicio({ d }) {
  const { registros, agora } = d;
  const exemplo = registros.find((r) => r.ia) || registros[0];
  const recentes = registros.slice(0, 8);

  return (
    <div className="ini">
      {/* 1) Hero: the logo rings interlock while the value thesis appears */}
      <section className="trilho tr-a">
        <div className="palco palco-col">
          <div className="elos">
            <div className="elos-brilho" />
            <Simbolo parte="creme" className="elo elo-creme voo" />
            <Simbolo parte="ouro" className="elo elo-ouro voo" />
            <Simbolo parte="entrelacado" className="elo elo-final" rotulo="OathChain symbol: a cream ring interlocked with a golden C, with a dot between the tips of the C" />
            <Simbolo parte="ponto" className="elo elo-ponto" />
          </div>
          <h1 className="sr-only">Public claims deserve public proof.</h1>
          <div className="falas" aria-hidden="true">
            <p className="fala f1">Public claims</p>
            <p className="fala f2">deserve</p>
            <p className="fala f3">public proof.</p>
          </div>
          <div className="hero-cta">
            <p className="hero-sub">Verify public statements with AI, challenge verdicts through human review, and keep an auditable record on Solana.</p>
            <div className="hero-botoes">
              <button className="main-btn" onClick={() => irPara("explorar/lista")}>Explore verification records</button>
              <button className="wallet" onClick={() => irPara("registrar")}>Submit a claim</button>
            </div>
          </div>
        </div>
      </section>

      {/* 2) The problem, before any architecture */}
      <section className="ini-bloco problema" aria-labelledby="tit-problema">
        <p className="etq">The problem</p>
        <h2 id="tit-problema">Claims spread fast. Accountability doesn't.</h2>
        <p className="mut prob-intro">
          Public figures and institutions make statements that shape public opinion. But tracking their evidence, challenging their accuracy and
          preserving the verification history is not easy today.
        </p>
        <ol className="prob-lista">
          {PROBLEMAS.map(([t, txt], i) => (
            <li key={t} className="card">
              <span className="prob-n" aria-hidden="true">{i + 1}</span>
              <h3>{t}</h3>
              <p className="mut">{txt}</p>
            </li>
          ))}
        </ol>
        <p className="prob-resposta">
          OathChain creates a <b>public, auditable record of claims and of how each one was verified</b>, so the evidence stays available and any verdict can be challenged.
        </p>
      </section>

      {/* 3) Demo with real records */}
      {recentes.length > 0 && (
        <section className="ini-faixa" aria-labelledby="tit-demo">
          <div className="ini-faixa-cab">
            <div>
              <h2 id="tit-demo">See verification in action.</h2>
              <p className="mut" style={{ margin: "8px 0 0", maxWidth: "62ch" }}>
                Real records on Solana devnet, including cases where the evidence did not lead to a consensus.
              </p>
            </div>
            <button className="lk-btn" onClick={() => irPara("explorar/lista")}>View all verification records →</button>
          </div>
          <div className="faixa-mascara">
            <div className={"faixa" + (recentes.length < 4 ? " parada" : "")}>
              {(recentes.length < 4 ? recentes : recentes.concat(recentes)).map((r, i) => {
                const k = statusDe(r, agora);
                return (
                  <button key={i} className="faixa-c inclina" onClick={() => irPara("registro/" + r.id)} tabIndex={i >= recentes.length ? -1 : 0} aria-hidden={i >= recentes.length || undefined}>
                    <span className="mut faixa-a">{r.assunto}</span>
                    <span className="faixa-t">{curto(r.texto, 110)}</span>
                    <span className="selo-st" style={{ "--cor": `var(${ST[k][1]})` }}>{rotuloStatus(r, agora)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 4) Exploded view of a record, in plain words */}
      <section className="trilho tr-b">
        <div className="palco palco-lado">
          <div className="explosao" aria-hidden="true">
            <div className="ex-cena">
              <div className="ex-c ex-c1">
                <p className="ex-tit">REVIEWER VOTES</p>
                <p className="ex-votos">{Array.from({ length: 3 }, (_, i) => <span key={i} className={i < (exemplo?.totalVotos || 2) ? "cheio" : ""} />)}</p>
              </div>
              <div className="ex-c ex-c2">
                <p className="ex-tit">REPORT FINGERPRINT</p>
                <p className="ex-hash">{exemplo?.ia?.hashRelatorio ? exemplo.ia.hashRelatorio.slice(0, 38) + "…" : "0x7f3a…c41e"}</p>
              </div>
              <div className="ex-c ex-c3">
                <p className="ex-tit">AI REPORT</p>
                <p className="ex-txt">{exemplo?.ia ? `4 agents · ${VEREDITOS[exemplo.ia.veredito]} ${exemplo.ia.confianca}%` : "4 agents · sources · agent votes"}</p>
              </div>
              <div className="ex-c ex-c4">
                <p className="ex-tit escuro">THE CLAIM</p>
                <p className="ex-afirma">{exemplo ? curto(exemplo.texto, 90) : "Every claim is stored with who made it and when."}</p>
              </div>
            </div>
          </div>
          <div className="ex-legenda">
            <h2>Inside a record.</h2>
            <p className="rot"><b>The claim</b>, with who recorded it, when, and the period it refers to.</p>
            <p className="rot"><b>The AI report</b>, with every source the agents used and how each one voted.</p>
            <p className="rot"><b>A fingerprint of that report</b>: change one comma and it no longer matches.</p>
            <p className="rot"><b>The reviewer votes</b>, each one with a justification and a source.</p>
          </div>
        </div>
      </section>

      {/* 5) The four steps, with a progress ring */}
      <section className="trilho tr-c" aria-label="From claim to verification">
        <div className="palco palco-lado">
          <div className="passos-cab">
            <h2>From claim to verification.</h2>
            <svg className="anel-passos" viewBox="0 0 300 300" aria-hidden="true">
              <circle cx="150" cy="150" r="140" fill="none" stroke="#13213F" strokeWidth="14" />
              <circle className="anel-arco" cx="150" cy="150" r="140" fill="none" stroke="#DAA14E" strokeWidth="14" strokeLinecap="round" strokeDasharray="880" strokeDashoffset="0" transform="rotate(-90 150 150)" />
              <image href="/simbolo-fundo-escuro.png" x="70" y="96" width="160" height="108" />
            </svg>
          </div>
          <ol className="passos-rol">
            {PASSOS.map(([n, t, txt], i) => (
              <li key={n} className={"pr pr" + (i + 1)}>
                <p className="pr-n">{n}</p>
                <h3>{t}</h3>
                <p className="mut">{txt}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 6) Go through the ring and into the bookshelf */}
      <section className="trilho tr-d">
        <div className="palco">
          <div className="d-estante">
            <h2>Step into the bookshelf.</h2>
            <div className="d-livros" aria-hidden="true">
              {LOMBADAS.map((cor, i) => (
                <span key={i} style={{ height: 176 + ((i * 29) % 56), width: 40 + ((i * 7) % 14), background: cor }} />
              ))}
            </div>
            <div className="d-cta">
              <button className="main-btn" onClick={() => irPara("explorar/estante")}>Explore records</button>
            </div>
          </div>
          <div className="d-cobre" aria-hidden="true"><div className="d-anel" /></div>
          <p className="d-texto" aria-hidden="true">Now, see the records.</p>
        </div>
      </section>

      {/* 7) Value, not operational numbers */}
      <section className="ini-bloco" aria-labelledby="tit-valor">
        <h2 id="tit-valor">Built for transparency.</h2>
        <p className="mut" style={{ margin: "8px 0 28px" }}>Know how a verdict was reached, not just what it says.</p>
        <div className="valor-grade">
          {VALOR.map(([ic, t, txt]) => (
            <div key={t} className="card valor-c">
              <Icone nome={ic} />
              <h3>{t}</h3>
              <p className="mut">{txt}</p>
            </div>
          ))}
        </div>
        <p className="valor-nota">The AI proposes. People decide. A verdict is a dated conclusion from the evidence available, and it can always be challenged.</p>
      </section>

      {/* 8) Why Solana: the enabler, with an honest limit */}
      <section className="ini-bloco">
        <div className="por-sol">
          <h2>Why Solana?</h2>
          <p className="por-sol-sub">A public record of the verification process, not a guarantee that a claim is true.</p>
          <dl>
            {SOLANA.map(([t, txt]) => (
              <div key={t} className="por-sol-l">
                <dt>{t}</dt>
                <dd>{txt}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 9) Conversion */}
      <section className="ini-bloco">
        <div className="ini-final card">
          <div>
            <h2>Help make public claims accountable.</h2>
            <p className="mut">Explore the evidence, record a public claim with your Solana wallet, or contribute as a reviewer by voting on appeals with sources and justifications.</p>
          </div>
          <div className="final-botoes">
            <button className="main-btn" onClick={() => irPara("explorar/lista")}>Explore records</button>
            <button className="wallet" onClick={() => irPara("registrar")}>Submit a claim</button>
            <button className="wallet" onClick={() => irPara("participar")}>Become a reviewer</button>
          </div>
        </div>
        {d.conta && <p className="mut" style={{ textAlign: "center", fontSize: 14 }}>Connected as {abreviar(d.conta)}.</p>}
      </section>
    </div>
  );
}
