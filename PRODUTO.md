# Educador Físico — Visão do produto

> Documento de referência sobre do que o app se trata, de ponta a ponta — o que já existe e o
> que a ideia prevê como versão completa. Serve de base pra decisões de UX/visual e pra qualquer
> pessoa nova que precise entender o produto sem reconstruir o contexto lendo código. Para o
> complemento técnico (estrutura de código, armadilhas conhecidas, comandos), ver
> `ARQUITETURA.md`.

## O que é

Um app mobile pra **educadores físicos registrarem, em tempo real, durante o treino**, como o
esforço e a dor do cliente evoluem sessão a sessão — substituindo a prancheta/caderno de papel
ou o WhatsApp com anotações soltas. Não é um app de treino pro próprio usuário treinar sozinho:
é uma ferramenta de trabalho pro profissional que está treinando outra pessoa.

O conteúdo clínico das escalas (o que cada nota de 0 a 10 significa, os cortes de intensidade,
etc.) vem de material de referência do educador físico **Rafael de Souza Iyama** (CREF 010255),
citando fontes reconhecidas da ciência do exercício: *ACSM's Guidelines for Exercise Testing and
Prescription* (2020), Robertson et al. (escala OMNI-RES, 2003), Zourdos et al. (escala RIR, 2016)
e a literatura padrão de NPRS (escala numérica de dor).

## Pra quem é

Educadores físicos e personal trainers que atendem clientes presencialmente (academia, estúdio,
domicílio) e querem substituir registro em papel por um histórico digital comparável entre
sessões — sem precisar de internet, sem depender de login, sem fricção no meio do treino.

## O momento de uso que define o design

Isso está documentado como intenção explícita no próprio código (`scale-picker.tsx`): o app é
usado **em pé, com o celular na mão**, no intervalo entre séries — não sentado, preenchendo
formulário com calma. O educador e o cliente costumam olhar o mesmo número juntos, a curta
distância. Qualquer decisão de produto ou de UX precisa respeitar essa janela de tempo curta e
essa postura.

## Design visual

Desde 2026-09-10 o app usa o design system **"Clinical High-Contrast Dark"**, desenhado no Stitch
(projeto "Design de App Premium") a partir desse mesmo momento de uso: fundo bem escuro (OLED
pitch) pra reduzir reflexo sob luz de academia e poupar bateria em turnos longos, contraste alto,
alvos de toque generosos (mínimo 56px), números tabulares grandes pra leitura rápida a distância.

**Não existe variante clara** — é uma decisão de produto, não uma lacuna: o app roda sempre no
tema escuro (`src/hooks/use-theme.ts`, `app.json` com `userInterfaceStyle: "dark"`).

- Fonte: Inter (`@expo-google-fonts/inter`)
- Ícones: Material Symbols via ligadura de fonte (`@expo-google-fonts/material-symbols`,
  `src/components/material-symbol.tsx`)
- Tokens de cor/espaçamento/raio: `src/constants/theme.ts`

Ao portar o design do Stitch pro código real, alguns elementos dos protótipos **não foram
replicados de propósito**, por integridade dos dados clínicos ou porque não correspondem ao
estado real do produto:
- Nenhum valor de escala é auto-registrado (o protótipo tinha um atalho "Série Concluída" que
  gravava um OMNI 8 fake — removido).
- Nenhum indicador de identidade/sincronização é mostrado sem existir de fato (o protótipo
  mostrava "CREF" e "Supabase Sync Pronto" fixos; o app não tem login nem usa Supabase em
  nenhuma tela ainda — ver tabela de gaps abaixo).

## Como funciona, ponta a ponta

O app abre direto em **4 abas** (`src/app/(tabs)/`):

1. **Clientes** — lista com busca, filtros (Hoje / Todos / Alerta de dor) e, por cliente, a
   telemetria da última sessão + atalho "Iniciar sessão" direto da lista.
2. **Treino ativo** — sessões abertas (`finalizada_em IS NULL`) de qualquer cliente, com
   cronômetro ao vivo, pra retomar uma sessão que ficou em andamento.
3. **Evolução** — visão agregada do consultório: sessões na semana, clientes ativos nos últimos
   30 dias, alertas de dor abertos, e a lista de clientes ordenada por atividade recente.
4. **Ajustes** — estado real do app (armazenamento local, sem login), atribuição da fonte
   clínica das escalas, atalho pra consulta e versão do app.

Fluxo de uma sessão:

1. **Cadastrar cliente** — nome + contato opcional (WhatsApp/e-mail). Sem CPF, sem dados
   clínicos estruturados além do que a sessão gera.
2. **Abrir o histórico do cliente** — sessões anteriores (expansíveis, mostrando as leituras
   cronológicas de cada uma), gráfico de evolução do esforço (OMNI) nas últimas sessões, e
   resumo geral (carga média, pico de dor histórico, duração média).
3. **Iniciar uma sessão** — cria um registro de sessão vinculado ao cliente, com horário de
   início.
4. **Durante o treino, registrar leituras rápidas** — quatro tipos, cada um abrindo um seletor
   de tela cheia com números grandes:
   - **Borg CR10** (0–10) — percepção de esforço em exercício aeróbio.
   - **OMNI-RES** (0–10) — percepção de esforço em treino de força.
   - **Dor / NPRS** (0–10) — intensidade de dor por autorrelato.
   - **FC** (bpm) — frequência cardíaca, hoje digitada manualmente.
   Cada leitura fica registrada com timestamp e aparece na linha do tempo da sessão, mais
   recente primeiro. A tela também mostra telemetria ao vivo (FC atual, média de Borg, pico de
   dor da sessão) e a curva de esforço da sessão em gráfico.
5. **Anotar uma nota livre da sessão** (opcional) — salva como rascunho assim que digitada, não
   só no fim.
6. **Finalizar a sessão** — leva pra uma tela de **resumo** (médias, picos, duração, curva de
   séries) onde o educador revisa/edita a nota antes de consolidar. Só aí `finalizada_em` é
   gravado. Dá pra compartilhar esse resumo com o cliente via WhatsApp.
7. **Consultar as escalas de referência** a qualquer momento (`/escalas`), fora do fluxo de
   registro — útil pra explicar pro cliente o que cada nota significa.

## Modelo de dados (hoje, local)

```
clientes (id, nome, contato, criado_em)
   └─ sessoes (id, cliente_id, iniciada_em, finalizada_em, nota)
         └─ leituras (id, sessao_id, tipo['borg'|'omni'|'dor'|'fc'], valor, registrada_em)
```

Simples de propósito: cada leitura é um ponto no tempo, tipado, o que permite tanto a linha do
tempo dentro da sessão quanto médias/gráficos de evolução entre sessões.

## Estado atual (MVP) vs. versão completa

| Área | Hoje (MVP) | Versão completa prevista |
|---|---|---|
| Armazenamento | 100% local (SQLite) + sincronização por e-mail/senha como backup — testado ponta a ponta em device físico em 2026-09-21 (cadastro, login e sync confirmados, dados batendo nas 3 tabelas remotas) | Merge de conflito multi-dispositivo fica pro gap abaixo |
| Login | E-mail/senha via Supabase Auth, tela de login/cadastro protege o app (`src/app/(auth)/`) — testado ponta a ponta em device físico | — |
| Frequência cardíaca | Perfil BLE padrão "Heart Rate" (`react-native-ble-plx`) — conecta a qualquer monitor de peito/pulso que anuncie esse serviço (Polar, Garmin, cintas genéricas), auto-preenche o modal de FC com o bpm ao vivo. **Testado em device físico** em 2026-09-25 (permissão real concedida, scan real iniciado) | Confirmar pareamento/leitura com um monitor BLE físico de verdade (não testado nesta sessão por falta de um à mão) |
| Edição/exclusão de cliente, sessão ou leitura | Implementada; leitura pode ser editada durante a sessão e excluída também pelo prontuário | Falta validar os fluxos em device físico |
| Transcrição de voz na nota de fechamento | Grava áudio (`expo-audio`) e transcreve via Gemini (Google AI Studio, tier gratuito) chamado de uma Edge Function no Supabase (a chave da API nunca entra no bundle do app). **Testado ponta a ponta em device físico** em 2026-09-25 (gravou, transcreveu, texto certo apareceu na nota) | Tier gratuito do Gemini responde 503 "high demand" com alguma frequência sob carga — mitigado com uma tentativa extra na function, não eliminado |
| Multi-dispositivo | Sync continua sendo last-write-wins (sem merge campo a campo), mas agora detecta e avisa na aba Ajustes quando uma sincronização sobrescreveu uma linha que tinha sido editada em outro aparelho entre dois syncs — deixa de ser silencioso | Merge de campo a campo, se algum dia for necessário |
| Versão web (PWA) | Builda e roda no navegador (testado), instalável, **e já em deploy ativo na Vercel** (`educador-fisico-app.vercel.app`, deploy automático a cada push) | FC via Bluetooth não funciona no navegador (react-native-ble-plx é só nativo) — escondido de propósito na versão web |

## ARCO — versão completa (em implementação desde 2026-12-05)

O relatório "App EF - ARCO - Relatório.pdf" (Rafael de Souza Iyama) define o produto completo em
7 etapas: anamnese, avaliação física, planejamento, prescrição, prontidão, monitoramento e
progresso. Decisões tomadas pelo usuário em 2026-12-05:
- Implementar as 3 fases do relatório em ordem: **Fase 1** anamnese + avaliação (etapas 01–02),
  **Fase 2** calendário + prescrição + prontidão (03–05), **Fase 3** monitoramento + progresso (06–07).
- O nome do app continua o atual (não vira "ARCO").
- Terá **app do aluno** além do profissional: o aluno responde anamnese e prontidão no próprio
  celular. Isso muda o "não é app pro cliente final" acima — o aluno responde, não treina sozinho.
- O openGym (github.com/DuarteSantos8/openGym) é só referência de funcionalidade: é AGPL-3.0 e as
  mídias de exercícios são de terceiros, licenciadas só pra ele — nada de código ou mídia copiados.

**Fase 1 — feita (lado do profissional):** cadastro do cliente com nascimento, sexo, altura,
objetivo e frequência; anamnese dos 9 pilares (perguntas em sequência na 1ª vez, depois
"Atualizar" por pilar, pontos de atenção automáticos); avaliação física dos 5 pilares com datas,
"atualizar um, vários ou todos", cálculos (IMC, RCQ, % gordura Jackson-Pollock 7 dobras + Siri,
massa magra, 1RM Brzycki/Epley), classificações com fonte (AHA 2017, ADA, NCEP, OMS), gráficos
de evolução; relatórios em PDF das duas (nome e CREF do profissional vêm de Ajustes). O texto das
perguntas da anamnese e as faixas de classificação **precisam da revisão do Rafael**. A conta do
aluno (convite por código) responde a anamnese no celular — ver pendência 5.

**Fase 2 — feita no lado do profissional (2026-12-06):** perfil do cliente → "Calendário e
treinos": calendário mensal com marcas de força, aeróbio e prontidão; cada dia abre a prescrição
(força: 11 variáveis por exercício, com agrupamento bi-set/circuito/cluster e link de vídeo;
aeróbio: modalidade, blocos por zona Z1–Z5 com tempo ou km e FC alvo), copiar treino para +7 dias,
e a **prontidão** do dia: índice de bem-estar (6 itens, ≥80% alta / 60–79% ajustar / <60%
reduzir), salto vertical (CMJ) e VFC (lnRMSSD) comparados com a média e o DP do próprio cliente
(−0,5 e −1 DP). Exercícios têm só sugestão de nomes (sem mídia de terceiros); o vídeo é um link que o
profissional cola. Tabelas `treinos` e `prontidoes` (migração `20261207_fase2.sql`, já aplicada).
O aluno responde o bem-estar do dia no próprio celular (início do aluno → "Bem-estar de hoje";
função `registrar_meu_bem_estar`, migração `20261208`; uma resposta por dia, o índice é calculado no
banco). Falta da Fase 2: PDF da prescrição, visão semanal do calendário, e a revisão do
Rafael nas opções do questionário de bem-estar e no mínimo de 3 medidas para comparar.

**Fase 3 — feita no lado do profissional (2026-12-06):** no resumo da sessão, o cartão "Carga da
sessão": **carga interna** (FC média e pico em % da FC máxima — Tanaka, 208 − 0,7 × idade —, tempo
por zona Z1–Z5 e calorias pela fórmula de Keytel, que pede peso da avaliação e sexo) e **carga
externa prescrita** (exercícios, séries, repetições e volume em kg do treino de força do dia).
Tempo por zona e calorias são estimativas a partir das leituras de FC pontuais (cada leitura vale
até a próxima, no máximo 5 min). Perfil do cliente → "Progresso": bem-estar com contagem por faixa,
CMJ e VFC com média/DP/CV, esforço e dor das sessões.

**Fase 3 — fechada (2026-12-06):** na tela da sessão, o cartão de FC mostra % da FC máxima e zona
(Z1–Z5) em tempo real — com monitor Bluetooth conectado vale o bpm ao vivo, senão a última FC
registrada — e o cartão "Carga executada" registra, série a série, repetições e carga reais por
exercício (os do treino prescrito do dia, mais "outro exercício"; sugere a última carga usada).
Tabela local `series_executadas` (migração 7), nuvem `20261209_series_executadas.sql` (aplicada) e
sync por cliente. O resumo da sessão mostra a carga executada e o % do volume prescrito. **Falta:**
a revisão do Rafael nos limites das zonas e nas fórmulas, e testar no aparelho.

### Pendências (registradas em 2026-12-06, o usuário revisa em 2026-12-07)

1. ~~Aplicar a migração no Supabase~~ — **feito em 2026-12-06** (API de gerenciamento, colunas e
   tabelas conferidas). Já pode dar push.
2. **Revisão clínica do Rafael** — texto das perguntas da anamnese (`src/constants/anamnese.ts`) e
   faixas de classificação (`src/constants/avaliacao.ts`). VO₂, salto e sentar-levantar ficam com
   classificação escolhida pelo profissional.
3. **Build nativo novo** do app no celular (entraram `expo-print` e `expo-sharing`).
4. ~~Bug de sincronização das exclusões~~ — **corrigido em 2026-12-06** (migração local 5 com
   gatilhos + tabela `exclusoes`; datas comparadas com `Date.parse`). **Falta testar em aparelho
   físico** (exclusão num aparelho some no outro).
5. ~~Conta do aluno~~ — **implementada em 2026-12-06** (migração `20261206_aluno.sql` já aplicada). O
   profissional toca em "Convidar aluno" no perfil do cliente e passa o código (8 caracteres, uso
   único); o aluno abre "Sou aluno", cria a conta com o código e responde a anamnese no celular
   (`src/app/aluno`). O aluno não acessa as tabelas: só funções que enxergam o cliente dele, e o
   resumo/nível do profissional nunca são sobrescritos. Testado na nuvem com usuários temporários;
   **falta testar no aparelho** (e o cliente precisa estar sincronizado antes de gerar o código).
6. **Biblioteca de exercícios (Fase 2)**: mídia do openGym não pode ser usada (app pago). Avaliar
   free-exercise-db (confirmar a licença) ou vídeos gravados pelo profissional.
7. **Testar no Android** — **testado em 2026-12-06** num Galaxy via USB (build de desenvolvimento
   antigo, sem módulos de PDF): calendário, prescrição de força, sessão com séries executadas,
   zona de FC ao vivo (150 bpm → Z4, 82% de 183), resumo com carga interna/externa (760 de 1.200 kg
   = 63%), prontidão (CMJ), Progresso, anamnese e geração do código de convite — tudo funcionou.
   **Ainda sem teste:** PDFs (precisa de build novo), monitor BLE, exclusões entre dois aparelhos,
   conta do aluno no celular dele, bem-estar do aluno.
8. ~~Fechar a Fase 3~~ — feito em 2026-12-06. Séries, zona ao vivo (digitando a FC) e resumo testados no aparelho; falta só o monitor BLE.
9. **Sessões antigas encerradas (2026-12-06)** — as 6 sessões de setembro do cliente de teste
   Joao_Teste que estavam "em andamento" foram finalizadas pelo fluxo normal (Finalizar → consolidar);
   nada foi excluído. Como o término foi gravado hoje, elas ficam com duração de ~1.700–1.850 h e
   distorcem a "duração média". Decidir: excluir essas sessões de teste ou corrigir a duração.
   O app não tem "pausar sessão"; se o profissional precisar, é uma funcionalidade nova.
11. **Build nativo novo (2026-12-06)** — disparado no EAS (perfil `development`, APK) para ter
    `expo-print`, `expo-sharing` e BLE: https://expo.dev/accounts/gabrielscrin/projects/educador-fisico-app/builds/00995c16-7cb2-4a7c-b967-c47e0e66f539.
    Próximo: instalar no celular por adb e testar o PDF e o monitor de FC (BLE).
12. **PDF do ARCO no GitHub — decisão pendente.** O repositório é **público** e o arquivo
    `App EF - ARCO - Relatório.pdf` (3 MB) está versionado desde o commit e3851ec. Opções: (A) deixar,
    se não for sensível; (B) reescrever o histórico sem o PDF e dar `push --force` em `main` e nas
    branches `claude/*` (muda os hashes, redeploy no Vercel; o GitHub ainda guarda cópias em cache e
    nas referências dos PRs #1 e #2, só o suporte do GitHub limpa); (C) tornar o repositório
    privado (feito pelo dono, nas configurações). Em qualquer caso, mover o PDF para fora do git e
    pôr no `.gitignore`. **Nada foi reescrito ainda.** Backup completo antes de qualquer mudança:
    `C:\Users\gabon\AppData\Local\Temp\educador-backup.bundle` (pode ser apagado pela limpeza do Windows;
    refazer com `git bundle create <arquivo> --all`).
13. **Conexão com o Meta Muse — protótipo no ar (2026-12-07).** Endereço:
    `https://apyfxpegxjfgznmfvqzq.supabase.co/functions/v1/muse-mcp` (MCP, somente leitura). A pessoa
    entra com a conta do app e autoriza em `/oauth/consent` (OAuth 2.1 do Supabase, em beta, com
    registro dinâmico ligado). Profissional vê os próprios clientes; aluno vê só a si. O secret
    `MUSE_CLIENTES` limita o protótipo ao **Joao_Teste** (`*` libera todos — só com consentimento dos
    alunos). Migração `20261210_muse_oauth.sql`: token de app conectado não usa a API de dados.
    Testado ponta a ponta com conta temporária (API e tela). **Falta** (teste com o Muse real: feito, ver item 14):
    botão "Desconectar" em Ajustes; política de privacidade e revisão jurídica (LGPD, menores);
    envio ao Muse Connector Platform (1 clique). Para desligar: desativar o OAuth Server no Supabase
    ou apagar a função `muse-mcp`.
14. **Muse conectado de verdade (2026-12-07)** — o usuário confirmou que deu certo. Como foi:
    o botão "Conectar" do Muse pede um **ID do cliente**; foi criado no Supabase um cliente OAuth
    manual "Meta Muse" (público, PKCE, sem segredo, retorno
    `https://agent.meta.ai/api/hatch/oauth/callback`). O ID está em Supabase → Authentication →
    OAuth Apps. Depois: colar o ID, entrar com a conta do app, tocar em Autorizar. O consentimento e a
    sessão OAuth foram registrados no Supabase. Segue limitado ao Joao_Teste.
    **O usuário achou digitar ID complicado**: aluno e profissional comum não podem passar por isso.
    Próximos passos: botão "Desconectar", política de privacidade, botão "Conectar ao Muse"/QR code
    no app, e envio ao Muse Connector Platform (conexão sem digitar nada).
15. **Versão final instalada (2026-12-07)** — build EAS `preview` (APK, abre sem computador), com as
    variáveis `EXPO_PUBLIC_SUPABASE_*` cadastradas no ambiente `preview` do EAS. PDF da anamnese
    testado no aparelho (build de desenvolvimento). **Para o próximo build:** correção da data local
    (commit c745af7) e nome legível do arquivo PDF (hoje sai um código). Monitor BLE sem teste.
10. **Dados de teste restantes no Joao_Teste**: um treino, uma sessão consolidada, um CMJ,
    nascimento/sexo e o código de convite Q6BEZ6A3 (não usado).

## Preparação para vender (2026-12-08)

Feito no código e publicado: política de privacidade e termos (`src/constants/legal.ts`,
rascunho sem revisão de advogado), aceite no cadastro e para contas antigas, exclusão de conta
(migração `20261211_excluir_conta.sql`) e "esqueci minha senha".

Migrações 20261211 e 20261212 aplicadas e `/redefinir-senha` liberado em 2026-12-08; exclusão de
conta testada com conta descartável. Falta: SMTP próprio no Supabase (não há), testar a redefinição
de senha com e-mail real e revisão jurídica. Contato legal: mkt@arcoalianca.com.br.
Dados da ARCO vêm do rodapé oficial (pasta `01 - ARCO`).

Decisões do usuário: Rafael autorizou o uso (grupo do WhatsApp) e está revisando o conteúdo
clínico; escala Borg tratada como de uso livre; sem lojas por ora (custo); cobrança por link
(Stripe ou Hotmart, a decidir); nome novo ligado à "ARCO" (substitui a decisão de manter o nome);
planos pagos de infraestrutura e repositório privado ficam para depois.


### Ideias vindas do GymMane (2026-12-08, código próprio, nada copiado — o dele é GPL-3.0)

Tipo da série (aquecimento, drop, até a falha; aquecimento fica fora do volume e dos recordes),
recordes por exercício com curva de 1RM estimado (tela Progresso) e importação do CSV do Hevy e do
Strong (formatos montados sem arquivo real: testar com um).
Galeria de exercícios (aba Exercícios, prescrição e sessão): usa as ilustrações obtidas via GymMane
(Workout Guide e Everkinetic, CC BY-SA 4.0), com o crédito visível no app. Falta testar no aparelho.

## Cobrança: Hotmart primeiro, Stripe na etapa de escala

Em 2026-12-14: produto ARCO Move na Hotmart (ID 9257653, aprovado, "Vendas ativas"),
https://pay.hotmart.com/R108959599W, webhook 2.0.0 para `supabase/functions/hotmart-webhook`. Teste da Hotmart
recebido e compra, cancelamento e reembolso simulados com conta descartável. **Falta:** publicar o app (liga a
cobrança e começa os 7 dias; bônus de 6 meses para quem está em `bonus_emails`, a lista do painel do projeto `arco-bonus`), e-mails de cortesia e uma compra real para confirmar que o `sck` volta no aviso
(sem ele, a conta é achada pelo e-mail da compra). O Stripe abaixo ficou pronto em modo de teste, para depois.

## Cobrança por Stripe (decidida e codificada em 2026-12-14, ainda não ligada)

7 dias grátis sem cartão, depois R$ 29,90 por mês; aluno não paga. Código: `supabase/migrations/20261214_assinaturas.sql`
(`meu_acesso()`), função `stripe-webhook`, tela `src/app/assinatura.tsx` e `src/hooks/use-assinatura.tsx`.
Fica desligada enquanto `src/constants/assinatura.ts` não tiver o link. **Para ligar:** pôr `STRIPE_SECRET_KEY`
(primeiro a de teste) no `.env` e rodar `node --env-file=.env scripts/configurar-stripe.mjs <e-mails de cortesia>`.
**Falta:** pagar e cancelar em modo de teste (banco e função ainda não rodaram). O bloqueio é feito no app,
não nas tabelas. Substitui o plano RevenueCat abaixo.

## Assinatura (planejado, ainda não implementado)

Decisão tomada em 2026-09-26: o app vai ganhar um serviço de assinatura (o educador físico paga
pra usar, Free limitado + Pro), vendida nativamente pelas lojas (App Store/Play Store) via
RevenueCat. Nada disso está implementado ainda — plano completo, decisões e fases em
`ASSINATURA.md`.

## Fora de escopo, por ora

- Qualquer coisa voltada ao *cliente final* treinar sozinho (isso é ferramenta de trabalho do
  educador, não um app de treino self-service).
- ~~Prescrição de treino / biblioteca de exercícios~~ — **revertido em 2026-12-05**: o app passa
  a seguir o relatório "App EF - ARCO" (ver seção abaixo), que inclui prescrição na Fase 2.
- Cobrança, agenda, financeiro — nada disso está no código ou foi mencionado como intenção.

## Fontes usadas pra montar este documento

- `SETUP.md` (descrição original do produto)
- `src/db/schema.ts`, `src/db/queries.ts` (modelo de dados real)
- `src/constants/scales.ts` (conteúdo clínico das três escalas)
- `src/constants/theme.ts`, `src/hooks/use-theme.ts` (design system real)
- `src/components/scale-picker.tsx` (comentário de intenção de uso em pé/tempo real)
- `src/app/sessao/[id].tsx`, `src/app/sessao/[id]/resumo.tsx` (fluxo de sessão e fechamento)
- `src/app/(tabs)/` (estrutura de navegação em abas)
- Projeto Stitch "Design de App Premium" (origem do design system e das telas de referência)
- Teste ao vivo do app num device físico em 2026-09-10
