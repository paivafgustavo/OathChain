import { ST } from "./dados";
import { VEREDITOS, statusDe, rotuloStatus } from "./oathchain";

export const irPara = (rota) => {
  window.location.hash = rota;
};

export function Ir({ para, className, children }) {
  return (
    <button className={className} onClick={() => irPara(para)}>
      {children}
    </button>
  );
}

export function curto(texto, n = 32) {
  return texto.length > n ? texto.slice(0, n - 1).trimEnd() + "…" : texto;
}

// One book spine = one record
export function Livro({ r, agora, atraso = 0 }) {
  const chave = statusDe(r, agora);
  const h = 150 + ((r.id * 37) % 62);
  const w = 34 + ((r.id * 13) % 14);
  const nome = curto(r.texto, 34);
  return (
    <button
      className="bk"
      style={{ "--lh": h + "px", "--lw": w + "px", "--lc": `var(${ST[chave][1]})`, "--ld": atraso + "ms" }}
      data-s={chave}
      onClick={() => irPara("registro/" + r.id)}
      aria-label={`${nome} (${r.ano}): ${rotuloStatus(r, agora)}`}
      title={`${rotuloStatus(r, agora)}: ${r.texto}`}
    >
      {chave === "x" && <i className="seal" />}
      <span>
        {nome} · {r.ano}
      </span>
    </button>
  );
}

export function Prateleira({ registros, agora, vazio = "No records here yet." }) {
  return (
    <div className="row">
      {registros.length === 0 ? (
        <span className="livro-vazio">{vazio}</span>
      ) : (
        registros.map((r, i) => <Livro key={r.id} r={r} agora={agora} atraso={i * 40} />)
      )}
    </div>
  );
}

// What each spine color means
const LEGENDA = [
  ["v", "The claim is true or the promise was kept"],
  ["f", "The claim is false or the promise was broken"],
  ["p", "The promise was only partially kept"],
  ["w", "Human reviewers are voting right now"],
  ["i", "The AI gave a provisional verdict; it can still be appealed"],
  ["r", "Waiting for the AI agents (or for a promise's deadline)"],
  ["s", "The reviewers did not reach a majority"],
];

const LEGENDA_ABERTA = typeof window !== "undefined" && window.matchMedia("(min-width: 721px)").matches;

export function Legenda() {
  return (
    <details className="legenda" open={LEGENDA_ABERTA}>
      <summary>What does each color mean?</summary>
      <ul>
        {LEGENDA.map(([k, explica]) => (
          <li key={k}>
            <i style={{ background: `var(${ST[k][1]})` }} aria-hidden="true" />
            <span><b>{ST[k][0]}</b> <small>{explica}</small></span>
          </li>
        ))}
      </ul>
    </details>
  );
}

// Status filters (the "pills"); `presentes` = only statuses that appear in the records
export function Filtro({ valor, aoMudar, presentes }) {
  const itens = Object.entries(ST).filter(([k]) => !presentes || presentes.has(k) || k === valor);
  if (presentes && itens.length < 2 && valor === "all") return null;
  return (
    <div className="pills" aria-label="Filter by status">
      <button aria-pressed={valor === "all"} onClick={() => aoMudar("all")}>
        All
      </button>
      {itens.map(([k, [nome, cor]]) => (
        <button key={k} aria-pressed={valor === k} onClick={() => aoMudar(k)}>
          <i style={{ background: `var(${cor})` }} />
          {nome}
        </button>
      ))}
    </div>
  );
}

// Vote bar: the most voted verdict against the rest
export function BarraVotos({ contagem, totalRevisores }) {
  const votos = contagem.reduce((s, c) => s + c.qtd, 0);
  if (votos === 0) return <p className="nota-v">No votes yet.</p>;
  const topo = contagem.reduce((a, b) => (b.qtd > a.qtd ? b : a));
  const pct = Math.round((topo.qtd / votos) * 100);
  const cor = { 1: "var(--v)", 4: "var(--v)", 2: "var(--f)", 6: "var(--f)", 5: "var(--p)", 3: "var(--s)" }[topo.veredito];
  return (
    <>
      <div className="vb" role="img" aria-label={`${topo.qtd} of ${votos} voted ${VEREDITOS[topo.veredito]}`}>
        <b className="a" style={{ width: pct + "%", background: cor }}>
          <em>{pct}%</em> {VEREDITOS[topo.veredito]} <small style={{ color: "#fffc" }}>{topo.qtd} votes</small>
        </b>
        <b className="b" style={{ background: "#3a3a44" }}>
          {pct < 100 && <em>{100 - pct}%</em>}
        </b>
        <i className="mk">
          <u>50%</u>
        </i>
      </div>
      <p className="nota-v" style={{ color: "inherit" }}>
        {votos} of {totalRevisores} reviewers voted.
      </p>
    </>
  );
}

export function Aviso({ tipo, children }) {
  return <div className={"aviso " + (tipo || "")}>{children}</div>;
}
