// OathChain na Solana (programa Anchor).
//
// Versão Solana do livro-razão de afirmações e promessas verificadas. Segue o mesmo desenho híbrido
// do contrato da Sepolia (contracts/OathChain.sol):
//   1. Alguém registra uma AFIRMAÇÃO (ou uma PROMESSA com prazo).
//   2. O serviço de IA (4 agentes) grava um veredito PROVISÓRIO com confiança e o hash do relatório.
//      Confiança >= limite e não "Inconclusiva": abre a janela de recurso. Senão vai ao júri humano.
//   3. Autor ou revisor pode RECORRER: o caso vai para a votação dos revisores.
//      Sem recurso dentro da janela, qualquer pessoa CONFIRMA o veredito da IA.
//   4. Revisores votam ABERTAMENTE, com justificativa (>= 40 caracteres) e link de fonte, numa única transação.
//   5. FINALIZAR: maioria = mais de 50% dos revisores da rodada. Sem maioria = "Sem consenso".
//
// Os números de estado e de veredito são IGUAIS aos do contrato da Sepolia, para o serviço e o site
// reaproveitarem a mesma lógica.
//
// Contas (PDAs, "endereços derivados" que só este programa controla):
//   config                        configuração geral (admin, agente de IA, janelas, contador)
//   ["revisor", carteira]         uma por revisor
//   ["registro", n (u64 LE)]      um por registro; n = total_registros antes de criar (0, 1, 2...)
//   ["voto", registro, carteira]  um por voto; "init" garante que ninguém vota duas vezes

use anchor_lang::prelude::*;

// O Solana Playground troca este endereço sozinho no "Build".
declare_id!("11111111111111111111111111111111");

// Estados (iguais ao contrato da Sepolia)
pub const REGISTRADA: u8 = 0;
pub const EM_VERIFICACAO: u8 = 1;
pub const FINALIZADA: u8 = 2;
pub const SEM_CONSENSO: u8 = 3;
pub const PROVISORIA: u8 = 4;

// Tipos
pub const AFIRMACAO: u8 = 0;
pub const PROMESSA: u8 = 1;

// Vereditos: 0 Nenhum | 1 Verdadeira 2 Falsa 3 Inconclusiva | 4 Cumprida 5 Parcialmente 6 Não cumprida
pub const INCONCLUSIVA: u8 = 3;

pub const MAX_ASSUNTO: usize = 40;
pub const MAX_REFERENCIA: usize = 40;
pub const MAX_TEXTO: usize = 600;
pub const MAX_URL: usize = 120;
pub const MAX_JUSTIFICATIVA: usize = 300;
pub const MAX_LINK: usize = 200;
pub const MIN_JUSTIFICATIVA: usize = 40;

#[program]
pub mod oathchain {
    use super::*;

    /// Cria a configuração. Quem chama vira o admin (fase de teste; depois, multisig).
    pub fn inicializar(ctx: Context<Inicializar>, agente: Pubkey, janela_recurso: i64, janela_votacao: i64) -> Result<()> {
        require!(janela_recurso > 0 && janela_votacao > 0, Erro::JanelaInvalida);
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        c.agente = agente;
        c.total_registros = 0;
        c.total_revisores = 0;
        c.janela_recurso = janela_recurso;
        c.janela_votacao = janela_votacao;
        c.limite_confianca = 70;
        c.bump = ctx.bumps.config;
        Ok(())
    }

    /// Muda o agente de IA, as janelas (em segundos) e o limite de confiança.
    /// Rodadas já abertas não mudam: o prazo fica gravado no próprio registro.
    pub fn configurar(ctx: Context<SoAdmin>, agente: Pubkey, janela_recurso: i64, janela_votacao: i64, limite_confianca: u8) -> Result<()> {
        require!(janela_recurso > 0 && janela_votacao > 0, Erro::JanelaInvalida);
        require!(limite_confianca <= 100, Erro::ConfiancaInvalida);
        let c = &mut ctx.accounts.config;
        c.agente = agente;
        c.janela_recurso = janela_recurso;
        c.janela_votacao = janela_votacao;
        c.limite_confianca = limite_confianca;
        Ok(())
    }

    /// Cadastra um revisor (porta de teste, como o definirRevisor da Sepolia).
    pub fn adicionar_revisor(ctx: Context<AdicionarRevisor>, quem: Pubkey) -> Result<()> {
        let r = &mut ctx.accounts.revisor;
        r.quem = quem;
        r.ativo = true;
        r.votos = 0;
        r.bump = ctx.bumps.revisor;
        let c = &mut ctx.accounts.config;
        c.total_revisores = c.total_revisores.checked_add(1).ok_or(Erro::Estouro)?;
        emit!(RevisorAlterado { quem, ativo: true });
        Ok(())
    }

    /// Liga ou desliga um revisor já cadastrado.
    pub fn alterar_revisor(ctx: Context<AlterarRevisor>, ativo: bool) -> Result<()> {
        let r = &mut ctx.accounts.revisor;
        let c = &mut ctx.accounts.config;
        if r.ativo != ativo {
            if ativo {
                c.total_revisores = c.total_revisores.checked_add(1).ok_or(Erro::Estouro)?;
            } else {
                c.total_revisores = c.total_revisores.saturating_sub(1);
            }
            r.ativo = ativo;
        }
        emit!(RevisorAlterado { quem: r.quem, ativo });
        Ok(())
    }

    /// Registra uma afirmação. A IA verifica em seguida.
    pub fn registrar_afirmacao(ctx: Context<Registrar>, assunto: String, referencia: String, texto: String) -> Result<()> {
        require!(!referencia.is_empty() && referencia.len() <= MAX_REFERENCIA, Erro::ReferenciaInvalida);
        criar(ctx, AFIRMACAO, assunto, referencia, texto, 0)
    }

    /// Registra uma promessa com prazo (unix, segundos). Depois do prazo, abre a votação dos revisores.
    pub fn registrar_promessa(ctx: Context<Registrar>, assunto: String, texto: String, prazo: i64) -> Result<()> {
        let agora = Clock::get()?.unix_timestamp;
        require!(prazo > agora, Erro::PrazoNoPassado);
        criar(ctx, PROMESSA, assunto, String::new(), texto, prazo)
    }

    /// O serviço de IA grava o veredito proposto e o hash (keccak256) do relatório completo.
    pub fn registrar_verificacao_ia(
        ctx: Context<VerificarIA>,
        veredito: u8,
        confianca: u8,
        hash_relatorio: [u8; 32],
        url_relatorio: String,
    ) -> Result<()> {
        let c = &ctx.accounts.config;
        let r = &mut ctx.accounts.registro;
        require!(r.tipo == AFIRMACAO, Erro::IASoAfirmacao);
        require!(r.estado == REGISTRADA, Erro::EstadoInvalido);
        require!(veredito >= 1 && veredito <= 3, Erro::VereditoInvalido);
        require!(confianca <= 100, Erro::ConfiancaInvalida);
        require!(hash_relatorio != [0u8; 32], Erro::RelatorioObrigatorio);
        require!(url_relatorio.len() <= MAX_URL, Erro::TextoGrande);

        let agora = Clock::get()?.unix_timestamp;
        r.veredito_ia = veredito;
        r.confianca_ia = confianca;
        r.hash_relatorio = hash_relatorio;
        r.url_relatorio = url_relatorio;
        r.ia_em = agora;

        let provisoria = veredito != INCONCLUSIVA && confianca >= c.limite_confianca;
        if provisoria {
            r.estado = PROVISORIA;
            r.fim_recurso = agora + c.janela_recurso;
        } else {
            abrir_rodada(r, c, agora);
        }
        emit!(VerificacaoIARegistrada { id: r.id, veredito, confianca, provisoria });
        Ok(())
    }

    /// Autor ou revisor ativo pede que humanos reavaliem o veredito provisório da IA.
    pub fn recorrer_da_ia(ctx: Context<Recorrer>, motivo: String) -> Result<()> {
        let quem = ctx.accounts.quem.key();
        let c = &ctx.accounts.config;
        let r = &mut ctx.accounts.registro;
        require!(r.estado == PROVISORIA, Erro::SemProvisorio);
        let agora = Clock::get()?.unix_timestamp;
        require!(agora < r.fim_recurso, Erro::RecursoEncerrado);
        let eh_revisor = match &ctx.accounts.revisor {
            Some(rev) => rev.ativo && rev.quem == quem,
            None => false,
        };
        require!(quem == r.autor || eh_revisor, Erro::SemPermissao);
        require!(motivo.len() >= 10 && motivo.len() <= MAX_JUSTIFICATIVA, Erro::MotivoInvalido);
        abrir_rodada(r, c, agora);
        emit!(RecursoDaIA { id: r.id, quem, motivo });
        Ok(())
    }

    /// Passada a janela sem recurso, qualquer pessoa confirma o veredito da IA.
    pub fn confirmar_ia(ctx: Context<Publico>) -> Result<()> {
        let r = &mut ctx.accounts.registro;
        require!(r.estado == PROVISORIA, Erro::SemProvisorio);
        let agora = Clock::get()?.unix_timestamp;
        require!(agora >= r.fim_recurso, Erro::RecursoAberto);
        r.resultado = r.veredito_ia;
        r.estado = FINALIZADA;
        r.finalizado_em = agora;
        emit!(Finalizado { id: r.id, resultado: r.resultado });
        Ok(())
    }

    /// Promessa: depois do prazo, qualquer pessoa abre a votação dos revisores.
    pub fn abrir_verificacao(ctx: Context<Publico>) -> Result<()> {
        let c = &ctx.accounts.config;
        let r = &mut ctx.accounts.registro;
        require!(r.tipo == PROMESSA, Erro::SoPromessa);
        require!(r.estado == REGISTRADA, Erro::EstadoInvalido);
        let agora = Clock::get()?.unix_timestamp;
        require!(agora >= r.prazo, Erro::PrazoNaoVenceu);
        abrir_rodada(r, c, agora);
        Ok(())
    }

    /// Voto aberto com justificativa e link de fonte, numa única transação.
    /// Ninguém é obrigado a votar com a maioria: o voto só precisa ser fundamentado.
    pub fn votar(ctx: Context<Votar>, veredito: u8, justificativa: String, link_fonte: String) -> Result<()> {
        let eleitor = ctx.accounts.eleitor.key();
        let rev = &mut ctx.accounts.revisor;
        let r = &mut ctx.accounts.registro;
        require!(rev.ativo, Erro::NaoRevisor);
        require!(eleitor != r.autor, Erro::AutorNaoVota);
        require!(r.estado == EM_VERIFICACAO, Erro::EstadoInvalido);
        let agora = Clock::get()?.unix_timestamp;
        require!(agora < r.fim_votacao, Erro::VotacaoEncerrada);
        let valido = if r.tipo == AFIRMACAO { veredito >= 1 && veredito <= 3 } else { veredito >= 4 && veredito <= 6 };
        require!(valido, Erro::VereditoInvalido);
        require!(justificativa.chars().count() >= MIN_JUSTIFICATIVA, Erro::JustificativaCurta);
        require!(justificativa.len() <= MAX_JUSTIFICATIVA && link_fonte.len() <= MAX_LINK, Erro::TextoGrande);
        require!(link_fonte.starts_with("http://") || link_fonte.starts_with("https://"), Erro::LinkInvalido);

        let v = &mut ctx.accounts.voto;
        v.registro = r.key();
        v.revisor = eleitor;
        v.veredito = veredito;
        v.justificativa = justificativa;
        v.link_fonte = link_fonte;
        v.em = agora;
        v.bump = ctx.bumps.voto;

        r.votos[veredito as usize] = r.votos[veredito as usize].checked_add(1).ok_or(Erro::Estouro)?;
        r.total_votos = r.total_votos.checked_add(1).ok_or(Erro::Estouro)?;
        rev.votos = rev.votos.saturating_add(1);
        emit!(VotoRegistrado { id: r.id, revisor: eleitor, veredito });
        Ok(())
    }

    /// Encerra a votação quando o prazo acabou ou quando todos os revisores da rodada votaram.
    /// Maioria = mais de 50% dos revisores da rodada. Sem maioria: "Sem consenso" (nenhum veredito).
    pub fn finalizar(ctx: Context<Publico>) -> Result<()> {
        let r = &mut ctx.accounts.registro;
        require!(r.estado == EM_VERIFICACAO, Erro::EstadoInvalido);
        let agora = Clock::get()?.unix_timestamp;
        let n = r.revisores_na_rodada as u64;
        let todos = n > 0 && (r.total_votos as u64) >= n;
        require!(agora >= r.fim_votacao || todos, Erro::AguardeVotacao);

        let mut vencedor: u8 = 0;
        for v in 1..7usize {
            if (r.votos[v] as u64) * 2 > n {
                vencedor = v as u8;
            }
        }
        r.finalizado_em = agora;
        if vencedor != 0 {
            r.resultado = vencedor;
            r.estado = FINALIZADA;
            emit!(Finalizado { id: r.id, resultado: vencedor });
        } else {
            r.estado = SEM_CONSENSO;
            emit!(SemConsenso { id: r.id });
        }
        Ok(())
    }
}

// ------------------------------------------------------------------ funções internas

fn criar(ctx: Context<Registrar>, tipo: u8, assunto: String, referencia: String, texto: String, prazo: i64) -> Result<()> {
    require!(!texto.is_empty() && texto.len() <= MAX_TEXTO, Erro::TextoInvalido);
    require!(assunto.len() <= MAX_ASSUNTO, Erro::TextoGrande);
    let agora = Clock::get()?.unix_timestamp;
    let c = &mut ctx.accounts.config;
    let r = &mut ctx.accounts.registro;
    c.total_registros = c.total_registros.checked_add(1).ok_or(Erro::Estouro)?;
    r.id = c.total_registros; // número que as pessoas veem: 1, 2, 3...
    r.autor = ctx.accounts.autor.key();
    r.tipo = tipo;
    r.estado = REGISTRADA;
    r.assunto = assunto;
    r.referencia = referencia;
    r.texto = texto;
    r.criado_em = agora;
    r.prazo = prazo;
    r.bump = ctx.bumps.registro;
    emit!(RegistroCriado { id: r.id, autor: r.autor, tipo });
    Ok(())
}

/// Abre a votação: guarda o prazo e quantos revisores existem agora ("foto" da rodada).
fn abrir_rodada(r: &mut Registro, c: &Config, agora: i64) {
    r.estado = EM_VERIFICACAO;
    r.fim_votacao = agora + c.janela_votacao;
    r.revisores_na_rodada = c.total_revisores;
    r.votos = [0u16; 7];
    r.total_votos = 0;
}

// ------------------------------------------------------------------ contas

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub agente: Pubkey,
    pub total_registros: u64,
    pub total_revisores: u32,
    pub janela_recurso: i64,
    pub janela_votacao: i64,
    pub limite_confianca: u8,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Revisor {
    pub quem: Pubkey,
    pub ativo: bool,
    pub votos: u32,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Registro {
    pub id: u64,
    pub autor: Pubkey,
    pub tipo: u8,
    pub estado: u8,
    #[max_len(40)]
    pub assunto: String,
    #[max_len(40)]
    pub referencia: String,
    #[max_len(600)]
    pub texto: String,
    pub criado_em: i64,
    pub prazo: i64,
    // IA
    pub veredito_ia: u8,
    pub confianca_ia: u8,
    pub hash_relatorio: [u8; 32],
    #[max_len(120)]
    pub url_relatorio: String,
    pub ia_em: i64,
    pub fim_recurso: i64,
    // Júri
    pub fim_votacao: i64,
    pub revisores_na_rodada: u32,
    pub votos: [u16; 7],
    pub total_votos: u16,
    // Resultado
    pub resultado: u8,
    pub finalizado_em: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Voto {
    pub registro: Pubkey,
    pub revisor: Pubkey,
    pub veredito: u8,
    #[max_len(300)]
    pub justificativa: String,
    #[max_len(200)]
    pub link_fonte: String,
    pub em: i64,
    pub bump: u8,
}

// ------------------------------------------------------------------ contextos das instruções

#[derive(Accounts)]
pub struct Inicializar<'info> {
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SoAdmin<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ Erro::SoAdmin)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(quem: Pubkey)]
pub struct AdicionarRevisor<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ Erro::SoAdmin)]
    pub config: Account<'info, Config>,
    #[account(init, payer = admin, space = 8 + Revisor::INIT_SPACE, seeds = [b"revisor", quem.as_ref()], bump)]
    pub revisor: Account<'info, Revisor>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AlterarRevisor<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin @ Erro::SoAdmin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"revisor", revisor.quem.as_ref()], bump = revisor.bump)]
    pub revisor: Account<'info, Revisor>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
pub struct Registrar<'info> {
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = autor,
        space = 8 + Registro::INIT_SPACE,
        seeds = [b"registro", config.total_registros.to_le_bytes().as_ref()],
        bump
    )]
    pub registro: Box<Account<'info, Registro>>,
    #[account(mut)]
    pub autor: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct VerificarIA<'info> {
    #[account(seeds = [b"config"], bump = config.bump, has_one = agente @ Erro::SoAgente)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub registro: Box<Account<'info, Registro>>,
    pub agente: Signer<'info>,
}

#[derive(Accounts)]
pub struct Recorrer<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub registro: Box<Account<'info, Registro>>,
    /// Só é preciso quando quem recorre é revisor (não o autor). O programa confere que
    /// revisor.quem == quem (só o admin cria contas de revisor, então não dá para falsificar).
    pub revisor: Option<Account<'info, Revisor>>,
    pub quem: Signer<'info>,
}

#[derive(Accounts)]
pub struct Publico<'info> {
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub registro: Box<Account<'info, Registro>>,
}

#[derive(Accounts)]
pub struct Votar<'info> {
    #[account(mut)]
    pub registro: Box<Account<'info, Registro>>,
    #[account(mut, seeds = [b"revisor", eleitor.key().as_ref()], bump = revisor.bump)]
    pub revisor: Account<'info, Revisor>,
    #[account(
        init,
        payer = eleitor,
        space = 8 + Voto::INIT_SPACE,
        seeds = [b"voto", registro.key().as_ref(), eleitor.key().as_ref()],
        bump
    )]
    pub voto: Box<Account<'info, Voto>>,
    #[account(mut)]
    pub eleitor: Signer<'info>,
    pub system_program: Program<'info, System>,
}

// ------------------------------------------------------------------ eventos

#[event]
pub struct RegistroCriado { pub id: u64, pub autor: Pubkey, pub tipo: u8 }
#[event]
pub struct VerificacaoIARegistrada { pub id: u64, pub veredito: u8, pub confianca: u8, pub provisoria: bool }
#[event]
pub struct RecursoDaIA { pub id: u64, pub quem: Pubkey, pub motivo: String }
#[event]
pub struct VotoRegistrado { pub id: u64, pub revisor: Pubkey, pub veredito: u8 }
#[event]
pub struct Finalizado { pub id: u64, pub resultado: u8 }
#[event]
pub struct SemConsenso { pub id: u64 }
#[event]
pub struct RevisorAlterado { pub quem: Pubkey, pub ativo: bool }

// ------------------------------------------------------------------ erros

#[error_code]
pub enum Erro {
    #[msg("Janela deve ser maior que zero")]
    JanelaInvalida,
    #[msg("Confianca invalida (0 a 100)")]
    ConfiancaInvalida,
    #[msg("Apenas o admin")]
    SoAdmin,
    #[msg("Apenas o agente verificador de IA")]
    SoAgente,
    #[msg("Referencia obrigatoria (ate 40 bytes)")]
    ReferenciaInvalida,
    #[msg("Texto obrigatorio (ate 600 bytes)")]
    TextoInvalido,
    #[msg("Texto grande demais")]
    TextoGrande,
    #[msg("Prazo deve estar no futuro")]
    PrazoNoPassado,
    #[msg("Prazo da promessa ainda nao venceu")]
    PrazoNaoVenceu,
    #[msg("IA so verifica afirmacoes")]
    IASoAfirmacao,
    #[msg("So promessas")]
    SoPromessa,
    #[msg("Estado invalido para esta acao")]
    EstadoInvalido,
    #[msg("Veredito invalido para o tipo")]
    VereditoInvalido,
    #[msg("Relatorio obrigatorio")]
    RelatorioObrigatorio,
    #[msg("Nao ha veredito provisorio")]
    SemProvisorio,
    #[msg("Janela de recurso encerrada")]
    RecursoEncerrado,
    #[msg("Janela de recurso ainda aberta")]
    RecursoAberto,
    #[msg("Sem permissao")]
    SemPermissao,
    #[msg("Motivo deve ter de 10 a 300 bytes")]
    MotivoInvalido,
    #[msg("Apenas revisores ativos votam")]
    NaoRevisor,
    #[msg("O autor nao vota no proprio registro")]
    AutorNaoVota,
    #[msg("Votacao encerrada")]
    VotacaoEncerrada,
    #[msg("Justificativa precisa de pelo menos 40 caracteres")]
    JustificativaCurta,
    #[msg("Link da fonte deve comecar com http")]
    LinkInvalido,
    #[msg("Aguarde o fim da votacao ou que todos votem")]
    AguardeVotacao,
    #[msg("Estouro numerico")]
    Estouro,
}
