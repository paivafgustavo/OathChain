// Helpers: readable names, formatting, record status and conversion of Solana accounts
// into the shape every screen uses (the same shape the Sepolia site used).
import { ST } from "./dados";

export const TIPOS = ["Claim", "Promise"];
export const ESTADOS = ["Awaiting AI", "Under review", "Finalized", "No consensus", "Provisional (AI)"];
export const VEREDITOS = ["—", "True", "False", "Inconclusive", "Kept", "Partially kept", "Broken"];
// Verdicts each type accepts (same numbers as the on-chain program)
export const VEREDITOS_DO_TIPO = [[1, 2, 3], [4, 5, 6]];

// ---------------------------------------------------------------- formatting

export function abreviar(endereco) {
  if (!endereco) return "";
  return endereco.slice(0, 4) + "…" + endereco.slice(-4);
}

export function formatarData(segundos) {
  const n = Number(segundos);
  if (!n) return "—";
  return new Date(n * 1000).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

export function formatarDia(segundos) {
  const n = Number(segundos);
  if (!n) return "—";
  return new Date(n * 1000).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

export function formatarDuracao(segundos) {
  const n = Number(segundos);
  if (n >= 86400) {
    const d = n / 86400;
    return (Number.isInteger(d) ? d : d.toFixed(1)) + (d === 1 ? " day" : " days");
  }
  if (n >= 3600) {
    const h = Math.round(n / 3600);
    return h + (h === 1 ? " hour" : " hours");
  }
  const m = Math.max(1, Math.round(n / 60));
  return m + (m === 1 ? " minute" : " minutes");
}

export function restante(fim, agora) {
  const falta = Number(fim) - agora;
  if (falta <= 0) return "0 minutes";
  if (falta < 60) return falta + " seconds";
  return formatarDuracao(falta);
}

// ---------------------------------------------------------------- record content
// The on-chain "texto" field holds a small JSON: { texto, criterios, subassunto, uf, cidade }.

export function montarConteudo(c) {
  const obj = { texto: c.texto.trim() };
  for (const campo of ["criterios", "subassunto", "uf", "cidade"]) {
    const valor = (c[campo] || "").trim();
    if (valor) obj[campo] = valor;
  }
  return JSON.stringify(obj);
}

export function lerConteudo(bruto) {
  const vazio = { criterios: "", subassunto: "", uf: "", cidade: "" };
  try {
    const obj = JSON.parse(bruto);
    if (obj && typeof obj.texto === "string") return { ...vazio, ...obj };
  } catch {
    // plain text
  }
  return { ...vazio, texto: bruto };
}

function anoDe(referencia, criadoEm) {
  const m = /(19|20)\d{2}/.exec(referencia || "");
  if (m) return Number(m[0]);
  return new Date(Number(criadoEm) * 1000).getFullYear();
}

// ---------------------------------------------------------------- status (book colors)

export function statusDoVeredito(r) {
  switch (r.resultado) {
    case 1:
    case 4:
      return "v";
    case 2:
    case 6:
      return "f";
    case 5:
      return "p";
    default:
      return "s";
  }
}

// On Solana a finalized verdict is final right away (no post-verdict challenge round yet)
export function definitivo(r) {
  return r.estado === 2;
}

export function statusDe(r) {
  if (r.estado === 0) return "r";
  if (r.estado === 4) return "i";
  if (r.estado === 1) return "w";
  if (r.estado === 3) return "s";
  return statusDoVeredito(r);
}

export function rotuloStatus(r) {
  const k = statusDe(r);
  if (k === "v" || k === "f" || k === "p") return VEREDITOS[r.resultado];
  if (k === "i") return `Provisional (AI): ${VEREDITOS[r.ia?.veredito || 0]}`;
  if (k === "r" && r.tipo === 1) return "Awaiting deadline";
  if (k === "s" && r.estado === 2) return VEREDITOS[r.resultado];
  return ST[k][0];
}

// ---------------------------------------------------------------- Solana -> screens

const SUBJECTS = ["Education", "Economy", "Sanitation", "Health", "Security", "Environment"];

/** Turns what the program stores into what the screens expect. */
export function montarRegistro(conta, votosDoRegistro, eu, euSouRevisor) {
  const meta = lerConteudo(conta.texto);
  const vs = VEREDITOS_DO_TIPO[conta.tipo] || [1, 2, 3];
  const contagem = vs.map((v) => ({ veredito: v, qtd: conta.votos[v] || 0 }));
  const meu = eu ? votosDoRegistro.find((v) => v.revisor === eu) : null;
  const euSouAutor = !!eu && conta.autor === eu;
  return {
    id: conta.id,
    endereco: conta.endereco,
    autor: conta.autor,
    tipo: conta.tipo,
    texto: meta.texto,
    criterios: meta.criterios,
    assunto: SUBJECTS.includes(conta.assunto) ? conta.assunto : "Other",
    subassunto: meta.subassunto,
    uf: meta.uf,
    cidade: meta.cidade,
    referencia: conta.referencia,
    ano: anoDe(conta.referencia, conta.criadoEm),
    prazo: conta.prazo,
    criadoEm: conta.criadoEm,
    estado: conta.estado,
    rodada: 1,
    resultado: conta.resultado,
    totalRevisores: conta.revisoresNaRodada,
    fimVotacao: conta.fimVotacao,
    finalizadoEm: conta.finalizadoEm,
    fimContestacao: conta.finalizadoEm,
    substitui: 0,
    superadaPor: 0,
    contagem,
    totalVotos: conta.totalVotos,
    votos: [...votosDoRegistro].sort((a, b) => a.em - b.em),
    meuVoto: meu ? meu.veredito : 0,
    euSouAutor,
    euSouRevisor,
    euPossoVotar: euSouRevisor && !euSouAutor,
    ia: conta.vereditoIA > 0
      ? {
          veredito: conta.vereditoIA, confianca: conta.confiancaIA, hashRelatorio: conta.hashRelatorio,
          urlRelatorio: conta.urlRelatorio, em: conta.iaEm, fimRevisao: conta.fimRecurso,
        }
      : null,
  };
}
