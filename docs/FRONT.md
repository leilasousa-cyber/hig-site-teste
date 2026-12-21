# Hig · Front do site do grupo de teste

Documentação do front-end do site que os **100 primeiros** usuários do Hig vão usar durante **um mês**, antes do app ser lançado. É um app web pensado para celular (pode ser instalado na tela inicial), com versão para computador.

> **O que o Hig resolve:** quem procura emprego se candidata em vários sites (Gupy, LinkedIn, Indeed, Vagas.com, Catho, InfoJobs, e-mail) e acompanha cada um num lugar diferente. O Hig junta as candidaturas, os avisos e o andamento de cada uma em uma tela.

| Celular | Computador |
|---|---|
| <img src="prints/painel-topo.png" width="240" alt="Painel no celular"> | <img src="prints/computador.png" width="560" alt="Painel no computador, com menu lateral"> |

---

## Sumário

1. [Como rodar](#como-rodar)
2. [Tecnologias](#tecnologias)
3. [Estrutura de pastas](#estrutura-de-pastas)
4. [Telas e funcionalidades](#telas-e-funcionalidades)
5. [Camada de dados](#camada-de-dados)
6. [Regras de negócio](#regras-de-negócio)
7. [Identidade visual](#identidade-visual)
8. [Acessibilidade](#acessibilidade)
9. [Modo demonstração e modo apresentação](#modo-demonstração-e-modo-apresentação)
10. [Métricas de uso](#métricas-de-uso)
11. [Privacidade](#privacidade)
12. [Back-end que o front usa](#back-end-que-o-front-usa)
13. [Publicação](#publicação)
14. [O que ainda falta](#o-que-ainda-falta)

---

## Como rodar

Requisitos: Node (testado com a versão 24) e npm.

```bash
npm install
```

```bash
npm run dev
```

Abre em `http://localhost:5173`. Sem as variáveis do Supabase, o site entra sozinho em **modo demonstração** (dados de exemplo, tudo salvo só no navegador).

Para usar o banco de verdade, copie `.env.example` para `.env.local`:

| Variável | Para quê |
|---|---|
| `VITE_SUPABASE_URL` | Endereço do projeto no Supabase |
| `VITE_SUPABASE_ANON_KEY` | Chave pública (anon) do Supabase |
| `VITE_DOMINIO_ENTRADA` | Domínio que recebe os e-mails encaminhados (ex.: `entrada.hig.com.br`) |

Outros comandos:

```bash
npm run build
```

```bash
npm run lint
```

---

## Tecnologias

| Parte | Escolha |
|---|---|
| Interface | React 19 + TypeScript |
| Build | Vite |
| Rotas | React Router (rotas de navegador; o `vercel.json` e o `public/_redirects` mandam tudo para o `index.html`) |
| Dados e login | `@supabase/supabase-js` (login por link mágico, Postgres com RLS, Edge Functions) |
| Estilo | CSS puro com variáveis (`src/index.css`), sem biblioteca de componentes |
| Fonte | Nunito (Google Fonts), pesos 600, 700 e 800 |
| Instalação no celular | `manifest.webmanifest` e ícones em `public/` |

---

## Estrutura de pastas

```
site-teste/
├── index.html                 # metadados, fonte, manifesto
├── public/                    # ícones, manifesto, _redirects
├── src/
│   ├── main.tsx               # entrada; aplica o tema antes de desenhar
│   ├── App.tsx                # sessão, rotas e navegação
│   ├── estado.tsx             # contexto com perfil, candidaturas e avisos
│   ├── tema.ts                # tema automático, claro ou escuro
│   ├── index.css              # todo o estilo (variáveis, componentes, tema escuro, computador)
│   ├── telas/                 # uma tela por arquivo
│   │   ├── Entrar.tsx         # login por link mágico
│   │   ├── BoasVindas.tsx     # nome e aceite do combinado (primeiro acesso)
│   │   ├── Painel.tsx         # "Suas candidaturas"
│   │   ├── Vaga.tsx           # detalhe da candidatura
│   │   ├── Nova.tsx           # adicionar: colar link, digitar, print
│   │   ├── Agenda.tsx         # próximos passos com data
│   │   ├── Avisos.tsx         # e-mails encaminhados
│   │   ├── Perfil.tsx         # aba "Você"
│   │   └── Metricas.tsx       # só equipe
│   ├── componentes/
│   │   ├── base.tsx           # Logo, Ponto, Trilha, Monograma, Folha, Ícones, Nav
│   │   ├── Toast.tsx          # aviso rápido com "Desfazer"
│   │   ├── PrimeirosPassos.tsx
│   │   ├── Preparacao.tsx     # roteiro de entrevista e agradecimento
│   │   ├── PerguntaSemanal.tsx
│   │   ├── ContarProblema.tsx
│   │   └── AlertaGolpe.tsx
│   └── data/
│       ├── tipos.ts           # tipos (Candidatura, Evento, Aviso, Perfil, Métricas…)
│       ├── api.ts             # interface Api e escolha Supabase ou demonstração
│       ├── supabase.ts        # implementação com o banco real
│       ├── demo.ts            # implementação local (localStorage) e modo apresentação
│       ├── dominio.ts         # status, plataformas, datas, "aguarda você", sinais de golpe
│       ├── extras.ts          # busca, duplicadas, resumo, agenda, lembrete, .ics e planilha
│       └── arquivo.ts         # reduz e converte o print para base64
├── supabase/                  # banco, permissões e funções (ver "Back-end")
├── entrada-email/             # Worker da Cloudflare que recebe os e-mails
└── docs/
    ├── FRONT.md               # este arquivo
    └── prints/                # capturas usadas aqui
```

---

## Telas e funcionalidades

### 1. Entrar e boas-vindas

<img src="prints/entrar.png" width="220" align="right" alt="Tela de entrada">

- Login **sem senha**: a pessoa digita o e-mail e recebe um link mágico.
- **Só convidados entram.** Um gatilho no banco recusa e-mails fora da tabela `convidados`; o front mostra uma mensagem clara.
- No primeiro acesso, a tela **Boas-vindas** pede o nome e o aceite do combinado do teste (5 itens: duração, o que a equipe vê, o que fica guardado dos e-mails, pergunta semanal, como apagar tudo).

<br clear="right">

### 2. Suas candidaturas (painel)

<img src="prints/painel-cartoes.png" width="220" align="right" alt="Cartões com a trilha de etapas">

- **Resumo no topo:** em andamento, em entrevista e **"N aguardam você"** (em azul). Cada número funciona como filtro.
- **Primeiros passos** para quem acabou de entrar: adicionar candidaturas, encaminhar e-mails, atualizar uma etapa, pôr na tela inicial (no Android, abre o pedido de instalação nativo). Some quando tudo é feito ou com "Esconder".
- **Busca** por cargo ou empresa, **filtros** (Todas, Em análise, Entrevista, Salvas, Encerradas) e **ordem** (Novidades, Etapa, Data, Empresa).
- **Cartões** com as iniciais da empresa, a etapa, a **trilha de etapas** (padrão "Andamento" da marca), a origem (Link, Print, E-mail) e o motivo de a vaga aguardar a pessoa.
- **Arquivar todas** as vagas sem resposta há mais de 30 dias, com "Desfazer".
- Botão flutuante **+** para adicionar.

<br clear="right">

### 3. Adicionar candidatura

<img src="prints/nova.png" width="220" align="right" alt="Adicionar candidatura">

Três abas:

- **Colar link:** reconhece a plataforma pelo endereço (Gupy, LinkedIn, Indeed, Vagas.com, Catho, InfoJobs). Na Gupy (`empresa.gupy.io`), sugere o nome da empresa. O site não abre a página da vaga.
- **Digitar:** cargo, empresa, plataforma, etapa, data e local.
- **Print:** a pessoa envia um print de "Minhas candidaturas"; a função `ler-print` (IA) devolve a lista e a pessoa marca o que importar. O print é reduzido no navegador antes de enviar e não fica guardado.

Avisos durante o preenchimento: **vaga repetida** (mesma empresa e cargo parecido) e **sinais de golpe** no link.

<br clear="right">

### 4. Detalhe da vaga

<img src="prints/vaga-proximo.png" width="220" align="right" alt="Detalhe da vaga">

- **Etapas clicáveis** (Salva → Enviada → Em análise → Teste pendente → Entrevista → Aguardando retorno → Proposta), com aviso **"Desfazer"**.
- Ao ir para Teste ou Entrevista, abre a folha de **próximo passo** (o que e quando).
- **Próximo passo** em destaque, com "Feito", "Mudar" e **"Pôr no calendário"** (baixa um `.ics` com lembrete 1 hora antes, que abre no Google Agenda, no Outlook e no iPhone).
- **Editar** os dados da vaga, **anotar**, **encerrar** com desfecho (proposta aceita, um não, desisti, nunca responderam, vaga fechada) e **reabrir**.
- **Avisos desta vaga** e **linha do tempo** com a origem de cada evento.
- **Apagar** com confirmação.

<br clear="right">

### 5. Preparação para entrevista

<img src="prints/vaga-preparo.png" width="220" align="right" alt="Roteiro de preparação">

Aparece quando a vaga está em **Entrevista**:

- Roteiro de **7 itens** para marcar (reler a vaga, pesquisar a empresa, 3 exemplos, apresentação de 1 minuto, perguntas, faixa salarial, logística), com barra de progresso.
- **Anotações** da entrevista, salvas ao sair do campo.
- **"Já fiz a entrevista"** leva a vaga para Aguardando retorno.
- Nos 3 dias seguintes, um **texto de agradecimento** pronto para copiar.

<br clear="right">

### 6. Silêncio da empresa: follow-up e arquivar

<img src="prints/vaga-followup.png" width="220" align="right" alt="Follow-up e arquivar">

- Depois de **7 dias** sem novidade (em Enviada, Em análise ou Aguardando retorno), a vaga mostra quanto tempo faz e um **texto de follow-up** com o cargo e a data da candidatura.
- **"Arquivar sem retorno"** com "Desfazer". A partir de 30 dias, o botão ganha destaque.

<br clear="right">

### 7. Agenda

<img src="prints/agenda.png" width="220" align="right" alt="Agenda">

- Próximos passos com data, agrupados em **Passou do prazo**, **Hoje**, **Amanhã**, **Nos próximos 7 dias** e **Mais adiante**.
- Cada item tem **"Adicionar ao meu calendário"**.
- Próximos passos sem data aparecem no fim.

<br clear="right">

### 8. Avisos e alerta de golpe

<img src="prints/avisos-golpe.png" width="220" align="right" alt="Aviso com alerta de golpe">

- Lista do que chega pelos **e-mails encaminhados**: plataforma, remetente, assunto, trecho e a vaga ligada.
- Filtro **Não lidos**, **marcar como lido** e **abrir na plataforma**.
- Aviso sem vaga ligada: a pessoa escolhe a vaga numa lista.
- Aviso de recusa: botão **"Encerrar esta vaga"** (o servidor nunca encerra sozinho).
- **Alerta de golpe** quando aparecem pedido de pagamento ou Pix, conversa só pelo WhatsApp, selfie, dados do banco, ganho fácil ou link encurtado. O texto explica e não acusa.

<br clear="right">

### 9. Você (perfil)

<img src="prints/voce-numeros.png" width="220" align="right" alt="Aba Você">

- **Sua busca em números:** candidaturas no mês, % com resposta, quantas chegaram à entrevista e gráfico por plataforma.
- **Baixar minhas candidaturas** em planilha (`.csv` em UTF-8, abre no Excel e no Google Planilhas).
- **Encaminhar e-mails:** endereço pessoal (`<token>@<domínio>`), botão de copiar e passo a passo para Gmail (com o filtro pronto) e Outlook.
- **Lembretes por e-mail** (liga e desliga) e **prévia** do lembrete do dia seguinte.
- **Tema:** Automático, Claro ou Escuro.
- **Contar um problema**, **Sair** e **Apagar minha conta e meus dados**.
- Para admins: link para **Métricas**. Na demonstração: **Simular um e-mail encaminhado**.

<br clear="right">

### 10. Pergunta da semana

Uma vez por semana, a partir do 3º dia de uso, aparece uma folha com **nota de 1 a 5** e comentário opcional. "Agora não" adia para o dia seguinte. A pergunta pode ser trocada por semana na tabela `perguntas_semanais`.

### 11. Contar um problema

Disponível na aba Você e no menu lateral do computador. Envia o texto com o **nome da tela** e o **tipo de aparelho**, sem dados das candidaturas.

### 12. Métricas (só equipe)

<img src="prints/metricas.png" width="220" align="right" alt="Métricas do teste">

Visível só para e-mails da tabela `admins`. Mostra números somados, vindos da função `metricas_teste()`:

- quem entrou, ativos hoje e nos últimos 7 dias, candidaturas e média por pessoa;
- quem encaminha e-mail, avisos recebidos e avisos com sinal de golpe;
- lembretes enviados e desligados;
- pessoas ativas por dia (gráfico), candidaturas por origem e por etapa, uso de cada função;
- respostas da pergunta da semana e comentários;
- problemas relatados.

<br clear="right">

### 13. Computador e modo escuro

<img src="prints/escuro.png" width="220" align="right" alt="Painel no modo escuro">

- A partir de **960 px** de largura, a navegação de baixo vira **menu lateral** com "Adicionar" e "Contar um problema", e os cartões ficam em duas colunas.
- **Modo escuro** segue o aparelho (ou é fixado em Você › Tema). Segue a regra da marca: ponto do logo azul-claro sobre preto, o ponto preto de "novidade" vira branco.

<br clear="right">

---

## Camada de dados

Todas as telas falam com uma única interface, `Api` (`src/data/api.ts`). Ela tem duas implementações:

| Implementação | Quando é usada | Onde guarda |
|---|---|---|
| `criarApiSupabase` (`supabase.ts`) | Quando `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` existem | Postgres do Supabase, com RLS |
| `criarApiDemo` (`demo.ts`) | Quando faltam as variáveis | `localStorage` do navegador |

Principais métodos: `sessao`, `entrar`, `sair`, `perfil`, `aceitarTermos`, `atualizarPerfil`, `candidaturas`, `candidatura`, `criarCandidatura`, `atualizarCandidatura`, `apagarCandidatura`, `eventos`, `adicionarEvento`, `avisos`, `marcarAvisoLido`, `vincularAviso`, `lerPrint`, `importar`, `perguntaDaSemana`, `respostaDaSemana`, `responderSemana`, `reportarProblema`, `registrarUso`, `ehAdmin`, `metricas`, `apagarMeusDados`.

O contexto `ProvedorDados` (`estado.tsx`) carrega perfil, candidaturas e avisos, e recarrega quando a aba volta a ficar visível.

---

## Regras de negócio

Ficam em `src/data/dominio.ts` e `src/data/extras.ts`, separadas das telas.

**Etapas e pontos de status** (sistema da marca: a forma do ponto diz o status)

| Etapa | Ponto |
|---|---|
| Salva, Encerrada | anel cinza |
| Enviada, Em análise, Teste pendente, Aguardando retorno | anel azul (andamento) |
| Entrevista, Proposta | ponto azul cheio (avanço) |
| Mensagem nova | ponto preto (novidade) |

**"Aguarda você"** (`motivoAguarda`), nesta ordem:
1. Próximo passo hoje, amanhã ou em até 3 dias.
2. Teste pendente, ou prazo do teste que passou há até 2 dias.
3. Mensagens não lidas ligadas à vaga.
4. 7 dias ou mais sem novidade (follow-up); 30 dias ou mais (sugere arquivar).

**Datas** contam dias de calendário (`diasDesde`, `diasAte`), nunca negativos para o passado.

**Sinais de golpe** (`sinaisDeGolpe`): a mesma lista roda no servidor (`receber-email`), que lê o e-mail inteiro. Num e-mail de plataforma conhecida, "WhatsApp" sozinho não dispara alerta.

---

## Identidade visual

| Item | Valor |
|---|---|
| Azul | `#2563EB` (azul-claro `#5B9DFF` só sobre preto) |
| Preto | `#0B0B0B` |
| Fundo claro | `#EEF2FF` |
| Texto de apoio | `#6B7280` |
| Fonte | Nunito 600/700/800 |
| Espaçamentos e raios | múltiplos de 7 (7, 14, 21, 28, 35…) |
| Logo | código oficial do kit (malha 63 × 77, traço 7), em `componentes/base.tsx` |

As cores ficam em variáveis no `:root` de `index.css`. O tema escuro redefine as mesmas variáveis. Botões azuis usam `--no-azul` para o texto, que muda de branco para preto no escuro.

---

## Acessibilidade

- Botões, links e campos reais, com `label`. Alvos de toque de 44 px ou mais.
- Folhas (modais) com `role="dialog"`, foco preso dentro, Esc para fechar e foco devolvido ao fechar.
- Avisos rápidos em `aria-live`. Ícones decorativos com `aria-hidden`; botões só com ícone têm `aria-label`.
- Estado de filtros e abas com `aria-pressed`, `aria-selected` e `aria-current="step"` nas etapas.
- Status nunca só por cor: sempre há o nome da etapa ao lado do ponto.
- Animações curtas e desligadas com `prefers-reduced-motion`.
- Campos com fonte de 16 px para o iPhone não dar zoom.

---

## Modo demonstração e modo apresentação

**Demonstração:** sem Supabase, o site usa dados de exemplo de empresas fictícias (Lumen Tech, Orla Studio, Verde Vivo, Rota Logística, Grupo Seiva). Qualquer e-mail entra. Uma faixa preta no topo avisa que é demonstração. Na aba Você há "Simular um e-mail encaminhado" (o primeiro gera um exemplo de golpe).

**Apresentação** (só na demonstração), para prints e slides:

| Endereço | O que mostra |
|---|---|
| `/?apresentacao=entrar` | Tela de entrada |
| `/?apresentacao=1` | Logado como "Ana", dados fixos, sem a faixa |
| `/vaga/vaga-dados?apresentacao=1` | Vaga em Entrevista, com preparação |
| `/vaga/vaga-growth?apresentacao=1` | Vaga parada há 11 dias (follow-up) |
| `/avisos?apresentacao=1` | Avisos com um exemplo de golpe |
| `?tema=escuro` ou `?tema=claro` | Força o tema |

O modo apresentação não grava nada no navegador.

---

## Métricas de uso

O front registra eventos sem conteúdo (`api.registrarUso`), que alimentam a tela de Métricas:

`abriu`, `aceitou_termos`, `criou_candidatura`, `mudou_status`, `enviou_print`, `leu_aviso`, `abriu_link`, `copiou_endereco`, `copiou_filtro`, `copiou_followup`, `copiou_agradecimento`, `marcou_preparo`, `arquivou`, `baixou_evento`, `baixou_planilha`, `respondeu_semana`, `relatou_problema`, `ligou_lembretes`, `desligou_lembretes`.

O servidor registra também `aviso_recebido` e `print_lido`.

---

## Privacidade

- Cada pessoa só lê e altera os próprios dados (Row Level Security em todas as tabelas).
- A equipe vê só números somados, mais os comentários da pergunta semanal e os relatos de problema (a pessoa é avisada).
- De cada e-mail encaminhado ficam só remetente, assunto e um trecho de até 280 caracteres.
- O print vai para a IA e não é guardado.
- "Apagar minha conta" remove tudo na hora (`apagar_meus_dados`), e a planilha permite levar os dados.
- `index.html` e `vercel.json` pedem que buscadores não indexem o site (`noindex`).

---

## Back-end que o front usa

Detalhes de instalação no [README](../README.md).

| Peça | Arquivo | O que faz |
|---|---|---|
| Banco | `supabase/migrations/0001_inicio.sql` | Tabelas, RLS, convidados, admins, métricas, apagar dados |
| Banco | `supabase/migrations/0002_lembretes_preparo_alertas.sql` | Lembretes, preparação, alerta de golpe, problemas |
| Agendamento | `supabase/migrations/0003_agendar_lembretes.sql` | Lembrete diário às 8h (pg_cron) |
| Função | `supabase/functions/ler-print` | Lê o print com a API do Claude (limite de 20 por pessoa por dia) |
| Função | `supabase/functions/receber-email` | Classifica o e-mail, liga à vaga, avança a etapa e marca sinais de golpe |
| Função | `supabase/functions/lembretes-diarios` | Envia o lembrete pelo Resend só quando há algo pendente |
| Worker | `entrada-email/` | Recebe os e-mails na Cloudflare e repassa para `receber-email` |

---

## Publicação

Qualquer hospedagem de site estático serve (Vercel, Netlify, Cloudflare Pages):

- comando de build: `npm run build`
- pasta publicada: `dist`
- variáveis: as três `VITE_...` da tabela de [Como rodar](#como-rodar)

As rotas já estão cobertas por `vercel.json` (Vercel) e `public/_redirects` (Netlify e Cloudflare Pages).

---

## O que ainda falta

- Criar as contas e ligar o banco, as funções e a entrada de e-mail (passo a passo no [README](../README.md)).
- Revisão jurídica do combinado do teste e da política de privacidade.
- Escrever as regras dos 100 fundadores.
- Testar o login, o print e os e-mails com contas reais. Até agora, tudo foi testado em modo demonstração e as funções do servidor com dados falsos.
