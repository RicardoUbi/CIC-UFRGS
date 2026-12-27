# Análise de Curso

Aplicativo web para acompanhar o currículo da UFRGS (créditos, pré-requisitos, reprovações, plano de estudos e guia de professores), com **um mesmo frontend** para múltiplos perfis/cursos (`ru` = Ciência da Computação, `ac` = Biomedicina).

O login usa o **cartão UFRGS** (que identifica o perfil) e uma **senha escolhida pela pessoa** no primeiro acesso. A senha deve ter de 6 a 100 caracteres e é verificada pelo servidor; a sessão fica em `sessionStorage` por 24 horas.

## Estrutura

```
frontend/   React 19 + Vite + TypeScript + Mantine + lucide-react (SPA)
docs/       contrato da API
```

O frontend só conhece a URL da API configurada em `VITE_API_URL` (veja `frontend/.env.example`).

## Pré-requisitos

- Node.js 20+ (testado com Node 24) e npm.

## Primeiros passos

```bash
npm install
npm run dev
```

Crie `frontend/.env.local` (ignorado pelo git) com a URL da API:

```env
VITE_API_URL=https://sua-api.exemplo/exec
```

Abra `http://localhost:5173`. A porta padrão do Vite é `5173`.

## Funcionalidades

- **Login por cartão UFRGS + senha**: o cartão (somente dígitos, 4–20) identifica o perfil; no primeiro acesso, a pessoa cria a própria senha (6–100 caracteres, com confirmação). A senha é verificada por hash salgado no servidor, nunca em texto puro; 5 falhas consecutivas bloqueiam por 15 minutos.
- **Visão Geral**: análise e recomendações (alertas estruturados em JSX, sem HTML dinâmico) com códigos de disciplina clicáveis, listas de aprovadas/cursando/reprovações pendentes e progresso por categoria.
- **Plano de Estudos**: simulação de semestres por carga de créditos (16/20/24/28 ou padrão do perfil), com ou sem eletivas; disciplinas `marco` não consomem carga; gates `credMin` são considerados. Inclui exportação do plano em PDF pela impressão do navegador (botão “Exportar PDF”, com layout de impressão próprio).
- **Preferências para o próximo semestre**: no modal da disciplina é possível fixar disciplinas pendentes e elegíveis para o próximo semestre e anotar um professor desejado (texto livre com sugestões do guia). As fixadas entram primeiro no bloco seguinte do plano, mesmo acima da carga escolhida (com aviso) e mesmo sendo eletivas; o restante é recalculado. Fixações que ficam inelegíveis/cumpridas são ignoradas com aviso e podem ser removidas no painel do Plano ou no modal; a aba Cadeiras ganha chip de fixada e filtro “Fixadas”.
- **Agenda Semanal**: grade de segunda a sexta das 07:30 às 22:30 em passos de 30 minutos, com blocos de **disciplina** (código opcional do currículo, professor/responsável, local e observação) e de **bolsa** (monitoria, iniciação científica etc.). Clique em um horário livre ou use os botões “Disciplina” / “Bolsa” (com ícone de adição). Ao adicionar, marque **vários dias** e monte **vários horários** (cada horário é aplicado aos dias marcados); a **prévia** mostra as combinações dia × horário, permite excluir/incluir blocos individuais e só então inserir todos de uma vez (respeitando o limite de 200 blocos). Clique em um bloco já criado para editar ou remover (a edição continua sendo de um bloco por vez). Blocos sobrepostos aparecem lado a lado com aviso de conflito (salvar continua permitido); para disciplinas com código, o editor mostra o guia de professores e permite preencher o responsável com um clique. A mesma disciplina pode ter vários encontros na semana (mesmo horário em dias diferentes ou horários diferentes): o resumo conta cada disciplina/bolsa **distinta** uma vez (pelo código ou, sem código, pelo nome), enquanto `h/semana` soma todos os blocos. No celular a agenda vira uma visão de calendário (alternância Dia/Semana, faixa de dias, linha do tempo com horário atual, botão “Hoje”, blocos sobrepostos lado a lado e lista de cards), mantendo as mesmas regras. A agenda pode ser exportada em arquivo `.ics` (com notificação de sucesso). A agenda fica no perfil, sincroniza automaticamente e entra nos backups/restauração.
- **Cadeiras**: disciplinas obrigatórias organizadas por **etapa** (`sem` do currículo) em blocos translúcidos (`Etapa 1`, `Etapa 2`, ...; obrigatórias sem etapa em “Outras obrigatórias”); as **eletivas ficam no bloco final**. Cada card e o modal exibem flags “Concluída” (aprovada ou crédito liberado) e “Liberada para cursar” (pré-requisitos e gates de crédito suficientes), além do status (pendente, cursando, bloqueada com ícone de cadeado etc.). Tem busca, filtros (todas/fixadas/aprovadas/crédito liberado/liberadas p/ cursar/bloqueadas/cursando/reprovações pendentes/pendentes/eletivas), modal com pré-requisitos, gates de crédito, disciplinas desbloqueadas, top professores do guia, preferência para o próximo semestre e **editor do histórico** (adicionar/editar/remover registros: semestre, conceito, status).
- **Guia de Professores**: estrelas derivadas da média das notas dos professores; dificuldade não é exibida; busca por disciplina/código/professor e ordenação (recomendadas, melhor avaliação, código ou nome); para cursos sem guia (BIOMED) mostra mensagem amigável.
- **Sincronização**: automática a cada 5 minutos (envia se houver alterações locais, senão atualiza a partir do servidor), manual por “Backup agora” e aviso ao fechar a aba com alterações não salvas. O cabeçalho tem indicador discreto de sincronização e o menu “Mais opções” reúne tema, configurações, backups, backup manual e sair.
- **Conflitos**: se o servidor mudou desde a última base, um diálogo bloqueante permite **“Usar dados do servidor”** ou **“Sobrescrever com meus dados”**.
- **Backups**: snapshots automáticos (ao alterar), manuais (sempre criam um snapshot) e pré-restauração; últimos 20 por perfil; restauração pela interface com confirmação e criação de um snapshot `pre-restore` do estado atual.
- **Status `liberada`**: crédito liberado no histórico; conta como aprovado e desbloqueia pré-requisitos, exibido com o chip “Crédito liberado” e a flag “Concluída”. Não confundir com “Liberada para cursar”, que é a elegibilidade por pré-requisitos/gates de crédito.
- **Tema visual e componentes**: interface construída com componentes Mantine (`@mantine/core`, `@mantine/hooks`, `@mantine/notifications`, `@mantine/spotlight`) — botões, campos, selects, chips/badges, alertas, cards, modais, abas, agenda e estados — sobre a paleta azul (#006bb0, #007bff e #0848ca) em temas claro e escuro; ícones SVG da biblioteca Lucide (`lucide-react`) em toda a interface, com ícones decorativos marcados com `aria-hidden`. O CSS próprio permanece como camada de identidade visual e layout responsivo, com navegação inferior no celular (Visão Geral, Plano, Agenda, Cadeiras, Guia).
- **Busca global e acessibilidade**: atalho `Ctrl+K` (ou ícone de busca) abre o Spotlight com telas e disciplinas; diálogos usam Mantine `Modal` com foco/rolagem e nomes acessíveis (`aria-label`); botões e campos têm rótulos/títulos em português.
- **Perfil/Configurações**: editar nome do aluno, semestre atual e créditos por semestre (padrão do plano). Os dados do curso (nome, universidade e totais de créditos obrigatórios/eletivos/complementares) são definidos pelo servidor e exibidos apenas como consulta.

## Limitações conhecidas e trabalho futuro

### Oferta de disciplinas por semestre do ano

O modelo de dados atual **não registra em quais semestres do ano cada disciplina é ofertada**. Na maior parte dos casos a disciplina é ofertada nos dois semestres (1º e 2º), mas existem exceções: algumas são ofertadas somente no 1º semestre do ano e outras somente no 2º (podendo variar também por ano/ênfase). Hoje todas as análises tratam uma disciplina pendente como potencialmente cursável em qualquer semestre, desde que pré-requisitos e gates de crédito estejam cumpridos.

Isso afeta principalmente:

- **Plano de Estudos** (`frontend/src/domain/plan.ts`): a simulação organiza as disciplinas por créditos, pré-requisitos e gates, mas não verifica se a disciplina é ofertada naquele semestre; pode colocá-la em um semestre em que ela não é oferecida.
- **Estimativa de formatura** (`estimateGraduation` em `frontend/src/domain/curriculum.ts`): usa apenas a média de créditos por semestre e ignora as janelas de oferta, podendo subestimar o tempo até a formatura.
- **Cadeia mais longa ainda pendente** (`computeLongestPendingChain` em `frontend/src/domain/curriculum.ts` e alerta em `frontend/src/domain/analysis.ts`): cada nível é contado como um semestre consecutivo; se uma disciplina intermediária só for ofertada em um dos semestres do ano, a cadeia pode levar mais semestres do que o número de níveis. O texto “pelo menos N semestres” pressupõe oferta nos dois semestres. O alerta só aparece para cadeias com 4 ou mais disciplinas — um limiar empírico para evitar ruído, que também pode ser revisto quando a oferta for considerada.
- **Liberadas para cursar e cadeiras críticas**: a elegibilidade considera pré-requisitos e créditos, sem distinguir se a disciplina será ofertada no próximo semestre.

Trabalho futuro sugerido:

1. Adicionar aos dados da disciplina um campo de oferta (ex.: `oferta: 'ambos' | 'primeiro' | 'segundo'` ou uma lista de semestres do ano), preenchido no cadastro/importação dos dados do curso e exposto no contrato da API (`frontend/src/api/types.ts`).
2. Fazer `buildPlan` pular semestres em que a disciplina não é ofertada, levando em conta o semestre atual do perfil.
3. Ajustar `computeLongestPendingChain` e o alerta para calcular os semestres reais (incluindo esperas por oferta) ou deixar explícito que é uma estimativa mínima supondo oferta nos dois semestres.
4. Atualizar `estimateGraduation` e a elegibilidade para considerar a oferta, exibindo a informação no card/modal da disciplina (ex.: chip “Oferta: 1º semestre”).
5. Cobrir com testes de domínio os cenários de disciplinas ofertadas só no 1º semestre, só no 2º e nos dois semestres.

## Testes e build

```bash
npm run lint      # oxlint no frontend (TypeScript estrito, zero avisos)
npm test          # Vitest (domínio/utilitários do frontend)
npm run build     # typecheck + build de produção do frontend em frontend/dist
npm run check     # lint + testes + build (mesma sequência do CI)
```

O repositório tem CI no GitHub Actions (`.github/workflows/ci.yml`) rodando `lint`, `test` e `build` a cada alteração em `apps/analise-curso`.

O build de produção usa `VITE_API_URL`:

```bash
# frontend/.env.production.local (ignorado pelo git)
VITE_API_URL=https://sua-api.exemplo/exec
npm run build
```

O `frontend/dist` gerado usa caminhos relativos (`base: './'`) e pode ser publicado em qualquer hospedagem estática (ex.: GitHub Pages em `https://ricardoubi.github.io/apps/analise-curso/`). Nenhuma senha, dado pessoal ou segredo vai para o bundle público. O build separa bibliotecas em chunks próprios (`react`, `mantine`, `icons`) e carrega as telas Plano, Agenda, Cadeiras e Guia sob demanda.

## Documentação

- [`docs/api.md`](docs/api.md) — contrato HTTP/JSON, ações, erros e semântica de sincronização/conflito/backups.

## Segurança

- Não coloque senhas ou dados pessoais em `frontend/` (tudo ali é público no build). A API é a única responsável por armazenar credenciais e dados dos perfis.
- O frontend não usa `dangerouslySetInnerHTML`; alertas e mensagens são renderizados como JSX estruturado.
