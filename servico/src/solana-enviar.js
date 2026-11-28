// Envia SOL de teste da carteira do agente (SOLANA_CHAVE_AGENTE no .env) para outra carteira.
// Uso: npm run solana:enviar -- <endereco_destino> <quantidade_SOL> [devnet|testnet]
// A chave privada nunca aparece na tela.
import "dotenv/config";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import bs58 from "bs58";

const [destino, qtd, rede = process.env.SOLANA_CLUSTER || "testnet"] = process.argv.slice(2);
if (!destino || !qtd) {
  console.error("Uso: npm run solana:enviar -- <endereco_destino> <quantidade_SOL> [devnet|testnet]");
  process.exit(1);
}
const chave = (process.env.SOLANA_CHAVE_AGENTE || "").trim();
if (!chave) { console.error("Falta SOLANA_CHAVE_AGENTE no .env (rode npm run solana:carteira)."); process.exit(1); }
const agente = Keypair.fromSecretKey(chave.startsWith("[") ? Uint8Array.from(JSON.parse(chave)) : bs58.decode(chave));
const conn = new Connection(`https://api.${rede}.solana.com`, "confirmed");

const antes = await conn.getBalance(agente.publicKey);
console.log(`Rede: ${rede} · agente ${agente.publicKey.toBase58()} tem ${antes / LAMPORTS_PER_SOL} SOL`);
const lamports = Math.round(Number(qtd) * LAMPORTS_PER_SOL);
if (lamports + 10000 > antes) { console.error("Saldo insuficiente para essa quantidade."); process.exit(1); }
const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: agente.publicKey, toPubkey: new PublicKey(destino), lamports }));
const sig = await sendAndConfirmTransaction(conn, tx, [agente]);
console.log(`Enviado ${qtd} SOL para ${destino}`);
console.log(`https://explorer.solana.com/tx/${sig}?cluster=${rede}`);
console.log(`Agente ficou com ${(await conn.getBalance(agente.publicKey)) / LAMPORTS_PER_SOL} SOL`);
