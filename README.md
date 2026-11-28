<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-fundo-escuro.png">
  <img src="docs/logo-fundo-claro.png" alt="OathChain" width="420">
</picture>

### A public ledger for promises and claims that nobody can erase

*Record. Verify. Hold accountable. Correct without erasing.*

![Solana](https://img.shields.io/badge/Solana-Anchor%20(devnet)-9945FF?logo=solana&logoColor=white)
![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity&logoColor=white)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-FFF100?logo=ethereum&logoColor=black)
![OpenZeppelin](https://img.shields.io/badge/OpenZeppelin-5.x-4E5EE4)
![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)
![Tests](https://img.shields.io/badge/tests-86%20%2B%2031%20passing-2ea44f)
![AI](https://img.shields.io/badge/AI-4%20free%20agents-14b8a6)
![Status](https://img.shields.io/badge/status-academic%20prototype-orange)
![License](https://img.shields.io/badge/license-MIT-blue)

[Solana (hackathon)](#-oathchain-on-solana-dev3pack-hackathon-2026) •
[Overview](#-overview) •
[How it works](#-how-it-works) •
[Hybrid verification](#-hybrid-verification-ai--jury) •
[Reviewers without a gatekeeper](#-reviewers-without-a-gatekeeper-application-and-probation) •
[Truth changes over time](#-truth-changes-over-time) •
[Rules](#-the-rules) •
[The website](#-the-website) •
[Getting started](#-getting-started) •
[Roadmap](#-roadmap) •
[Threats](#-threat-model) •
[Limitations](#-limitations-and-risks)

</div>

---

## ◎ OathChain on Solana (Dev3Pack Hackathon 2026)

OathChain started as an Ethereum (Sepolia) project. **During the Dev3Pack Solana University Hackathon (Nov 27–29, 2026) it was ported to Solana**, with new pieces built for it:

| New during the hackathon | Where |
|---|---|
| **Anchor program** (Rust): record claims and promises, provisional AI verdict with the report hash, appeals, open votes with a justification and a source, finalization by majority | [`solana/programs/oathchain/src/lib.rs`](solana/programs/oathchain/src/lib.rs) |
| **A dedicated website in English**, using the Phantom wallet: bookshelf, map of Brazil, timeline, record page with the AI panel and the reviewers' vote, admin panel | [`frontend-solana/`](frontend-solana/) |
| **JS client without an IDL**: builds instructions and decodes accounts with Borsh by hand, so it does not depend on the Anchor version | [`frontend-solana/src/solana/cliente.js`](frontend-solana/src/solana/cliente.js) |
| **AI service writing to Solana**: the same 4 agents verify Solana records and write the verdict on-chain; they also confirm and finalize records automatically | [`servico/src/solana.js`](servico/src/solana.js) |

**Live website:** **[oathchain-solana.vercel.app](https://oathchain-solana.vercel.app)** (use Phantom in Solana Devnet mode)

**Program ID (devnet):** [`DPSvGAqS1pcKwmdNZMmDHoKYQBrvyQNwYRRM6neJzkXx`](https://explorer.solana.com/address/DPSvGAqS1pcKwmdNZMmDHoKYQBrvyQNwYRRM6neJzkXx?cluster=devnet)

### Program design

| Account (PDA) | Seeds | Holds |
|---|---|---|
| `Config` | `["config"]` | admin, AI agent wallet, record counter, number of active reviewers, appeal and voting windows, AI confidence threshold |
| `Revisor` | `["revisor", wallet]` | reviewer wallet, active flag, number of votes |
| `Registro` | `["registro", n]` | author, type, status, subject, period, content (JSON up to 600 bytes), AI verdict, confidence, **keccak256 hash of the AI report**, report URL (IPFS), deadlines, vote count, result |
| `Voto` | `["voto", record, wallet]` | verdict, justification (≥ 40 characters), source link. `init` makes double voting impossible |

| Instruction | Who | What it does |
|---|---|---|
| `inicializar` / `configurar` | admin | Creates the config; changes the AI agent and the windows |
| `adicionar_revisor` / `alterar_revisor` | admin | Adds, removes or restores a reviewer (test phase) |
| `registrar_afirmacao` / `registrar_promessa` | any wallet | Records a claim (with its reference period) or a promise (with a deadline) |
| `registrar_verificacao_ia` | AI agent only | Writes verdict, confidence and report hash. Confidence ≥ 70% and not inconclusive → **Provisional** with an appeal window; otherwise it goes straight to the reviewers |
| `recorrer_da_ia` | author or reviewer | Appeals a provisional verdict, sending it to the human reviewers |
| `confirmar_ia` | anyone | After the window with no appeal, the AI verdict becomes final |
| `abrir_verificacao` | anyone | Opens the reviewers' vote on a promise once its deadline has passed |
| `votar` | active reviewer (not the author) | Open vote, with a justification and a source, in one transaction |
| `finalizar` | anyone | After the deadline, or as soon as every reviewer has voted. More than 50% of reviewers → verdict; otherwise **No consensus** |

### Why Solana

- **Cost:** each transaction fee is 0.000005 SOL (a fraction of a cent). A record account holds a rent deposit of about 0.0056 SOL (970 bytes) and a vote about 0.0036 SOL; moving the text to IPFS would shrink that deposit, and closing accounts would return it.
- **Speed:** confirmation in under a second. The AI verdict shows up on the page minutes after a record is created.
- **Simple, auditable state:** every record, vote and reviewer is a PDA that anyone can inspect on Solana Explorer.

### What the Solana version does not have yet

The Solana port is the first version. Compared with the Sepolia contracts below, it does not yet have the randomly drawn jury, the secret vote (commit-reveal), challenges after a verdict, attached sources, or the reviewer application with a deposit and a probation period (the admin adds reviewers during the test phase). These are the next steps, along with VRF randomness for the jury draw.

### Run the Solana version

Full step-by-step guide (in Portuguese): [docs/SOLANA.md](docs/SOLANA.md).

```powershell
# 1. Website (paste the Program ID in frontend-solana/src/solana/solana.json)
cd frontend-solana
npm install
npm run dev

# 2. AI agent wallet + service (SOLANA_PROGRAM_ID and SOLANA_CLUSTER=devnet in servico/.env)
cd servico
npm install
npm run solana:carteira    # creates the agent wallet and saves the key to .env without printing it
npm run solana             # watches the program and writes the AI verdicts
```

The program is deployed with [Solana Playground](https://beta.solpg.io) (Anchor). Use Phantom in **Solana Devnet** mode.

---

## 📖 Overview

**OathChain** is a smart contract, with a website on top, that works as a **public ledger of verified claims and promises**.

Anyone can **read** it. Verification is **hybrid**: four **AI agents** (100% free) research the sources and give a **provisional** verdict in minutes; **humans** only step in on appeal, in a **randomly drawn jury** that votes openly, each vote with a justification and a source (Sepolia version; a secret commit-reveal vote can be turned on). The result is stored on the blockchain with **date, author, AI report and full history**, and nobody can erase or rewrite the past.

- 🗣️ **Claim:** a statement about a fact, always tied to a **reference period** (for example, "in 2025").
- 🤝 **Promise:** a commitment with a **deadline** and **measurable criteria** defined when it is recorded.

> **Two golden rules:**
> 1. A verdict only exists if **the AI is highly confident and nobody appeals**, or if **more than 50% of the jury** agrees. Otherwise, no verdict is stored.
> 2. A verdict is a **dated snapshot**, not an eternal truth. If the facts change, a **new record** supersedes it, and the old one stays visible as history.

This project is the final assignment of **block 5 of the LetsCocreate blockchain course**, and it was extended to Solana for the Dev3Pack hackathon.

---

## 🎯 The problem

| # | Problem | How OathChain answers |
|---|----------|---------------------------|
| 1 | **No reliable public memory.** Years later, nobody remembers exactly what was promised. | Every record has its date and author stored on the blockchain. |
| 2 | **Fragile fact-checks.** Verdicts can be edited or disappear without a trace. | The history is immutable, and every vote and every round is recorded. |
| 3 | **Vague promises.** *"I will improve healthcare"* can never be checked. | Every promise requires a **deadline** and **criteria defined at recording time**. |
| 4 | **Verdicts without consensus.** A narrow decision passes as certainty. | Without more than 50% of reviewers, nothing is stored as a verdict. |
| 5 | **Truths that change.** A correct figure today can be wrong tomorrow. | The verdict is dated, and a **later correction supersedes** the old record without deleting it. |
| 6 | **Different rules for different people.** | The same rules, visible in the code, apply to every person, party or subject. |

---

## ⛓️ Why does this belong on a blockchain?

- ✅ **Immutable, timestamped record:** it proves that a claim existed at a given moment and was not rewritten later. A regular database can be changed by whoever runs it.
- ✅ **Parties that do not fully trust each other:** authors, reviewers and the public do not depend on a central administrator to keep the history.
- ✅ **Transparent rules:** majority, time windows and the challenge limit live in the code, visible and auditable.
- ✅ **Full history:** every vote, challenge and correction stays queryable.

> ⚠️ **What the blockchain does NOT do:** it does not guarantee that the data entered is true, only that it was not changed afterwards. Reviewers check the evidence. See [Limitations and risks](#-limitations-and-risks).

---

## 🔄 How it works

The sections below describe the full design, implemented in the **Sepolia** contracts. The Solana version implements the core cycle (record → AI → appeal → open vote → finalize); see [what it does not have yet](#what-the-solana-version-does-not-have-yet).

### Roles

| Role | What they do |
|-------|-----------|
| 📝 **Author** | Records a claim or promise, attaches sources and can challenge a verdict **only once**. |
| 🤖 **AI agents** | Four agents research, evaluate the sources, analyze and argue against. The service writes the **provisional** verdict with an auditable report. |
| 🧑‍⚖️ **Juror** | A reviewer drawn for a round. Seals the vote, then reveals it with a justification and a source link. Never judges their own record. |
| 🎓 **Apprentice** | A candidate on probation. Observes real juries and votes **without the vote counting** toward the result. |
| 👀 **Public** | Reads records, reports, votes, sources and history, with no wallet needed. |
| 🔑 **Contract owner** | Adjusts parameters (windows, jury size) and sets the AI service's wallet. **Does not choose reviewers**: they join through the application. |

### Life cycle of a record

```mermaid
stateDiagram-v2
    [*] --> Recorded: record a claim or promise
    Recorded --> Provisional: AI with high confidence
    Recorded --> UnderReview: AI inconclusive or author skips the AI
    Provisional --> UnderReview: human appeal within the window
    Provisional --> Finalized: window with no appeal (confirmarIA)
    UnderReview --> Finalized: more than 50 percent of the jury
    UnderReview --> NoConsensus: no majority
    Finalized --> UnderReview: challenge within the window
    Finalized --> Final: challenge window closed
    NoConsensus --> [*]
    Final --> [*]
```

| Status | Meaning |
|--------|-------------|
| `Registrada` (Recorded) | The record exists. Claims wait for the AI; anyone can attach sources. |
| `Provisoria` (Provisional) | The AI decided with high confidence. Humans have the **appeal window** (3 days) to appeal. |
| `EmVerificacao` (Under review) | Human jury: draw, sealed vote, revealed vote. |
| `Finalizada` (Finalized) | There is a valid verdict. It can still be **challenged** during the window. |
| **Final** | Not a contract status: it is `ehDefinitivo(id) = true`, when the challenge window has closed or the 3 rounds are used up. |
| `SemConsenso` (No consensus) | Nobody got more than 50%. **No verdict was stored.** Terminal status. |

### Who triggers each step?

- **Claim:** the AI verifies it automatically. The author can **skip the AI** and send it straight to the reviewers.
- **Promise:** anyone opens the verification **after the deadline passes** (the AI does not verify promises: fulfillment depends on future facts).
- **Draw, finalization and AI confirmation:** anyone can trigger them. Nobody has a privilege.

### Possible verdicts

| Type | Valid verdicts |
|------|-------------------|
| 🗣️ Claim | `Verdadeira` (True) · `Falsa` (False) · `Inconclusiva` (Inconclusive) |
| 🤝 Promise | `Cumprida` (Kept) · `ParcialmenteCumprida` (Partially kept) · `NaoCumprida` (Broken) |

The contract rejects a verdict that does not match the type (for example, "Kept" on a claim).

### Step-by-step example (fictional)

```mermaid
sequenceDiagram
    autonumber
    actor A as Author
    participant C as OathChain contract
    participant IA as AI service (4 agents)
    actor J as Drawn jurors
    actor P as Public

    A->>C: registrarAfirmacao(text, period 2025)
    IA->>C: registrarVerificacaoIA(True, 82%, report hash)
    Note over C: Provisional, 3 days to appeal
    P->>IA: downloads the report and checks the hash
    J->>C: recorrerDaIA (a reviewer disagrees)
    P->>C: sortearJurados (future block hash)
    J->>C: comprometerVoto(hash) - first half
    J->>C: revelarVoto(verdict, salt, justification, link) - second half
    P->>C: finalizar(id)
    Note over C: 3 of 5 jurors, more than 50 percent
    C-->>P: Finalized with result True
    Note over C: 7-day challenge window, then final
```

---

## 🤖 Hybrid verification (AI + jury)

The course instructor pointed out that human voting is slow and that reliable reviewers are hard to find. The project's answer: **the AI decides first, humans only appeal**.

```mermaid
flowchart LR
    A[Claim recorded] --> P[🔎 Researcher<br/>finds sources]
    P --> V[📏 Source evaluator<br/>credibility score]
    V --> N[🧠 Expert analyst<br/>verdict + confidence]
    N --> C[⚖️ Contrarian<br/>tries to tear it down]
    C --> N2[🧠 Analyst's reply]
    N2 --> R[📋 Rapporteur in code<br/>fixed rules]
    R --> X{Confidence ≥ 70<br/>and not inconclusive?}
    X -- Yes --> PR[PROVISIONAL verdict<br/>3 days to appeal]
    X -- No --> J[Randomly drawn human jury]
    PR -- appeal --> J
    PR -- no appeal --> F[Finalized]
```

**The 4 agents** use only **free** providers (Groq, Gemini and OpenRouter `:free`), switching between them when one hits its limit. Evidence comes from Google Fact Check Tools, Wikipedia and Firecrawl (free plan).

| Agent | Role |
|--------|--------|
| 🔎 Researcher | Writes the queries and collects the evidence. |
| 📏 Source evaluator | Gives each source a credibility score from 0 to 100 (official sources and professional fact-checks are worth more; blogs are worth less). |
| 🧠 Analyst | Subject expert (economy, health, politics, education, science, environment, security). Can only use the sources found. |
| ⚖️ Contrarian | Looks for flaws in the analyst's conclusion (weak source, wrong period, data out of context). |
| 📋 Rapporteur | **Not an AI.** It is code with fixed, auditable rules: majority of 2 out of 3 votes; confidence = average of those who agreed; caps (fewer than 2 sources = 50; no source with credibility ≥ 60 = 40; contrarian disagrees = ×0.8). |

**Why is this trustworthy?**

- 🧾 The full report is a text file whose **keccak256 hash goes on-chain**. The website downloads the file and checks the hash on the spot.
- 🛡️ Page text is treated as **data, never as instructions** (defense against *prompt injection*), and invalid AI answers become "Inconclusive".
- 🔒 The service has its own wallet (`agenteVerificador`) and **only it** writes the AI verdict. It **never decides alone for good**: there is always an appeal window.
- 📉 A daily verification limit protects the free quotas.

> ⚠️ **Honesty:** the AI can be wrong. That is why its verdict is provisional, the report is public and any reviewer can appeal. The AI only verifies **checkable facts**; opinions and predictions tend to come out "Inconclusive".

### The human jury (appeal)

1. **Draw:** `sortearJurados` uses the hash of a block that did not exist yet when the round opened. No repeats; the author is excluded; it prefers people who did not judge the previous round.
2. **Seal (first half of the window):** each juror stores only `hash(verdict, salt, address, id, round)`.
3. **Reveal (second half):** shows the vote with a justification and a source link. The contract checks the seal.
4. **Result:** absolute majority of the jury. Anyone drawn who did not reveal gets an **absence**.

On the website, the "salt" is derived from a MetaMask signature: if the person closes the page, they just sign again and the vote is recovered.

---

## 🎓 Reviewers without a gatekeeper: application and probation

Nobody needs to ask a person for permission to become a reviewer: the normal path is the application, and the `GestaoRevisores` contract handles everything (Sepolia version). (Transparency: the owner still has the `definirRevisor` function, used only to register the first test reviewers with `setup-revisores.js`; in a real version it would be removed or handed to a governance body. See [Limitations](#-limitations-and-risks).)

```mermaid
flowchart LR
    A[Application<br/>0.01 test ETH deposit] --> B[Apprentice<br/>observes real juries]
    B --> C{5 justified votes<br/>≤ 2 absences<br/>7 days of probation<br/>slot available?}
    C -- Yes --> D[Reviewer<br/>automatic promotion]
    C -- No --> B
    B -- too many absences --> E[Removed<br/>withdraws what is left]
    D -- too many absences --> B
```

- **What counts:** taking part with reasoning (justification + source link).
- **What does NOT count:** agreeing with the majority. The contract **never compares** the apprentice's vote with the result, and disagreeing **costs nothing**. That way nobody is pushed to "follow the crowd": whoever does the research and reaches a different verdict loses nothing.
- **What costs:** being drawn and **not taking part**. Each absence takes 20% of the deposit (the money stays locked in the contract) and, above 2 absences, the apprentice is out.
- **Anti-flood brake:** only 20% of the total number of reviewers (minimum 1) can be promoted per week, so a company cannot create hundreds of accounts and take over the jury at once.
- Anyone can call `promover`: no gatekeeper.

---

## 🕰️ Truth changes over time

A verdict that is correct today can be wrong tomorrow, and the blockchain does not forget. That is why OathChain treats a verdict as **"what the community concluded, with the evidence available, on a date"**, not as an eternal truth.

| Situation | Mechanism |
|----------|-----------|
| Error in the vote, right after | **Challenge:** 7-day window, at most 2 challenges per record. |
| The fact changed or was debunked later | **A record that supersedes** the old one (field "corrects record #N"). |

1. **Mandatory reference period.** "Brazil pays R$ 1.2 trillion in interest per year" only makes sense for a given period. By requiring "in 2025", most "it was true and stopped being true" cases disappear.
2. **The card shows the date.** The website shows "Verified on [date]", not a bare "True".
3. **Correction by a new record.** A new claim can point to an **already finalized** claim that it corrects. If the correction is approved as **True**, the old record gets the **"Superseded by record #N"** banner and stays visible, with all its history.
4. **Reversible correction.** If the correction is overturned in a challenge, the supersession is undone.

```mermaid
flowchart LR
    A["Record 1<br/>True in 2024"] --> B["Time passes<br/>the fact changes"]
    B --> C["Record 2<br/>corrects record 1"]
    C --> D{"Reviewers<br/>approve?"}
    D -- "Yes, more than 50%" --> E["Record 1 becomes Superseded<br/>still visible"]
    D -- "No" --> F["Record 1 still stands"]
```

---

## ⚖️ The rules

### Majority rule

A verdict wins when it has **more than 50% of the drawn jury** (jurors, not apprentices). The count uses the **jury size**, not just who voted: whoever does not reveal counts as absent.

| Jurors | Matching votes needed |
|:-------:|:------------------------:|
| 3 | 2 |
| 5 | 3 |
| 7 | 4 |

In the old mode (`tamanhoJuri = 0`), every reviewer votes and the same rule applies to the total number of reviewers. The Solana version uses this mode: every active reviewer votes.

### Contract parameters (Sepolia)

| Parameter | Initial value | Who changes it |
|-----------|:-------------:|-------------|
| `minRevisores` | 3 | Owner |
| `tamanhoJuri` / `aprendizesPorJuri` | 5 / 2 | Owner (only for future rounds) |
| `votoSecreto` | off by default (open vote with justification) | Owner |
| `janelaVotacao` | 7 days (half to seal, half to reveal when secret) | Owner |
| `janelaContestacao` | 7 days | Owner |
| `janelaRevisaoIA` | 3 days | Owner |
| `limiteConfianca` | 70 | Owner |
| `MAX_RODADAS` | 3 (constant) | Nobody |

### Built-in protections

- 🎲 **Randomly drawn jury** using the hash of a future block: neither the author nor the owner chooses who judges.
- 🔒 **Secret vote (commit-reveal):** nobody sees the others' votes until the reveal step, which prevents copying the majority.
- 📎 **Reasoned vote:** every vote requires a justification (at least 40 characters) and a source link.
- 🧾 **AI report with its hash on-chain:** anyone downloads the report and checks that it was not altered.
- 🚫 **The author is never a juror** on their own record.
- 🔁 **New round, new jury:** people who judged before are avoided.
- 1️⃣ **The author challenges only once**; at most 3 rounds per record.
- ⏳ **"Snapshotted" windows:** changing a parameter does not affect what is already in progress.
- 📎 **Sources:** before verification anyone can attach them; during it, only the jury; after closing, nobody.
- 🗂️ **History preserved:** votes and counts are kept separately per round.

### What happens without a majority?

```mermaid
flowchart LR
    A[Vote in progress] --> B{Any verdict<br/>above 50%?}
    B -- Yes --> C[Finalized<br/>verdict stored]
    B -- No --> D{Everyone voted<br/>or the window closed?}
    D -- No --> A
    D -- Yes --> E[NoConsensus<br/>no verdict stored]
```

> 💡 **Important:** the original record still exists on the blockchain, because it was written before the vote and the network deletes nothing. What the contract guarantees is that **no verdict without a majority is ever stored**. The website only shows as "verified" what `ehVerificado(id)` confirms.

---

## 🖥️ The website

There are two websites, both **React (Vite)** apps that read the chain directly, with no server of their own. Anyone **reads** without a wallet; a wallet is only needed to act.

- **Sepolia version** (Portuguese, MetaMask): [oath-chain.vercel.app](https://oath-chain.vercel.app), code in [`frontend/`](frontend/).
- **Solana version** (English, Phantom): [oathchain-solana.vercel.app](https://oathchain-solana.vercel.app), code in [`frontend-solana/`](frontend-solana/).

| Screen | What it shows |
|------|--------------|
| 🏠 **Home** | A scroll-driven animated opening for first-time visitors: what the project is, an exploded view of a record, the four steps, live numbers read from the chain and the latest verdicts. |
| 🔎 **Explore** | Everything recorded, in four views: **List**, **Bookshelf** (each record is a book colored by its status), **Map** (records by Brazilian state and city) and **Timeline**. Search and status filters. |
| 🗂️ **Subject rooms** | One room per subject (Education, Economy, Sanitation, Health, Security, Environment), each with its own animated illustration. |
| 📄 **Record** | A record's page: progress steps, verdict, votes, sources and actions. It includes the **AI panel** (provisional verdict, confidence, report with hash check, appeal button) and the **jury panel** (draw, seal, reveal, reasoned votes). |
| 🧑‍⚖️ **Get involved** | Reviewer dashboard (votes cast, votes pending), the reviewer list and, on Sepolia, the application with a deposit and the probation progress. On Solana, the admin panel. |

For now, the **text, subject, state and city** of each record are stored together inside the contract (a small JSON). This is **temporary**: with IPFS, that content moves to a file there and the contract keeps only the link (CID).

---

## 🎨 Visual identity

The symbol is **two interlocked rings**: one navy and one gold, which recall the links of a chain and the "O" and "C" of the name. The name is set in lowercase, in a sober, geometric typeface.

<p align="center">
  <img src="docs/simbolo-fundo-claro.png" alt="OathChain symbol for light backgrounds" width="48%">
  <img src="docs/simbolo-fundo-escuro.png" alt="OathChain symbol for dark backgrounds" width="48%">
</p>

| Color | Code | Use |
|-----|:------:|-----|
| Navy | `#041737` | Text and ring on light backgrounds; icon background |
| Gold | `#daa14e` | Gold ring, highlights and main buttons |
| Cream | `#f3ead3` | Text and ring on dark backgrounds |

The files live in `docs/` (for the README and presentations) and in `frontend/public/` and `frontend-solana/public/` (for the websites: logo, symbol, browser tab icons and social sharing image).

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph User["👤 User"]
        UI["React websites<br/>(Vite)"]
        W["MetaMask / Phantom"]
    end

    subgraph Chains["⛓️ Blockchains"]
        SC["OathChain (Sepolia)<br/>records, jury, votes, rules"]
        GR["GestaoRevisores (Sepolia)<br/>application, probation, promotion"]
        SOL["OathChain Anchor program (Solana devnet)<br/>records, AI verdict, votes"]
    end

    subgraph Off["☁️ Off-chain"]
        SV["AI service (Node.js)<br/>4 agents + rapporteur"]
        LLM["Groq · Gemini · OpenRouter<br/>(free)"]
        EV["Fact Check · Wikipedia · Firecrawl"]
        IPFS["IPFS (Pinata)<br/>AI reports"]
    end

    UI -- reads --> SC
    UI -- reads --> SOL
    UI --> W --> SC
    W --> SOL
    W --> GR
    SC <-- hooks --> GR
    SV -- registrarVerificacaoIA --> SC
    SV -- registrar_verificacao_ia --> SOL
    SV --> LLM
    SV --> EV
    SV --> IPFS
    UI -- report + hash check --> IPFS
```

**Why split it this way?** Storing whole files on-chain would be far too expensive. The chain keeps only the **hash** of the AI report and its **CID** (the content's "address" on IPFS).

### Data of each record (Sepolia)

```text
Registro
├── id, autor, tipo (Claim | Promise)
├── cidConteudo        -> record content (a JSON today; the CID with IPFS)
├── hashCriterios      -> hash of the promise's criteria
├── prazo, criadoEm
├── estado, rodada, resultado
├── round "snapshot": totalRevisores (jury size), epocaAbertura, fimVotacao
├── dated verdict: finalizadoEm, fimContestacao
└── claims: referencia (period), substitui, superadaPor

Fonte
└── cid, hashConteudo, anexadaPor, data, rodada
```

### Main functions (Sepolia)

| Function | Who | What it does |
|--------|----------|-----------|
| `registrarAfirmacao(conteudo, referencia, substituiId)` | Reviewers* | Creates a claim, with a mandatory period and, optionally, the id of the record it corrects. |
| `registrarPromessa(conteudo, hashCriterios, prazo)` | Reviewers* | Creates a promise with a future deadline and mandatory criteria. |
| `anexarFonte(id, cid, hash)` | Anyone or a reviewer | Attaches a source to the record. |
| `abrirVerificacao(id)` | Public (promise) or author (claim) | Opens the vote and takes the reviewers "snapshot". |
| `registrarVerificacaoIA(id, veredito, confianca, hash, url)` | `agenteVerificador` only | Writes the AI's provisional verdict (or sends it to the jury if confidence is low). |
| `recorrerDaIA(id, motivo)` | Author or reviewer | Opens the human jury within the appeal window (does not use up the challenge). |
| `confirmarIA(id)` | Anyone | After the window with no appeal, finalizes with the AI verdict. |
| `sortearJurados(id)` | Anyone | Draws the jury using the future block hash. |
| `votarComJustificativa(id, veredito, justificativa, link)` | Juror or apprentice | Open vote with a justification and a source, in one transaction (default mode). |
| `comprometerVoto(id, hash)` / `revelarVoto(id, veredito, sal, justificativa, link)` | Juror or apprentice | Secret vote in two steps (when `votoSecreto` is on). |
| `finalizar(id)` | Anyone | Closes the round: `Finalizada` or `SemConsenso`. Applies the supersession, if any. Can close early once everyone drawn has voted. |
| `contestar(id, motivo)` | Author (once) or reviewer | Opens a new round, within the window and the 3-round limit. |
| `definirJuri`, `definirGestao`, `definirAgenteVerificador`, `definirJanelaRevisaoIA`, `definirLimiteConfianca`, `definirMinRevisores`, `definirJanelaVotacao`, `definirJanelaContestacao` | Owner | Adjust parameters. `definirRevisor` stays only as a test shortcut. |
| `candidatar()` / `promover(addr)` / `rebaixar(addr)` / `sair()` / `sacar()` | Anyone (`GestaoRevisores`) | Application, automatic promotion, leaving and withdrawing the deposit. |

\* Since **v6**, only **reviewers** record on Sepolia: the contract requires it (`"Apenas revisores registram"`), and the website only shows the button to them. The public joins through the application. On Solana, any wallet can record.

**Free queries:** `obterRegistro` · `ehVerificado` · `ehDefinitivo` · `obterVerificacaoIA` · `obterJuri` · `obterPapel` · `obterCompromisso` · `obterFontes` · `obterVoto` · `obterContagem` · `obterRevisores` · `obterCandidato` · `podePromover`

### Events (the public "diary")

`RegistroCriado` · `FonteAnexada` · `VerificacaoIARegistrada` · `RecursoDaIA` · `IAConfirmada` · `VerificacaoAberta` · `JuradosSorteados` · `SorteioAdiado` · `VotoSelado` · `VotoRevelado` · `FaltaDeParticipacao` · `VotoRegistrado` · `Finalizado` · `SemConsenso` · `Superada` · `SuperacaoRevertida` · `Contestado` · `RevisorAlterado` · `Candidatou` · `Promovido` · `Rebaixado` · `Multa`

---

## 🛠️ Tech stack

| Layer | Tool |
|--------|------------|
| Solana program | [Anchor](https://www.anchor-lang.com/) (Rust), deployed with [Solana Playground](https://beta.solpg.io) |
| Solana client | [@solana/web3.js](https://solana-labs.github.io/solana-web3.js/) 1.x, hand-written Borsh encoding, Phantom wallet |
| Ethereum contracts | [Solidity](https://soliditylang.org/) 0.8.24 |
| Development and tests | [Hardhat](https://hardhat.org/) 2, Mocha, Chai and ethers.js 6 |
| Security library | [OpenZeppelin Contracts](https://www.openzeppelin.com/contracts) 5 (`Ownable`) |
| Websites | [React](https://react.dev/) with [Vite](https://vitejs.dev/); ethers.js 6 (Sepolia) and web3.js (Solana) |
| Wallets | MetaMask (Sepolia), Phantom (Solana) |
| Networks | Sepolia (Alchemy RPC) and Solana devnet |
| AI service | Node.js 20+, no framework; free providers (Groq, Gemini, OpenRouter) |
| Evidence | Google Fact Check Tools, Wikipedia, Firecrawl (free plan) |
| Storage | IPFS through Pinata (AI reports) |

---

## 📁 Project structure

```text
OathChain/
├── solana/                      # NEW: Solana version (hackathon)
│   ├── Anchor.toml, Cargo.toml
│   └── programs/oathchain/src/lib.rs   # Anchor program
├── frontend-solana/             # NEW: English website for Solana (Phantom)
│   └── src/
│       ├── solana/              # cliente.js (instructions + Borsh), config.js, solana.json (Program ID)
│       ├── useDados.js          # reads the program and shapes the data for every screen
│       └── paginas/             # Home, Explore, Record, Register, Get involved
├── contracts/
│   ├── OathChain.sol            # main Ethereum contract (AI, jury, secret vote)
│   └── GestaoRevisores.sol      # application, probation and automatic promotion
├── test/
│   ├── OathChain.test.js        # 56 tests (base rules, challenges, AI)
│   └── Juri.test.js             # 30 tests (draw, open and secret vote, application)
├── scripts/
│   ├── deploy.js                # deploys the 2 contracts (DEMO=1 turns on short windows)
│   ├── autorizar-agente.js      # authorizes the AI service wallet on a deployed contract
│   ├── verificar.js             # verifies the 2 contracts on Etherscan
│   ├── setup-revisores.js       # test shortcut: registers reviewers by hand
│   └── janelas.js               # adjusts the 3 windows (DEMO=1 = short deadlines)
├── servico/                     # AI service (4 agents)
│   ├── src/                     # filter, agents, search, report (+IPFS), chain, server, cli,
│   │                            #   diagnostics, accuracy and solana.js (Solana writer)
│   ├── dados/acuracia.json      # claims with a known verdict (accuracy test)
│   ├── test/                    # 31 tests with fake servers
│   └── .env.exemplo
├── deployments/sepolia.json     # deployed addresses (public)
├── docs/
│   ├── SOLANA.md                # Solana step-by-step guide and video script
│   ├── RELATORIO.md             # final report (governance, threats, limitations, results)
│   ├── HOSPEDAGEM.md            # hosting guide: Vercel, Render, Pinata, Etherscan
│   └── ROTEIRO-DEMO.md          # demo video script (Sepolia)
├── render.yaml                  # AI service hosting on Render (no secrets)
├── frontend/                    # Sepolia website (Portuguese)
├── hardhat.config.js            # viaIR + optimizer (the contract is over 22 KB)
├── package.json
└── README.md
```

---

## 🚀 Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS) and [Git](https://git-scm.com/)
- An editor, such as [VS Code](https://code.visualstudio.com/)
- **Solana:** the **Phantom** extension in Devnet mode and devnet SOL ([faucet.solana.com](https://faucet.solana.com)). See [the Solana section](#run-the-solana-version).
- **Sepolia:** the **MetaMask** extension, a test wallet with test ETH and an RPC key (for example, from Alchemy)

### 1. Ethereum contracts

```bash
git clone https://github.com/paivafgustavo/OathChain.git
cd OathChain
npm install
npx hardhat compile
npx hardhat test
```

Expected result:

```text
  86 passing
```

### 2. Deploy to Sepolia

Create a `.env` file in the root (it is already in `.gitignore` and must **never** go to GitHub):

```text
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
PRIVATE_KEY=private_key_of_your_test_wallet
```

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

`deploy.js` deploys `OathChain` and `GestaoRevisores`, links them and writes the addresses to `deployments/sepolia.json` and `frontend/src/deployment.json`; the website picks up the new contracts automatically. For a **quick demo**, deploy with `DEMO=1` (windows of minutes, 0.001 ETH deposit, jury of 3 and probation of 2 votes):

```bash
DEMO=1 npx hardhat run scripts/deploy.js --network sepolia      # Linux and Mac
$env:DEMO=1; npx hardhat run scripts/deploy.js --network sepolia # PowerShell
```

Reviewers join through the application page. At the start, when nobody can form a jury yet, `scripts/setup-revisores.js` registers reviewers by hand (just a test shortcut).

> ⚠️ Use **only a test wallet**, with no real money. Never share your private key or your 12-word phrase.

### 3. Sepolia website

```bash
cd frontend
npm install
npm run dev
```

Open the address shown (usually `http://localhost:5173`). To vote and record, connect MetaMask on **Sepolia** and use reviewer accounts.

### 4. AI service (optional, free)

```bash
cd servico
npm install
copy .env.exemplo .env     # Windows (use cp on Linux/Mac), then fill in the keys
node src/cli.js --texto "O PIB do Brasil cresceu 3% em 2024" --assunto Economia --ref 2024
npm run diagnostico        # checks .env, contract, agent authorization and balance (never prints keys)
npm start                  # watches for new claims and writes the verdict (Sepolia, plus Solana if configured)
npm run solana             # Solana only
npm run acuracia -- --max 5   # measures accuracy against claims with a known verdict
```

To authorize the service wallet on an already deployed Sepolia contract: put its public address in `AGENTE_VERIFICADOR` in the root `.env` and run `npx hardhat run scripts/autorizar-agente.js --network sepolia`. With `PINATA_JWT` in `servico/.env`, reports also go to **IPFS** (the chain stores `ipfs://CID`).

Free keys: **Groq** (console.groq.com) or **Gemini** (aistudio.google.com); optional: **Firecrawl** and **Google Fact Check**. Create a **new wallet just for the service**, set its address with `AGENTE_VERIFICADOR` before deploying (or `definirAgenteVerificador`) and put its key in `PRIVATE_KEY_AGENTE`. With no AI key at all, the service runs in **demo mode** (simulated answers, and the report says so).

### Demo with short windows

On Sepolia, time cannot be sped up. To show a window closing live, turn on the short deadlines (voting 20 min, challenge 5 min, AI appeal 5 min) **before** recording:

```powershell
$env:DEMO=1; npx hardhat run scripts/janelas.js --network sepolia; Remove-Item Env:DEMO
```

Then run the same command without `DEMO` to go back to normal (7 days / 7 days / 3 days). The video walkthrough is in [docs/ROTEIRO-DEMO.md](docs/ROTEIRO-DEMO.md). The automated tests, on the other hand, simulate the passage of time with Hardhat. On Solana, the admin sets the windows (300 s for the demo) in the website's admin panel.

---

## 🧪 Test coverage

**86 contract tests** (which also simulate the passage of time) and **31 AI service tests** (with fake servers, so no quota is spent), including the fact-vs-opinion filter, the accuracy metrics and the IPFS upload.

### AI accuracy (`npm run acuracia`)

15 claims with a known verdict (7 true, 5 false, 3 opinions/predictions), with free models:

| Metric | Result |
|---|---|
| **Precision when the AI decides alone** (confidence ≥ 70%) | **100%** (10 of 10) |
| Severe errors (True ↔ False) | **0** |
| Facts decided without the jury | 83% (10 of 12; the other 2 came out "Inconclusive" and would go to the jury) |
| Opinions/predictions caught by the filter | 3 of 3, and no fact blocked by mistake |

These are easy, uncontroversial facts, so it is an optimistic ceiling. With **real, recent news** (11 items; 5 measured so far, because the web search credits ran out), the AI still made no severe errors, but decided alone on only 1 of 4 facts: without finding the exact page, it hands the decision back to the jury. Details and limits in [docs/RELATORIO.md](docs/RELATORIO.md).

### Automated tests

| Area | What is checked |
|------|--------------------|
| **Records** | Claim and promise; deadline in the past; empty criteria; mandatory reference period. |
| **Administration** | Only the owner changes parameters; minimum reviewers; list without duplicates. |
| **Sources** | Who can attach in each status. |
| **Majority rule** | 2 of 3 is enough; 1-1-1 becomes `SemConsenso`; window closing; 4 reviewers require 3 votes. |
| **Challenge and window** | Author only once; 3-round limit; window closes and makes it final; history preserved. |
| **Supersession** | An approved correction supersedes the old record; a rejected one does not; an overturned correction undoes it. |
| **AI verification** | Only the agent writes; high confidence = provisional; low = jury; appeal; confirmation; correction by the AI. |
| **Draw** | Only after the future block; 5 distinct jurors; author excluded; apprentices observe; a new jury avoids the previous one; draw postponed after 256 blocks; fails without enough jurors. |
| **Secret vote** | Seal and reveal in the right steps; duplicate seal, vote that does not match, missing justification or link; `votar` blocked; majority over the jury size; apprentice vote does not count. |
| **Application** | Deposit; only `OathChain` records statistics; **disagreeing with the majority is never punished**; automatic promotion; growth limit; absences, 20% fine and removal; leaving with a refund. |
| **AI service** | Rapporteur rules; sanitizing invalid answers; 4-agent pipeline; *prompt injection*; provider switch on 429; SSRF blocking; report hash. |

The Sepolia website flow was also tested end to end in an automated browser: appeal, draw, seal, reveal, finalize and application. The Solana client was tested for instruction encoding and account decoding, and its instructions were checked against the deployed devnet program by simulation.

---

## 🗺️ Roadmap

**Week 1: contract** ✅

- [x] Structures, functions and events
- [x] Majority rule, challenges and round limit
- [x] Automated tests
- [x] Code and README on GitHub

**Week 2: deployment and interface** ✅

- [x] Deploy the contract to the **Sepolia** testnet
- [x] Challenge window, final verdict and correction by a new record ("Superseded")
- [x] React website connected to the contract, visual identity and animated home page
- [x] Full flow tested with MetaMask

**Week 3: AI, jury and demo** ✅

- [x] Hybrid verification: 4 free AI agents with an auditable report (hash on-chain)
- [x] Randomly drawn jury (future block hash) and open vote with a justification and a source (secret vote available)
- [x] Open application with probation and automatic promotion (no gatekeeper)
- [x] AI panel, jury panel and application page on the website
- [x] Fact-vs-opinion filter before the AI
- [x] AI accuracy test tool (`npm run acuracia`)
- [x] **IPFS** for the AI reports (with the sources consulted), optional through Pinata
- [x] Service diagnostics and a script to authorize the agent without redeploying
- [x] Service tested with real keys on Sepolia (AI → jury → automatic closing)
- [x] Final report ([docs/RELATORIO.md](docs/RELATORIO.md)) and hosting guide ([docs/HOSPEDAGEM.md](docs/HOSPEDAGEM.md))
- [x] Website on Vercel ([oath-chain.vercel.app](https://oath-chain.vercel.app)) and AI service on Render
- [x] Full accuracy test (15 of 15: 100% precision when deciding alone, 0 severe errors)

**Dev3Pack Solana Hackathon (Nov 27–29, 2026)** ✅

- [x] Anchor program with PDAs for config, records, reviewers and votes
- [x] Deploy to Solana devnet
- [x] English website with the Phantom wallet ([oathchain-solana.vercel.app](https://oathchain-solana.vercel.app))
- [x] AI service writing verdicts to Solana, with automatic confirmation and finalization

**Next**

- [ ] Solana: randomly drawn jury with VRF, reviewer application with a deposit and probation, challenges and attached sources
- [ ] Verify the Sepolia contracts on Etherscan
- [ ] Add hard claims checked by fact-checking agencies to the accuracy set
- [ ] IPFS for the record text too (today it lives in the contract/program)
- [ ] Mainnet, with a multisig instead of a single admin

### 🔭 Vision

- 🌐 **Open API:** websites, apps and browser extensions query the verdicts.
- 📺 **Real-time checker:** an app on top of the ledger that looks up existing verdicts.
- 📚 **Permanent source archive:** every cited source is copied and stored immutably, so links never die.
- ⚡ **Low-cost chains:** Solana (done) and layer-2 networks reduce the cost per record.
- 🪙 **Own token (phase 2):** see [below](#-own-token-phase-2).
- 🏛️ **Community governance:** review and reputation rules decided in the open; the owner hands control of the parameters to a governance body (multisig or voting).

---

## 🛡️ Threat model

| Threat | How it is handled |
|--------|----------------|
| **Many accounts to manipulate votes (sybil)** | Whoever **records** and whoever **decides** are separate. To judge, an account must pass probation (reasoned votes, time) and the **growth brake**; joining costs a **deposit**; the jury is **drawn**, so buying several seats guarantees none. Proof of personhood (Human Passport, World ID) is a future reinforcement: it ensures "one person, one account", not honesty. |
| **False information gets in** | No system guarantees truth at the input. The AI checks the sources, shows the report and is **provisional**; humans appeal; the history is never deleted. |
| **Wrong or manipulated AI** | Rapporteur in code with confidence caps, mandatory contrarian, page text treated as data, answer sanitizing, human appeal. |
| **Copying the majority / social pressure** | Justification and source required on every vote, no "agreement with the majority" metric, and apprentices free to disagree. The secret vote (commit-reveal) exists in the contract and can be turned on with `definirJuri(..., true)`. |
| **Author picks the judges** | Draw with a future block hash; author excluded. |
| **A drawn juror disappears** | Absence, fine and loss of the seat. |
| **The contract owner abuses power** | Does not choose the jury and does not vote. But can still add/remove reviewers (`definirRevisor`, a test door; on Solana, `adicionar_revisor`), swap the management contract, choose the AI wallet and adjust parameters. Everything is recorded in public events; in a real version, these powers would move to a governance body (multisig or voting). |
| **Spam that drains the AI quota** | Daily limit and per-IP limit in the service. |
| **Attacks on the service (SSRF, injection)** | Only `http/https`, internal addresses blocked, third-party text isolated. |

---

## 🪙 Own token (phase 2)

In this prototype the deposit is in **test ETH**, which is simpler and safer. An own token would only make sense in a later phase, and with rules so it does not corrupt the verification:

- **One reviewer, one vote:** the token cannot buy more voting weight (otherwise it becomes "whoever has more money decides the truth").
- **Non-transferable reputation:** reputation is tied to the wallet and cannot be sold.
- **Reward quality, not agreement:** pay for justification and sources, never for voting with the majority.
- **Deposit in the token** (instead of ETH) for the application, with a fine for absences.

That is why the token is listed here as **future work**.

---

## ⚠️ Limitations and risks

This is an **academic prototype**. The limits below are known and part of the project.

| Risk | Description | Current or planned answer |
|-------|-----------|----------------------------|
| **False data at the input** | The blockchain guarantees the record was not changed, not that it is true. | AI with a public report, human appeal and immutable history. |
| **AI errors** | Free models make mistakes, have usage limits and the provider may use the data. | Provisional verdict, appeal, confidence caps and an accuracy test (`npm run acuracia`). |
| **Fact versus opinion** | The AI only verifies checkable facts. | Filter before the AI: opinions and predictions go straight to the jury as "Inconclusive", with the reason in the report. |
| **Who decides what is true** | The central question of the project. | Measurable criteria, several reviewers, mandatory majority, challenges and corrections. |
| **Truth that changes** | A verdict correct today can be wrong later. | Dated verdict, reference period and a record that supersedes the old one. |
| **Fake accounts (sybil attack)** | Many accounts trying to get in. | Deposit, probation, growth brake and draw. Not infallible: see the [threat model](#-threat-model). |
| **Owner power** | The owner adjusts parameters, the AI wallet and the management contract, and can still add reviewers by hand. | Actions recorded in public events; removing the test door and handing the powers to a governance body is left for the real version. |
| **Centralized AI service** | One wallet runs the AI; if it goes down, claims get no provisional verdict. | The author can skip the AI and go to the jury; the report is verifiable. Without an AI answer (quota exhausted), the service writes nothing instead of writing a fake verdict. |
| **Free AI quotas** | Free plans limit calls per minute and per day (about 5 to 10 verifications per day on Gemini). | Automatic provider switch, waiting on the per-minute limit, daily limit in the service. |
| **Small jury** | With few reviewers the draw is not very diverse. | Growth is gradual; the contract requires enough jurors. |
| **Block hash randomness** | A validator could, in theory, influence the hash. | Acceptable for an academic testnet; production would use verifiable randomness (e.g., VRF). |
| **Content inside the contract** | The text and metadata of records are stored in the contract/program itself (AI reports can already go to IPFS). | Move the record text to IPFS too, with the chain keeping only the CID. |
| **Source hash not checked** | The contract does not verify that the hash matches the file. | Whoever opens the copy does the check. |
| **Content nobody can delete** | An immutable record can also receive illegal or harmful content. | A required discussion in the report. |
| **Defamation and legal issues** | Issuing verdicts about real people is sensitive. | In the demo, only fictional claims or publicly documented facts. |
| **Challenges by reviewers** | A reviewer can challenge within the window and the round limit. | Time window and a global limit of 3 rounds. |
| **The public cannot challenge directly** | Only the author and reviewers challenge. | Whoever disagrees asks a reviewer or records a correction. |
| **IPFS availability** | Files must keep being pinned by someone. | A *pinning* service. |

> 🔎 **Neutrality:** the contract's rules are identical for every person, party or subject. No name, political side or topic gets different treatment in the code.

---

## 📜 Disclaimer

OathChain is an **educational project** and runs only on test networks. Do not use it to issue verdicts about real people, and do not send real money to it.

---

## 👤 Author

**Gustavo** · Computer Science, Federal University of Goiás (UFG)
LetsCocreate blockchain course project (block 5), extended to Solana for the Dev3Pack hackathon

GitHub: [@paivafgustavo](https://github.com/paivafgustavo)

---

## 📄 License

Distributed under the **MIT** license.

<div align="center">

*Promises made in public deserve public memory.*

</div>
