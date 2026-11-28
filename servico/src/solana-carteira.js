// Cria a carteira do agente de IA na Solana e grava a chave em servico/.env (SOLANA_CHAVE_AGENTE).
// A chave privada NUNCA aparece na tela: só o endereço público, que você cola no site ao inicializar.
import fs from "node:fs";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";

const ARQ = ".env";
const atual = fs.existsSync(ARQ) ? fs.readFileSync(ARQ, "utf8") : "";
if (/^SOLANA_CHAVE_AGENTE=.+/m.test(atual)) {
  const { default: dot } = await import("dotenv");
  const chave = dot.parse(atual).SOLANA_CHAVE_AGENTE;
  const kp = chave.trim().startsWith("[") ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(chave))) : Keypair.fromSecretKey(bs58.decode(chave.trim()));
  console.log("Já existe uma carteira do agente no .env. Endereço público:", kp.publicKey.toBase58());
} else {
  const kp = Keypair.generate();
  const linha = `SOLANA_CHAVE_AGENTE=${bs58.encode(kp.secretKey)}`;
  fs.writeFileSync(ARQ, (atual && !atual.endsWith("\n") ? atual + "\n" : atual) + linha + "\n");
  console.log("Carteira do agente criada e salva no .env (a chave privada não é mostrada).");
  console.log("Endereço público:", kp.publicKey.toBase58());
}
console.log("Mande SOL de teste para esse endereço em https://faucet.solana.com (devnet).");
