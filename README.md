# Hig · site do grupo de teste

> Documentação completa do front, com prints de cada tela: [docs/FRONT.md](docs/FRONT.md).

Site (app web para celular) que os 100 primeiros vão usar durante um mês. Cada pessoa acompanha as próprias candidaturas em uma tela. A equipe vê só números somados.

## O que tem

| Tela | O que faz |
|---|---|
| Entrar | Login por link mágico no e-mail, sem senha. Só entra quem está na lista de convidados. |
| Boas-vindas | Nome e aceite do combinado do teste (primeiro acesso). |
| Suas candidaturas | Aviso "N aguardam você", filtros Todas / Em análise / Entrevista / Encerradas, cartões com o ponto de status da marca. |
| Detalhe da vaga | Mudar etapa, próximo passo com data, anotações, texto de follow-up depois de 7 dias sem resposta, encerrar com desfecho, linha do tempo. |
| Adicionar | Colar link (descobre a plataforma pelo endereço), digitar, ou mandar print (IA lê a lista e a pessoa confirma). |
| Avisos | O que chega pelos e-mails encaminhados, já ligado à vaga; atalho para encerrar quando é uma recusa. |
| Perfil | Endereço de encaminhamento e passo a passo para Gmail e Outlook, sair, apagar conta e dados. |
| Pergunta da semana | Nota de 1 a 5 e comentário opcional, uma vez por semana a partir do 3º dia. |
| Agenda | Entrevistas, testes e prazos por dia, com "Adicionar ao meu calendário" (arquivo .ics com lembrete 1 h antes). |
| Preparação para entrevista | Roteiro de 7 itens e anotações quando a vaga chega em Entrevista; texto de agradecimento depois. |
| Alerta de golpe | Avisa quando um e-mail ou link pede pagamento, Pix, selfie, dados do banco, só WhatsApp ou usa link encurtado. |
| Lembretes por e-mail | Resumo às 8h, só nos dias com algo pendente. Pode ser desligado. |
| Contar um problema | Relato a qualquer hora; a equipe vê com o nome da tela e o tipo de aparelho. |
| Tema | Automático (segue o celular), claro ou escuro. |
| Métricas (só equipe) | Entraram, ativos no dia e na semana, candidaturas por origem e etapa, uso de cada função, respostas da semana. |

Sem as variáveis do Supabase o site abre em **modo demonstração**: dados de exemplo, tudo fica no navegador. Serve para mostrar e testar o fluxo.

## Rodar no computador

```bash
npm install
npm run dev
```

Abre em http://localhost:5173. Para usar o banco de verdade, copie `.env.example` para `.env.local` e preencha.

## Pôr no ar (ordem sugerida)

### 1. Supabase (banco e login) · gratuito
1. Crie um projeto em supabase.com (região São Paulo).
2. SQL Editor › cole e rode `supabase/migrations/0001_inicio.sql` e depois `0002_lembretes_preparo_alertas.sql`.
3. Table Editor › `convidados`: cadastre os e-mails dos 100 (em minúsculas). `admins`: os e-mails da equipe.
4. Authentication › URL Configuration: em Site URL e Redirect URLs, ponha o endereço onde o site vai ficar.
5. Authentication › Emails: troque o texto do e-mail do link mágico para português. O envio padrão do Supabase tem limite baixo por hora; para 100 pessoas configure um SMTP próprio (por exemplo Resend ou Brevo, que têm plano gratuito) em Authentication › SMTP.
6. Project Settings › API: copie a URL e a chave `anon` para o `.env.local` e para a hospedagem.

### 2. Funções (print e e-mail)
Com a CLI do Supabase (`npx supabase login`, depois `npx supabase link`):

```bash
npx supabase functions deploy ler-print
```

```bash
npx supabase functions deploy receber-email --no-verify-jwt
```

Segredos, em Edge Functions › Secrets:
- `ANTHROPIC_API_KEY`: chave da API do Claude, usada para ler os prints. A leitura usa o modelo Claude Opus 5.5, com limite de 20 prints por pessoa por dia.
- `HIG_SEGREDO_ENTRADA`: uma senha longa qualquer, a mesma do Worker de e-mail.

### 2b. Lembretes por e-mail · gratuito até 3 mil e-mails por mês
1. Crie uma conta no Resend, verifique o seu domínio e gere uma chave.
2. Publique a função:

```bash
npx supabase functions deploy lembretes-diarios --no-verify-jwt
```

3. Segredos: `RESEND_API_KEY`, `LEMBRETE_REMETENTE` (ex.: `Hig <lembretes@seudominio.com.br>`), `SITE_URL` (endereço do site) e `HIG_SEGREDO_CRON` (outra senha longa).
4. Database › Extensions: ative `pg_cron` e `pg_net`. Abra `supabase/migrations/0003_agendar_lembretes.sql`, troque o endereço do projeto e o segredo, e rode. O envio passa a sair todo dia às 8h de Brasília.

O e-mail só sai quando há algo para a pessoa: próximo passo hoje ou amanhã, aviso novo nas últimas 24 horas, ou vaga que completou 7, 14 ou 30 dias sem resposta. Cada pessoa pode desligar em Você › Lembretes por e-mail.

### 3. Entrada de e-mail (Cloudflare) · gratuito
Precisa de um domínio na Cloudflare (por exemplo `entrada.hig.com.br`).
1. Email › Email Routing: ative no domínio e crie uma regra "catch-all" que envia para um Worker.
2. Na pasta `entrada-email/`: ajuste `URL_FUNCAO` no `wrangler.toml` e rode:

```bash
npm install
```

```bash
npx wrangler secret put HIG_SEGREDO_ENTRADA
```

```bash
npx wrangler deploy
```

3. Na regra catch-all, escolha o Worker `hig-entrada-email`.
4. Ponha o domínio em `VITE_DOMINIO_ENTRADA`.

### 4. Hospedagem do site · gratuito
Vercel, Netlify ou Cloudflare Pages: importe esta pasta, comando `npm run build`, pasta `dist`, e as três variáveis `VITE_...`. O `vercel.json` e o `public/_redirects` já cuidam das rotas.

## Privacidade (LGPD)
- Cada pessoa só lê e altera os próprios dados (Row Level Security em todas as tabelas).
- A equipe vê números somados pela função `metricas_teste`, mais os comentários da pergunta da semana, que a pessoa é avisada de que a equipe lê.
- De cada e-mail encaminhado ficam só remetente, assunto e um trecho de até 280 caracteres.
- O print vai para a API do Claude e não é guardado.
- "Apagar minha conta" remove tudo na hora.

**Antes de abrir para o grupo:** o texto do combinado (tela de boas-vindas) e a política de privacidade precisam de revisão jurídica, e as regras dos 100 fundadores ainda não estão escritas.

## Estrutura
- `src/telas/`: uma tela por arquivo.
- `src/data/`: tipos, regras (status, plataformas, "aguarda você"), acesso ao Supabase e o modo demonstração.
- `supabase/migrations/`: banco, permissões e métricas.
- `supabase/functions/`: `ler-print` (Claude lê o print) e `receber-email` (classifica e liga o aviso à vaga).
- `entrada-email/`: Worker da Cloudflare que recebe os e-mails.
