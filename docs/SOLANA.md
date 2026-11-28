# OathChain na Solana (hackathon Dev3Pack, 27–29/11/2026)

Nova funcionalidade feita durante o hackathon: o OathChain ganhou um **programa Anchor na Solana (devnet)**,
um **site próprio, todo em inglês** (`frontend-solana/`), e o serviço de IA passou a verificar também os registros da Solana.
O site da Sepolia (`frontend/`) continua igual, sem nada da Solana.

| Peça | Onde |
|---|---|
| Programa (Rust/Anchor) | `solana/programs/oathchain/src/lib.rs` |
| Site Solana (inglês) | `frontend-solana/` (React + Vite, carteira Phantom) |
| Cliente JS (sem IDL, Borsh na mão) | `frontend-solana/src/solana/cliente.js` (cópia igual em `servico/src/solanaCliente.js`) |
| Endereço do programa | `frontend-solana/src/solana/solana.json` |
| Serviço de IA na Solana | `servico/src/solana.js` (`npm run solana`, ou junto do `npm start`) |

## Como funciona

1. **Registrar** (`registrar_afirmacao` / `registrar_promessa`): qualquer carteira grava o conteúdo (até 600 bytes, um JSON com texto, tema, estado e cidade) numa conta PDA `["registro", n]`.
2. **IA** (`registrar_verificacao_ia`): só a carteira do agente (gravada na `config`). Grava veredito, confiança e o **hash keccak256 do relatório** dos 4 agentes (relatório no IPFS).
   Confiança ≥ 70% e não "Inconclusiva" → **Provisória**, com janela de recurso. Senão vai direto para os revisores.
3. **Recurso** (`recorrer_da_ia`): autor ou revisor, com motivo. Sem recurso, qualquer pessoa chama `confirmar_ia` depois da janela.
4. **Voto aberto** (`votar`): revisor ativo, não pode ser o autor, justificativa ≥ 40 caracteres + link http. A conta PDA `["voto", registro, carteira]` impede voto duplo.
5. **Finalizar** (`finalizar`): depois do prazo ou quando todos votaram. Maioria = mais de 50% dos revisores da rodada; sem maioria = "No consensus".

**Diferenças da versão Sepolia, já que é a 1ª versão Solana:** sem sorteio de júri (todos os revisores ativos votam), sem voto secreto, sem contestação depois do veredito, sem anexar fontes e sem candidatura com depósito (o admin cadastra revisores, que é a porta de teste). Qualquer carteira registra.

---

## Passo a passo para publicar

### 1. Carteira Phantom na devnet
1. Instale a Phantom (https://phantom.com) no navegador.
2. Configurações → **Configurações de desenvolvedor** → ligue o **Modo de rede de teste** → escolha **Solana Devnet**.
3. Crie 3 contas na Phantom (botão de contas → "Adicionar conta"): **Admin**, **Revisor 1** e **Revisor 2**.
4. Pegue SOL de teste para cada uma em https://faucet.solana.com (entrar com o GitHub libera mais SOL).

### 2. Publicar o programa no Solana Playground
1. Abra https://beta.solpg.io → **Create a new project** → nome `oathchain` → framework **Anchor (Rust)** → Create.
2. Abra `src/lib.rs` no Playground, apague tudo e cole o conteúdo de `solana/programs/oathchain/src/lib.rs`.
3. Embaixo à esquerda, clique em **Not connected** → crie a carteira do Playground → **salve o arquivo da chave** que ele oferece.
4. Confira que a rede é **devnet** (ícone de engrenagem → Endpoint → devnet).
5. SOL para o deploy, uns 3 a 5 SOL: no terminal do Playground digite `solana airdrop 2` (repita) ou mande pela faucet para o endereço da carteira do Playground.
6. Aba **Build & Deploy** (ícone de ferramenta) → **Build**. Se der erro, copie a mensagem inteira e mande para o Claude.
7. **Deploy**. No fim aparece o **Program ID**. Copie.

### 3. Ligar o site ao programa
Cole o Program ID em `frontend-solana/src/solana/solana.json`:
```json
{ "programId": "COLE_AQUI", "rpc": "https://api.devnet.solana.com", "cluster": "devnet" }
```
No PowerShell:
```powershell
cd "C:\Users\JOAO PAULO\OathChain\frontend-solana"
npm install
npm run dev
```
Abra o endereço que aparecer (normalmente http://localhost:5173).

### 4. Carteira do agente de IA
```powershell
cd "C:\Users\JOAO PAULO\OathChain\servico"
npm install
npm run solana:carteira
```
O comando cria a carteira, grava a chave em `servico/.env` (que não vai para o Git) e mostra **só o endereço público**.
Mande uns 0,5 SOL de teste para esse endereço pela faucet. No `servico/.env`, acrescente:
```
SOLANA_PROGRAM_ID=COLE_O_PROGRAM_ID
```

### 5. Inicializar e cadastrar revisores (no site, conta **Admin** da Phantom)
1. **Connect Phantom** → menu **Get involved** → card "The program is deployed: initialize it". Cole o **endereço público do agente** → **Initialize**. Os prazos já vêm com 5 minutos, para a demo.
2. No **Admin panel**, que aparece embaixo, adicione os endereços de **Revisor 1** e **Revisor 2** (**Add reviewer**).

### 6. Ligar o serviço de IA
```powershell
cd "C:\Users\JOAO PAULO\OathChain\servico"
npm run solana
```
Ele olha o programa a cada 30 s, verifica as afirmações novas, grava o veredito e também confirma e finaliza sozinho quando o prazo acaba.
> Se o serviço também estiver no Render com as mesmas variáveis, rode **só um** dos dois. Os dois juntos fazem o trabalho em dobro.
> Para o Render: em Environment, adicione `SOLANA_PROGRAM_ID` e `SOLANA_CHAVE_AGENTE`, com o mesmo valor do `.env`, e dê push no código.

### 7. Publicar o site Solana (projeto NOVO na Vercel)
```powershell
cd "C:\Users\JOAO PAULO\OathChain"
git add frontend-solana solana servico docs/SOLANA.md CLAUDE.md .gitignore
git commit -m "OathChain on Solana: Anchor program, English site and AI service"
git push
```
Na Vercel: **Add New → Project** → escolha o repositório OathChain → em **Root Directory** escolha `frontend-solana` → Framework **Vite** → **Deploy**.
O projeto antigo (`oath-chain.vercel.app`, pasta `frontend`) continua como estava.
Dica: em Settings → Domains dá para trocar o nome para algo como `oathchain-solana.vercel.app`.

---

## Roteiro do vídeo (3 a 4 min, em inglês, porque o site é em inglês)

| Tempo | Tela | O que falar |
|---|---|---|
| 0:00–0:25 | Abertura do site, rolando | "Public claims and promises get lost and rewritten. OathChain is a public ledger on Solana where every claim is checked by AI first and, if anyone disagrees, by human reviewers. Everything stays on-chain." |
| 0:25–0:50 | `lib.rs` no Playground ou no VS Code | "During the hackathon I brought OathChain to Solana: an Anchor program with a PDA for every record, vote and reviewer." Mostre `registrar_afirmacao`, `registrar_verificacao_ia` e `votar`. |
| 0:50–1:20 | Explore → **Record a claim** (conta Admin) | Registre uma afirmação real e checável. Mostre a Phantom assinando e o link "See the transaction". |
| 1:20–2:00 | Terminal com `npm run solana`, depois a página do registro | "Four AI agents debate: a researcher, a source evaluator, an analyst and a contrarian. The service writes the verdict, the confidence and the report's keccak256 hash to Solana." Clique em "Read the report and check the hash". |
| 2:00–2:40 | Conta Revisor 1 | "The AI verdict is provisional. Any reviewer can appeal." Recorra (Appeal). Depois vote com justificativa e fonte. "Nobody is punished for disagreeing with the majority; a vote just needs a reason and a source." |
| 2:40–3:10 | Conta Revisor 2, depois **Finalize** | Vote. Mostre que finaliza quando todos votaram. Abra a conta do registro no Solana Explorer. Mostre a estante e o mapa. |
| 3:10–3:40 | Início do site | "Why Solana: each transaction costs a fraction of a cent in fees and confirms in under a second; a record keeps a small rent deposit of about 0.006 SOL. Next steps: a randomly drawn jury with VRF, reviewer deposits and mainnet." |

**Dica:** faça um ensaio completo antes de gravar. Os prazos de 5 minutos são definidos na inicialização e podem ser mudados no Admin panel.
