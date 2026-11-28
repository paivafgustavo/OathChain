// Everything the screens need: wallet (Phantom), program summary and records, read from Solana devnet.
import { useCallback, useEffect, useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { criarCliente } from "./solana/cliente";
import { SOLANA_PROGRAM_ID, SOLANA_RPC } from "./solana/config";
import { montarRegistro } from "./oathchain";

function carteira() {
  if (typeof window === "undefined") return null;
  return window.phantom?.solana || window.solflare || window.solana || null;
}

const CHAVE_DESCONECTADO = "oathchain-sol-disconnected";
const desconectadoAqui = () => { try { return localStorage.getItem(CHAVE_DESCONECTADO) === "1"; } catch { return false; } };
const marcarDesconectado = (sim) => { try { if (sim) localStorage.setItem(CHAVE_DESCONECTADO, "1"); else localStorage.removeItem(CHAVE_DESCONECTADO); } catch { /* no storage */ } };

export function useDados() {
  const cliente = useMemo(() => {
    try { return SOLANA_PROGRAM_ID ? criarCliente({ rpc: SOLANA_RPC, programId: SOLANA_PROGRAM_ID }) : null; } catch { return null; }
  }, []);
  const [conta, setConta] = useState(null);
  const [bruto, setBruto] = useState({ config: null, registros: [], revisores: [], votos: [] });
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [saldo, setSaldo] = useState(null);
  const [publicado, setPublicado] = useState(null); // o Program ID existe mesmo nesta rede?
  const [agoraMs, setAgoraMs] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setAgoraMs(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  const atualizar = useCallback(async (opcoes) => {
    const silencioso = opcoes?.silencioso === true;
    if (!cliente) { setCarregando(false); return; }
    if (!silencioso) { setCarregando(true); setErro(""); }
    try {
      const info = await cliente.connection.getAccountInfo(cliente.programa);
      setPublicado(!!info?.executable);
      setBruto(await cliente.lerTudo());
      setAgoraMs(Date.now());
    } catch (e) {
      console.error(e);
      if (!silencioso) setErro("Could not read the Solana program. Check the Program ID (src/solana/solana.json) and the network.");
    } finally {
      if (!silencioso) setCarregando(false);
    }
  }, [cliente]);

  // First read + automatic re-read every 15 s while the tab is visible
  useEffect(() => {
    atualizar();
    let rodando = false;
    const reler = async () => {
      if (rodando || document.visibilityState !== "visible") return;
      rodando = true;
      try { await atualizar({ silencioso: true }); } finally { rodando = false; }
    };
    const t = setInterval(reler, 15000);
    document.addEventListener("visibilitychange", reler);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", reler); };
  }, [atualizar]);

  // Reconnect silently if the wallet already trusts this site
  useEffect(() => {
    const w = carteira();
    if (!w || desconectadoAqui()) return undefined;
    w.connect?.({ onlyIfTrusted: true }).then((r) => setConta((r?.publicKey || w.publicKey)?.toString() || null)).catch(() => {});
    const aoMudar = (pk) => setConta(pk ? pk.toString() : null);
    w.on?.("accountChanged", aoMudar);
    return () => w.off?.("accountChanged", aoMudar);
  }, []);

  useEffect(() => {
    if (!cliente || !conta) { setSaldo(null); return; }
    cliente.connection.getBalance(new PublicKey(conta)).then((l) => setSaldo(l / 1e9)).catch(() => setSaldo(null));
  }, [cliente, conta, bruto]);

  async function conectar() {
    setErro("");
    const w = carteira();
    if (!w) {
      setErro("No Solana wallet found. Install Phantom (phantom.com), switch it to Devnet and reload the page.");
      return;
    }
    try {
      marcarDesconectado(false);
      const r = await w.connect();
      setConta((r?.publicKey || w.publicKey).toString());
    } catch (e) {
      console.error(e);
      setErro("The connection was cancelled or failed.");
    }
  }

  async function desconectar() {
    marcarDesconectado(true);
    try { await carteira()?.disconnect?.(); } catch { /* ignore */ }
    setConta(null);
  }

  /** Sends instructions signed by the wallet, then re-reads. Returns the transaction signature. */
  async function enviar(ixs) {
    const w = carteira();
    if (!w || !conta) throw new Error("Connect your wallet first.");
    const sig = await cliente.enviar(conta, ixs, (tx) => w.signTransaction(tx));
    await atualizar({ silencioso: true });
    return sig;
  }

  const meuRevisor = bruto.revisores.find((r) => r.quem === conta && r.ativo);
  const euSouRevisor = !!meuRevisor;
  const registros = useMemo(
    () => bruto.registros.map((r) => montarRegistro(r, bruto.votos.filter((v) => v.registro === r.endereco), conta, euSouRevisor)),
    [bruto, conta, euSouRevisor]
  );
  const c = bruto.config;
  const resumo = c
    ? {
        totalRegistros: c.totalRegistros,
        revisoresAtivos: c.totalRevisores,
        tamanhoJuri: c.totalRevisores,
        janelaRevisaoIA: c.janelaRecurso,
        janelaVotacao: c.janelaVotacao,
        limiteConfianca: c.limiteConfianca,
        agenteVerificador: c.agente,
        admin: c.admin,
        totalVotos: bruto.votos.length,
        euSouRevisor,
        euSouAdmin: !!conta && conta === c.admin,
      }
    : null;

  return {
    cliente,
    ix: cliente?.instrucoes,
    conta,
    saldo,
    resumo,
    inicializado: !!c,
    publicado,
    registros,
    revisores: bruto.revisores,
    carregando,
    erro,
    enderecoValido: !!cliente,
    agoraMs,
    agora: Math.floor(agoraMs / 1000),
    euSouRevisor,
    atualizar,
    conectar,
    desconectar,
    enviar,
  };
}
