// Configuração da versão Solana. Depois de publicar o programa no Solana Playground,
// cole o "Program ID" em solana.json (campo programId).
import dados from "./solana.json";

export const SOLANA_PROGRAM_ID = dados.programId || "";
export const SOLANA_RPC = dados.rpc || "https://api.devnet.solana.com";
export const SOLANA_CLUSTER = dados.cluster || "devnet";
