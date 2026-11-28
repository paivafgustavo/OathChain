// Verificação por IA dos registros feitos na SOLANA (programa solana/programs/oathchain).
//
// Faz o mesmo que o processador da Sepolia: procura afirmações "Aguardando a IA", roda os 4 agentes,
// publica o relatório (disco + IPFS opcional) e grava na Solana o veredito, a confiança e o hash
// keccak256 do relatório. Também confirma vereditos da IA cuja janela de recurso acabou e finaliza
// votações prontas (quem decide se pode é o programa; o serviço só envia a transação).
//
// .env do serviço:
//   SOLANA_PROGRAM_ID=...        endereço do programa (do Solana Playground)
//   SOLANA_CHAVE_AGENTE=...      chave privada da carteira do agente (base58 exportada da Phantom, ou [1,2,...])
//   SOLANA_RPC=https://api.devnet.solana.com   (opcional)
//
// Uso: npm run solana   (só a Solana)  |  npm start  (servidor + Sepolia + Solana, se configurada)

import "dotenv/config";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { Buffer } from "buffer";
import { criarCliente, explorador } from "./solanaCliente.js";
import { verificarAfirmacao, agenteSemResposta } from "./agentes.js";
import { montarRelatorio, publicarRelatorio } from "./relatorio.js";
import { modoDemo } from "./config.js";

const e = process.env;
export const solanaConfigurada = () => Boolean(e.SOLANA_PROGRAM_ID && e.SOLANA_CHAVE_AGENTE);
const ARQ = e.ARQUIVO_ESTADO_SOLANA || "estado-solana.json";
const NUMERO = { Verdadeira: 1, Falsa: 2, Inconclusiva: 3 };
// O site da Solana é em inglês: assunto em inglês -> especialidade do agente
const ASSUNTO_PT = { Education: "Educação", Economy: "Economia", Health: "Saúde", Security: "Segurança", Environment: "Meio_Ambiente", Sanitation: "Geral" };
// O campo texto guarda um JSON { texto, criterios, subassunto, uf, cidade }; texto simples também vale
function lerTexto(bruto) {
  try { const o = JSON.parse(bruto); if (o && typeof o.texto === "string") return o; } catch { /* texto simples */ }
  return { texto: bruto };
}
const PAUSA_SEM_COTA_MS = 10 * 60 * 1000;

function lerChave(texto) {
  const t = texto.trim();
  const bytes = t.startsWith("[") ? Uint8Array.from(JSON.parse(t)) : bs58.decode(t);
  return Keypair.fromSecretKey(bytes);
}
const lerEstado = () => { try { return JSON.parse(fs.readFileSync(ARQ, "utf8")); } catch { return { tentativas: {} }; } };
const salvarEstado = (x) => fs.writeFileSync(ARQ, JSON.stringify(x, null, 2));

let emAndamento = null;
let pausadoAte = 0;

export function rodarSolanaUmaVez(log = console.log) {
  if (!solanaConfigurada()) return Promise.resolve(0);
  if (emAndamento) return Promise.resolve(0);
  emAndamento = rodar(log).finally(() => { emAndamento = null; });
  return emAndamento;
}

async function rodar(log) {
  const rede = e.SOLANA_CLUSTER || "devnet";
  const cliente = criarCliente({ rpc: e.SOLANA_RPC || `https://api.${rede}.solana.com`, programId: e.SOLANA_PROGRAM_ID });
  const agente = lerChave(e.SOLANA_CHAVE_AGENTE);
  const eu = agente.publicKey.toBase58();
  const assinar = async (tx) => { tx.sign(agente); return tx; };
  const { config, registros } = await cliente.lerTudo();
  if (!config) { log("[Solana] Programa ainda não inicializado."); return 0; }
  if (config.agente !== eu) { log(`[Solana] Esta carteira (${eu}) não é o agente autorizado (${config.agente}). Ajuste no painel do admin.`); return 0; }

  const estado = lerEstado();
  const agora = Math.floor(Date.now() / 1000);
  let enviadas = 0;

  // Mais antigos primeiro
  for (const r of [...registros].sort((a, b) => a.id - b.id)) {
    // Ações automáticas: confirmar a IA (janela de recurso acabou) e finalizar votações prontas
    try {
      if (r.estado === 4 && agora >= r.fimRecurso) {
        const sig = await cliente.enviar(eu, [cliente.instrucoes.confirmarIA(r.endereco)], assinar);
        log(`[Solana] #${r.id}: veredito da IA confirmado (ninguém recorreu). ${explorador("tx", sig, rede)}`);
        continue;
      }
      const todos = r.revisoresNaRodada > 0 && r.totalVotos >= r.revisoresNaRodada;
      if (r.estado === 1 && (agora >= r.fimVotacao || todos)) {
        const sig = await cliente.enviar(eu, [cliente.instrucoes.finalizar(r.endereco)], assinar);
        log(`[Solana] #${r.id}: votação finalizada. ${explorador("tx", sig, rede)}`);
        continue;
      }
    } catch (err) {
      log(`[Solana] #${r.id}: ação automática recusada: ${err.message}`);
    }

    if (r.tipo !== 0 || r.estado !== 0) continue;
    if ((estado.tentativas[r.endereco] || 0) >= 3) continue;
    if (Date.now() < pausadoAte) break;

    try {
      const conteudo = lerTexto(r.texto);
      const lugar = [conteudo.cidade, conteudo.uf].filter(Boolean).join(", ");
      const texto = lugar ? `${conteudo.texto} (${lugar})` : conteudo.texto;
      log(`[Solana] Verificando afirmação #${r.id}: "${texto.slice(0, 80)}"`);
      const analise = await verificarAfirmacao({ texto, assunto: ASSUNTO_PT[r.assunto] || r.assunto, referencia: r.referencia }, { demo: modoDemo() });
      if (!analise.simulado && agenteSemResposta(analise.avisos)) {
        pausadoAte = Date.now() + PAUSA_SEM_COTA_MS;
        log(`[Solana] #${r.id}: a IA não respondeu (cota). Nada gravado; tento de novo em 10 min.`);
        break;
      }
      const rel = montarRelatorio({
        registro: { rede: "solana-devnet", programa: e.SOLANA_PROGRAM_ID, conta: r.endereco, id: r.id, autor: r.autor, texto, referencia: r.referencia },
        analise,
      });
      // A IA demora: confere de novo o estado antes de gastar uma transação
      const atual = await cliente.lerConta("Registro", r.endereco);
      if (!atual || atual.estado !== 0) { log(`[Solana] #${r.id} mudou de estado durante a análise.`); continue; }
      let url = await publicarRelatorio(rel, (m) => log("[Solana]" + m));
      if (Buffer.byteLength(url) > 120) url = url.slice(0, 120); // limite do programa
      const sig = await cliente.enviar(eu, [cliente.instrucoes.registrarVerificacaoIA(eu, r.endereco, {
        veredito: NUMERO[analise.resultado.veredito] || 3,
        confianca: Math.max(0, Math.min(100, Math.round(analise.resultado.confianca))),
        hash: Buffer.from(rel.hash.slice(2), "hex"),
        url,
      })], assinar);
      log(`[Solana] #${r.id}: ${analise.resultado.veredito} (${analise.resultado.confianca}%) ${explorador("tx", sig, rede)}`);
      enviadas += 1;
    } catch (err) {
      estado.tentativas[r.endereco] = (estado.tentativas[r.endereco] || 0) + 1;
      log(`[Solana] #${r.id} falhou (${estado.tentativas[r.endereco]}/3): ${err.message}`);
    }
    salvarEstado(estado);
  }
  return enviadas;
}

// npm run solana: roda em ciclo, só para a Solana
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!solanaConfigurada()) {
    console.error("Preencha SOLANA_PROGRAM_ID e SOLANA_CHAVE_AGENTE no servico/.env");
    process.exit(1);
  }
  const segundos = Number(e.INTERVALO_SEGUNDOS || 30);
  console.log(`[Solana] Serviço de IA olhando o programa ${e.SOLANA_PROGRAM_ID} a cada ${segundos}s (${modoDemo() ? "MODO DEMONSTRAÇÃO" : "IA real"})`);
  const ciclo = async () => { try { await rodarSolanaUmaVez(); } catch (err) { console.error("[Solana] Ciclo falhou:", err.message); } };
  ciclo();
  setInterval(ciclo, segundos * 1000);
}
