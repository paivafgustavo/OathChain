// Cliente do programa OathChain na Solana (solana/programs/oathchain/src/lib.rs).
//
// Não usa o IDL do Anchor: monta as instruções e lê as contas "na mão" (formato Borsh),
// para não depender da versão do Anchor. O mesmo arquivo é usado pelo site e pelo serviço de IA
// (servico/src/solanaCliente.js é uma cópia de frontend-solana/src/solana/cliente.js: mantenha iguais).
//
// Como o Anchor identifica cada coisa:
//   instrução: 8 primeiros bytes de sha256("global:<nome_da_funcao>")
//   conta:     8 primeiros bytes de sha256("account:<NomeDaStruct>")

import { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";
import { Buffer } from "buffer";

// Same order as the program's Erro enum (codes 6000, 6001...)
const ERROS = [
  "Window must be greater than zero", "Invalid confidence (0 to 100)", "Admin only", "AI verifier agent only",
  "Reference period required (up to 40 bytes)", "Text required (up to 600 bytes)", "Text too long", "Deadline must be in the future",
  "The promise deadline has not passed yet", "The AI only verifies claims", "Promises only", "Invalid state for this action",
  "Invalid verdict for this type", "Report required", "There is no provisional verdict", "Appeal window closed",
  "Appeal window still open", "Not allowed", "Reason must be 10 to 300 characters", "Only active reviewers can vote",
  "The author cannot vote on their own record", "Voting closed", "Justification needs at least 40 characters",
  "Source link must start with http", "Wait for the voting deadline or for everyone to vote", "Numeric overflow",
];

// ---------------------------------------------------------------- hash (sha256) com cache

const cacheDisc = new Map();
async function sha8(texto) {
  if (cacheDisc.has(texto)) return cacheDisc.get(texto);
  const h = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)));
  const d = Buffer.from(h.slice(0, 8));
  cacheDisc.set(texto, d);
  return d;
}

// ---------------------------------------------------------------- Borsh: escrever

class Escritor {
  constructor() { this.partes = []; }
  u8(v) { this.partes.push(Buffer.from([v & 255])); return this; }
  bool(v) { return this.u8(v ? 1 : 0); }
  u64(v) { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); this.partes.push(b); return this; }
  i64(v) { const b = Buffer.alloc(8); b.writeBigInt64LE(BigInt(v)); this.partes.push(b); return this; }
  str(s) {
    const t = Buffer.from(String(s), "utf8");
    const n = Buffer.alloc(4); n.writeUInt32LE(t.length);
    this.partes.push(n, t); return this;
  }
  pk(p) { this.partes.push(new PublicKey(p).toBuffer()); return this; }
  bytes32(b) {
    const x = Buffer.from(b);
    if (x.length !== 32) throw new Error("Expected 32 bytes");
    this.partes.push(x); return this;
  }
  fim() { return Buffer.concat(this.partes); }
}

// ---------------------------------------------------------------- Borsh: ler

class Leitor {
  constructor(buf) { this.b = Buffer.from(buf); this.o = 8; } // pula o discriminador
  u8() { return this.b.readUInt8(this.o++); }
  bool() { return this.u8() === 1; }
  u16() { const v = this.b.readUInt16LE(this.o); this.o += 2; return v; }
  u32() { const v = this.b.readUInt32LE(this.o); this.o += 4; return v; }
  u64() { const v = this.b.readBigUInt64LE(this.o); this.o += 8; return Number(v); }
  i64() { const v = this.b.readBigInt64LE(this.o); this.o += 8; return Number(v); }
  str() { const n = this.u32(); const s = this.b.subarray(this.o, this.o + n).toString("utf8"); this.o += n; return s; }
  pk() { const p = new PublicKey(this.b.subarray(this.o, this.o + 32)); this.o += 32; return p.toBase58(); }
  bytes32() { const h = "0x" + this.b.subarray(this.o, this.o + 32).toString("hex"); this.o += 32; return h; }
}

const LER = {
  Config: (l) => ({
    admin: l.pk(), agente: l.pk(), totalRegistros: l.u64(), totalRevisores: l.u32(),
    janelaRecurso: l.i64(), janelaVotacao: l.i64(), limiteConfianca: l.u8(), bump: l.u8(),
  }),
  Revisor: (l) => ({ quem: l.pk(), ativo: l.bool(), votos: l.u32(), bump: l.u8() }),
  Registro: (l) => {
    const r = {
      id: l.u64(), autor: l.pk(), tipo: l.u8(), estado: l.u8(), assunto: l.str(), referencia: l.str(), texto: l.str(),
      criadoEm: l.i64(), prazo: l.i64(), vereditoIA: l.u8(), confiancaIA: l.u8(), hashRelatorio: l.bytes32(),
      urlRelatorio: l.str(), iaEm: l.i64(), fimRecurso: l.i64(), fimVotacao: l.i64(), revisoresNaRodada: l.u32(),
    };
    r.votos = Array.from({ length: 7 }, () => l.u16());
    r.totalVotos = l.u16();
    r.resultado = l.u8();
    r.finalizadoEm = l.i64();
    r.bump = l.u8();
    return r;
  },
  Voto: (l) => ({
    registro: l.pk(), revisor: l.pk(), veredito: l.u8(), justificativa: l.str(), linkFonte: l.str(), em: l.i64(), bump: l.u8(),
  }),
};

// ---------------------------------------------------------------- cliente

export function criarCliente({ rpc, programId }) {
  const connection = new Connection(rpc, "confirmed");
  const programa = new PublicKey(programId);
  const pda = (...seeds) => PublicKey.findProgramAddressSync(seeds, programa)[0];

  const pdas = {
    config: () => pda(Buffer.from("config")),
    revisor: (quem) => pda(Buffer.from("revisor"), new PublicKey(quem).toBuffer()),
    // n = total_registros ANTES de criar (o registro #1 usa n = 0)
    registro: (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return pda(Buffer.from("registro"), b); },
    voto: (registro, quem) => pda(Buffer.from("voto"), new PublicKey(registro).toBuffer(), new PublicKey(quem).toBuffer()),
  };

  async function decodificar(nome, dados) {
    const disc = await sha8("account:" + nome);
    if (!dados || dados.length < 8 || !Buffer.from(dados).subarray(0, 8).equals(disc)) return null;
    return LER[nome](new Leitor(dados));
  }

  async function lerConta(nome, endereco) {
    const info = await connection.getAccountInfo(new PublicKey(endereco));
    return info ? decodificar(nome, info.data) : null;
  }

  /** Lê TODAS as contas do programa uma vez e separa por tipo (barato numa rede de testes). */
  async function lerTudo() {
    const contas = await connection.getProgramAccounts(programa);
    const saida = { config: null, registros: [], revisores: [], votos: [] };
    for (const { pubkey, account } of contas) {
      for (const nome of ["Registro", "Voto", "Revisor", "Config"]) {
        const v = await decodificar(nome, account.data);
        if (!v) continue;
        v.endereco = pubkey.toBase58();
        if (nome === "Config") saida.config = v;
        else saida[{ Registro: "registros", Voto: "votos", Revisor: "revisores" }[nome]].push(v);
        break;
      }
    }
    saida.registros.sort((a, b) => b.id - a.id);
    return saida;
  }

  async function ix(nome, contas, dados = Buffer.alloc(0)) {
    return new TransactionInstruction({
      programId: programa,
      keys: contas.map(([pubkey, isSigner, isWritable]) => ({ pubkey: new PublicKey(pubkey), isSigner, isWritable })),
      data: Buffer.concat([await sha8("global:" + nome), dados]),
    });
  }
  const SYS = SystemProgram.programId;
  const cfg = () => pdas.config();

  const instrucoes = {
    inicializar: (admin, agente, janelaRecurso, janelaVotacao) => ix("inicializar",
      [[cfg(), false, true], [admin, true, true], [SYS, false, false]],
      new Escritor().pk(agente).i64(janelaRecurso).i64(janelaVotacao).fim()),
    configurar: (admin, agente, janelaRecurso, janelaVotacao, limite) => ix("configurar",
      [[cfg(), false, true], [admin, true, false]],
      new Escritor().pk(agente).i64(janelaRecurso).i64(janelaVotacao).u8(limite).fim()),
    adicionarRevisor: (admin, quem) => ix("adicionar_revisor",
      [[cfg(), false, true], [pdas.revisor(quem), false, true], [admin, true, true], [SYS, false, false]],
      new Escritor().pk(quem).fim()),
    alterarRevisor: (admin, quem, ativo) => ix("alterar_revisor",
      [[cfg(), false, true], [pdas.revisor(quem), false, true], [admin, true, false]],
      new Escritor().bool(ativo).fim()),
    registrarAfirmacao: (autor, n, { assunto, referencia, texto }) => ix("registrar_afirmacao",
      [[cfg(), false, true], [pdas.registro(n), false, true], [autor, true, true], [SYS, false, false]],
      new Escritor().str(assunto).str(referencia).str(texto).fim()),
    registrarPromessa: (autor, n, { assunto, texto, prazo }) => ix("registrar_promessa",
      [[cfg(), false, true], [pdas.registro(n), false, true], [autor, true, true], [SYS, false, false]],
      new Escritor().str(assunto).str(texto).i64(prazo).fim()),
    registrarVerificacaoIA: (agente, registro, { veredito, confianca, hash, url }) => ix("registrar_verificacao_ia",
      [[cfg(), false, false], [registro, false, true], [agente, true, false]],
      new Escritor().u8(veredito).u8(confianca).bytes32(hash).str(url).fim()),
    // Conta opcional do Anchor: quando não há revisor, passa o próprio endereço do programa
    recorrerDaIA: (quem, registro, ehRevisor, motivo) => ix("recorrer_da_ia",
      [[cfg(), false, false], [registro, false, true], [ehRevisor ? pdas.revisor(quem) : programa, false, false], [quem, true, false]],
      new Escritor().str(motivo).fim()),
    confirmarIA: (registro) => ix("confirmar_ia", [[cfg(), false, false], [registro, false, true]]),
    abrirVerificacao: (registro) => ix("abrir_verificacao", [[cfg(), false, false], [registro, false, true]]),
    votar: (eleitor, registro, { veredito, justificativa, linkFonte }) => ix("votar",
      [[registro, false, true], [pdas.revisor(eleitor), false, true], [pdas.voto(registro, eleitor), false, true], [eleitor, true, true], [SYS, false, false]],
      new Escritor().u8(veredito).str(justificativa).str(linkFonte).fim()),
    finalizar: (registro) => ix("finalizar", [[cfg(), false, false], [registro, false, true]]),
  };

  /**
   * Envia uma transação. `assinar(tx)` devolve a transação assinada
   * (no site: a carteira Phantom; no serviço: a chave do agente).
   */
  async function enviar(pagador, ixs, assinar) {
    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
    const tx = new Transaction({ feePayer: new PublicKey(pagador), blockhash, lastValidBlockHeight });
    for (const i of ixs) tx.add(await i);
    try {
      const assinada = await assinar(tx);
      const sig = await connection.sendRawTransaction(assinada.serialize());
      const conf = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (conf.value.err) throw new Error("Transaction failed: " + JSON.stringify(conf.value.err));
      return sig;
    } catch (e) {
      throw new Error(explicarErro(e));
    }
  }

  return { connection, programa, pdas, lerConta, lerTudo, instrucoes, enviar };
}

/** Transforma o erro da Solana em uma frase legível. */
export function explicarErro(e) {
  const texto = [e?.message, ...(e?.logs || []), ...(e?.transactionLogs || [])].filter(Boolean).join("\n");
  const msg = texto.match(/Error Message: ([^\n.]+)/);
  if (msg) return msg[1];
  const cod = texto.match(/custom program error: 0x([0-9a-f]+)/i);
  if (cod) {
    const n = parseInt(cod[1], 16);
    if (n >= 6000 && ERROS[n - 6000]) return ERROS[n - 6000];
    if (n === 0) return "This account already exists (you already voted, or the reviewer is already registered)";
  }
  if (/insufficient|debit an account/i.test(texto)) return "Not enough test SOL. Get some at https://faucet.solana.com (devnet).";
  if (/User rejected/i.test(texto)) return "You cancelled in the wallet.";
  return e?.message || String(e);
}

export const explorador = (tipo, valor, cluster = "devnet") => `https://explorer.solana.com/${tipo}/${valor}?cluster=${cluster}`;
