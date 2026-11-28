// Home page. The opening is driven by SCROLL (CSS scroll-driven animations):
// each "track" is a tall section; inside it a stage stays pinned and scrolling moves the pieces.
// Without browser support or with "reduce motion", everything shows in its final state.
import { ST } from "../dados";
import { irPara, curto } from "../componentes";
import { VEREDITOS, statusDe, rotuloStatus, formatarDuracao, abreviar } from "../oathchain";
import Simbolo from "../Simbolo";
import "./inicio.css";

const LOMBADAS = ["#2E8B5E", "#B9823A", "#5B6FB8", "#B8505A", "#3E5A9A", "#2E7FA6", "#3FA86F", "#C99A4B"];

const PASSOS = [
  ["01", "Anyone records a claim.", "With the period it refers to, signed by a Solana wallet."],
  ["02", "Four AIs debate it.", "One researches, one weighs the sources, one decides, one tries to tear it down."],
  ["03", "Humans can appeal.", "Reviewers vote openly, each with a written justification and a source."],
  ["04", "It stays on Solana.", "Every verdict, hash and vote lives in program accounts nobody can edit."],
];

export default function Inicio({ d }) {
  const { registros, resumo, agora } = d;
  const exemplo = registros.find((r) => r.ia) || registros[0];
  const juri = resumo?.tamanhoJuri || 5;
  const recentes = registros.slice(0, 8);

  return (
    <div className="ini">
      {/* 1) The logo rings meet and interlock */}
      <section className="trilho tr-a">
        <div className="palco palco-col">
          <div className="elos">
            <div className="elos-brilho" />
            <Simbolo parte="creme" className="elo elo-creme voo" />
            <Simbolo parte="ouro" className="elo elo-ouro voo" />
            <Simbolo parte="entrelacado" className="elo elo-final" rotulo="OathChain symbol: a cream ring interlocked with a golden C, with a dot between the tips of the C" />
            <Simbolo parte="ponto" className="elo elo-ponto" />
          </div>
          <h1 className="sr-only">Public statements, recorded on Solana and verified.</h1>
          <div className="falas" aria-hidden="true">
            <p className="fala f1">Public statements,</p>
            <p className="fala f2">recorded on Solana</p>
            <p className="fala f3">and verified.</p>
          </div>
          <p className="dica" aria-hidden="true">Scroll to see ↓</p>
        </div>
      </section>

      {/* 2) Exploded view of a record */}
      <section className="trilho tr-b">
        <div className="palco palco-lado">
          <div className="explosao" aria-hidden="true">
            <div className="ex-cena">
              <div className="ex-c ex-c1">
                <p className="ex-tit">REVIEWER VOTES</p>
                <p className="ex-votos">{Array.from({ length: Math.max(3, juri) }, (_, i) => <span key={i} className={i < (exemplo?.totalVotos || 3) ? "cheio" : ""} />)}</p>
              </div>
              <div className="ex-c ex-c2">
                <p className="ex-tit">HASH ON SOLANA</p>
                <p className="ex-hash">{exemplo?.ia?.hashRelatorio ? exemplo.ia.hashRelatorio.slice(0, 38) + "…" : "0x7f3a…c41e"}</p>
              </div>
              <div className="ex-c ex-c3">
                <p className="ex-tit">AI REPORT · IPFS</p>
                <p className="ex-txt">{exemplo?.ia ? `4 agents · ${VEREDITOS[exemplo.ia.veredito]} ${exemplo.ia.confianca}%` : "4 agents · sources · agent votes"}</p>
              </div>
              <div className="ex-c ex-c4">
                <p className="ex-tit escuro">THE CLAIM</p>
                <p className="ex-afirma">{exemplo ? curto(exemplo.texto, 90) : "Every claim is stored with its author and date."}</p>
              </div>
            </div>
          </div>
          <div className="ex-legenda">
            <h2>Inside a record.</h2>
            <p className="rot"><b>The claim</b>, with author and date, stored in a program account (PDA).</p>
            <p className="rot"><b>The AI report</b>, kept on IPFS, with every source and every agent vote.</p>
            <p className="rot"><b>The hash</b> of that report: change one comma and the hash gives it away.</p>
            <p className="rot"><b>The reviewer votes</b>, each one with a justification and a source.</p>
          </div>
        </div>
      </section>

      {/* 3) The four steps, with a progress ring */}
      <section className="trilho tr-c">
        <div className="palco palco-lado">
          <svg className="anel-passos" viewBox="0 0 300 300" aria-hidden="true">
            <circle cx="150" cy="150" r="140" fill="none" stroke="#13213F" strokeWidth="14" />
            <circle className="anel-arco" cx="150" cy="150" r="140" fill="none" stroke="#DAA14E" strokeWidth="14" strokeLinecap="round" strokeDasharray="880" strokeDashoffset="0" transform="rotate(-90 150 150)" />
            <image href="/simbolo-fundo-escuro.png" x="70" y="96" width="160" height="108" />
          </svg>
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

      {/* 4) Go through the ring and into the bookshelf */}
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

      {/* Real numbers, read from the program */}
      <section className="ini-bloco">
        <div className="numeros">
          <div className="card inclina"><p className="num">4</p><p className="mut">AI agents debate every claim</p></div>
          <div className="card inclina"><p className="num">{resumo ? resumo.revisoresAtivos : "…"}</p><p className="mut">human reviewers vote when someone appeals</p></div>
          <div className="card inclina"><p className="num">{resumo ? formatarDuracao(resumo.janelaRevisaoIA) : "3 days"}</p><p className="mut">to appeal any AI verdict</p></div>
          <div className="card inclina destaque"><p className="num">{resumo ? resumo.totalRegistros : "…"}</p><p className="mut">records on Solana, {resumo ? resumo.totalVotos : "…"} justified votes</p></div>
        </div>
      </section>

      {recentes.length > 0 && (
        <section className="ini-faixa">
          <div className="ini-faixa-cab">
            <h2>Recent verdicts</h2>
            <button className="lk-btn" onClick={() => irPara("explorar/lista")}>See all records</button>
          </div>
          <div className="faixa-mascara">
            <div className={"faixa" + (recentes.length < 3 ? " parada" : "")}>
              {(recentes.length < 3 ? recentes : recentes.concat(recentes)).map((r, i) => {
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

      <section className="ini-bloco">
        <div className="ini-final card">
          <div>
            <h2>Want to help verify?</h2>
            <p className="mut">Record a claim with your Phantom wallet, or become a reviewer and vote on appeals. Disagreeing with the majority is never punished: every vote only needs a justification and a source.</p>
          </div>
          <button className="main-btn" onClick={() => irPara("participar")}>Get involved</button>
        </div>
        {d.conta && <p className="mut" style={{ textAlign: "center", fontSize: 14 }}>Connected as {abreviar(d.conta)}.</p>}
      </section>
    </div>
  );
}
