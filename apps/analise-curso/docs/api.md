# API — Contrato HTTP/JSON

O frontend só conhece `VITE_API_URL` apontando para um endpoint `/exec` que siga este contrato.

## Transporte

- Método: `POST` para ações.
- Cabeçalho: `Content-Type: text/plain;charset=utf-8` (evita preflight CORS).
- Corpo: JSON `{ "action": "...", "token": "...", ...payload }` (`token` é opcional em `login`/`setup`/`logout`, obrigatório nas demais).
- Resposta: JSON com envelope:

```json
{ "ok": true, "data": { ... } }
```

```json
{
  "ok": false,
  "error": { "code": "NOME_DO_ERRO", "message": "Mensagem em português." },
  "data": { ... }
}
```

`data` no envelope de erro só existe em `CONFLICT` (contém o resultado atual do `pull`) e em `VALIDATION_ERROR` (contém `{ "field": "..." }`). Erros inesperados viram `INTERNAL_ERROR` sem detalhes internos.

- Health: `GET /exec` → `{ "ok": true, "data": { "service": "...", "version": "0.1.0", ... } }`.

### Exemplo (curl)

```bash
curl -s https://sua-api.exemplo/exec \
  -H "Content-Type: text/plain;charset=utf-8" \
  -d '{"action":"pull","token":"SEU_TOKEN"}'
```

## Ações

### `login`

Corpo: `{ "action": "login", "cartao": "12345678", "password": "...", "clientId": "..." }` (`clientId` opcional, gravado truncado em 80 caracteres).

- O **cartão UFRGS** identifica o perfil: é normalizado para apenas dígitos (aceita espaços, pontos e hífens) e precisa ter de 4 a 20 dígitos. A senha é conferida contra o hash salgado armazenado no servidor.
- Sucesso: `{ "token": "...", "expiresAt": 1790000000000 }` (ms desde epoch).
- Erros de validação: cartão ausente/inválido ou senha ausente/vazia → `VALIDATION_ERROR` com `data.field` (`cartao` ou `password`).
- `PASSWORD_NOT_SET` (“Primeiro acesso: crie uma senha para este cartão.”): o cartão está cadastrado, mas ainda não tem senha; o frontend abre a etapa de criação de senha (`setup`). Não conta como falha.
- `INVALID_CREDENTIALS` (“Cartão ou senha inválidos.”): cartão desconhecido, perfil inexistente para o cartão ou senha errada (a mesma mensagem evita revelar se o cartão existe). Conta como falha.
- 5 falhas consecutivas → bloqueio de 15 min. Enquanto bloqueado, qualquer tentativa (mesmo com senha correta) retorna `RATE_LIMITED` com minutos restantes na mensagem. Um login bem-sucedido zera o contador.
- Sessões expiradas são invalidadas durante o login.

### `setup`

Corpo: `{ "action": "setup", "cartao": "12345678", "password": "...", "clientId": "..." }` (`clientId` opcional).

- Primeiro acesso: define a senha escolhida pela pessoa para um cartão cadastrado que ainda não tem senha. A senha deve ter de 6 a 100 caracteres.
- Sucesso: grava apenas o hash salgado (`sha256$2000$<sal>$<hash>`, nunca a senha em claro), zera o contador de falhas e já devolve uma sessão no mesmo formato do `login` (`{ token, expiresAt }`).
- Erros: `VALIDATION_ERROR` (cartão/senha inválidos, com `data.field`); `CARD_NOT_FOUND` (“Cartão UFRGS não cadastrado. Solicite o cadastro ao responsável.”) — conta como falha; `PASSWORD_ALREADY_SET` (“Este cartão já tem senha. Entre com sua senha.”) — não altera nada nem conta falha.
- Compartilha o limite de tentativas com o `login`: bloqueado → `RATE_LIMITED`; sucesso zera o contador.

O hash usa SHA-256 iterado 2000 vezes com sal aleatório de 16 bytes em hexadecimal: `hash = sha256(sal + ":" + senha)` na primeira iteração e `hash = sha256(sal + ":" + hashAnterior)` nas seguintes.

### `logout`

Corpo: `{ "action": "logout", "token": "..." }`. Remove a sessão do token. Sem token (ou token inexistente) responde `{ "loggedOut": true }` sem erro.

### `pull`

Corpo: `{ "action": "pull", "token": "..." }`.

Retorna o estado completo com escopo do perfil autenticado:

```ts
interface PullResult {
  state: AppState;          // ver docs/dados.md
  revision: number;         // revisão atual do perfil (0 se nunca alterado)
  hash: string;             // sha256 hex do JSON canônico do estado completo
  mutableHash: string;      // sha256 hex do JSON canônico da parte mutável
  updatedAt: number | null; // última alteração de estado (ms)
  lastBackupAt: number | null; // criação do último snapshot (ms)
}
```

- Atualiza `ultimoUsoEm` da sessão no máximo uma vez a cada 5 minutos.
- Token inválido/ausente: `AUTH_REQUIRED`; token expirado: `TOKEN_EXPIRED`.

### `sync`

Corpo:

```json
{
  "action": "sync",
  "token": "...",
  "state": {
    "perfil": {
      "nome": "Nome do aluno",
      "semestreAtual": { "ano": 2026, "per": 2 },
      "creditosPorSemestre": 20
    },
    "historico": [
      { "cod": "INF01202", "nome": "...", "cred": 6, "sem": "2025/2", "conceito": "C", "status": "aprovada" }
    ],
    "preferenciasProximoSemestre": [
      { "cod": "MAT01354", "professor": "Ricardo Misturini" },
      { "cod": "INF01145" }
    ],
    "agendaSemanal": [
      {
        "id": "bl-1",
        "tipo": "disciplina",
        "dia": 1,
        "inicio": "07:30",
        "fim": "09:30",
        "nome": "Cálculo e Geometria Analítica - Turma B",
        "cod": "MAT01167",
        "responsavel": "Profa. Fulana",
        "local": "Auditório",
        "observacao": "Levar calculadora"
      },
      {
        "id": "bl-2",
        "tipo": "bolsa",
        "dia": 5,
        "inicio": "14:00",
        "fim": "16:00",
        "nome": "Monitoria de Algoritmos"
      }
    ]
  },
  "baseHash": "sha256...",
  "baseRevision": 3,
  "force": false,
  "snapshot": "auto"
}
```

- `state` é a **parte mutável completa** (substitui a anterior), não um patch.
- `baseHash` é o `mutableHash` da última base conhecida do cliente. Se informado e diferente do `mutableHash` atual do servidor → conflito. Sem `baseHash`, o servidor pode usar `baseRevision` (se numérico e diferente da revisão atual) para detectar conflito.
- `force: true` ignora a checagem de conflito (usado em “Sobrescrever com meus dados”).
- `snapshot`: `'manual'` sempre cria um snapshot manual (mesmo sem mudanças); `'auto'`/ausente cria snapshot automático somente quando há mudança.
- A validação do `state` acontece **antes** da checagem de conflito; entrada inválida nunca grava nada.

Validação:

| Campo | Regra |
| --- | --- |
| `perfil.nome` | texto obrigatório, ≤ 120 caracteres |
| `perfil.semestreAtual.ano` | inteiro 2000..2100 |
| `perfil.semestreAtual.per` | inteiro 1..2 |
| `perfil.creditosPorSemestre` | inteiro 1..60 |
| `historico` | lista, ≤ 1000 registros |
| `historico[].cod` | texto 2..30, maiúsculado, `/^[A-Z0-9][A-Z0-9_-]{1,29}$/` |
| `historico[].nome` | texto obrigatório, ≤ 200 |
| `historico[].cred` | inteiro 0..40 |
| `historico[].sem` | `/^\d{4}\/[12]$/` |
| `historico[].conceito` | `A`, `B`, `C`, `D`, `FF` ou `-` (case-insensitive, gravado em maiúsculas; ausente vira `-`) |
| `historico[].status` | `aprovada`, `matriculada`, `reprovada` ou `liberada` (case-insensitive, gravado em minúsculas) |
| `preferenciasProximoSemestre` | lista opcional, ≤ 20 registros; campo ausente/`null` vira `[]` (inclusive snapshots antigos) |
| `preferenciasProximoSemestre[].cod` | texto obrigatório 2..30, maiúsculado, `/^[A-Z0-9][A-Z0-9_-]{1,29}$/`; não pode repetir na lista |
| `preferenciasProximoSemestre[].professor` | texto livre opcional, ≤ 80 caracteres (trim; vazio/ausente é omitido do objeto) |
| `agendaSemanal` | lista opcional, ≤ 200 blocos; campo ausente/`null` vira `[]` (inclusive snapshots/clientes antigos) |
| `agendaSemanal[].id` | texto obrigatório, ≤ 40, único na lista, `/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/` |
| `agendaSemanal[].tipo` | `disciplina` ou `bolsa` (case-insensitive, gravado em minúsculas) |
| `agendaSemanal[].dia` | inteiro 1..5 (1 = segunda … 5 = sexta) |
| `agendaSemanal[].inicio`, `agendaSemanal[].fim` | `HH:MM` entre `07:30` e `22:30`, em passos de 30 minutos, com `inicio < fim` |
| `agendaSemanal[].nome` | texto obrigatório, 2..120 caracteres (trim) |
| `agendaSemanal[].cod` | opcional (trim, maiúsculas, `/^[A-Z0-9][A-Z0-9_-]{1,29}$/`); permitido somente em `disciplina`; vazio/ausente é omitido do objeto; em `bolsa` é proibido |
| `agendaSemanal[].responsavel` | texto livre opcional, ≤ 80 caracteres (trim; vazio é omitido) |
| `agendaSemanal[].local` | texto livre opcional, ≤ 80 caracteres (trim; vazio é omitido) |
| `agendaSemanal[].observacao` | texto livre opcional, ≤ 300 caracteres (trim; vazio é omitido) |

`cursoTotais` (campo legado de clientes/snapshots antigos) é ignorado: os totais de créditos do curso vêm sempre dos dados do curso no servidor e não são alterados pelo `sync`.

`preferenciasProximoSemestre` são disciplinas **fixadas para o próximo semestre** (relativas a `perfil.semestreAtual`) e um professor desejado opcional (apenas lembrete; o app não tem dados de oferta/professor do próximo semestre e não valida isso). O servidor não exige que o código exista no currículo nem que esteja elegível — o plano/frontend avaliam e ignoram fixações inválidas ou já cumpridas sem quebrar.

`agendaSemanal` é uma organização pessoal manual (não usa `oferta_turmas`/`oferta_slots`/`aluno_grade`). O servidor não valida sobreposição de horários: blocos sobrepostos são permitidos e o frontend os exibe lado a lado com aviso de conflito. O `cod` é apenas uma referência opcional à disciplina do currículo; o `nome` é sempre obrigatório. O servidor não verifica se o `cod` existe no curso do perfil. Em `sync`/`restore`, a lista completa substitui apenas os dados do perfil autenticado; campos opcionais vazios são omitidos.

Comportamento sem conflito:

1. Compara `hash(state)` com o `mutableHash` atual (`changed`).
2. Se mudou: grava o perfil e o estado mutável do perfil autenticado; incrementa `revision`, define `updatedAt = agora`; `nextState` é o estado relido do servidor.
3. Se mudou **ou** `snapshot === 'manual'`: cria snapshot (`auto` ou `manual`) com a revisão resultante, até 20 por perfil; atualiza `lastBackupAt`/`lastBackupId`.
4. Resposta: `SyncResult` = `PullResult` + `backup: { id, criadoEm, origem } | null`.

Observações:

- `sync` manual sem alterações não incrementa `revision` nem `updatedAt`; apenas cria o snapshot e atualiza `lastBackupAt`/`lastBackupId`.
- O estado de preferências e agenda é isolado por perfil: filtrar por perfil preserva os dados dos demais.

Conflito (stale e sem `force`):

```json
{
  "ok": false,
  "error": { "code": "CONFLICT", "message": "Os dados foram alterados em outro dispositivo. Escolha como resolver." },
  "data": { "state": { ... }, "revision": 4, "hash": "...", "mutableHash": "...", "updatedAt": 1790000000000, "lastBackupAt": 1790000000000 }
}
```

O `data` é exatamente um `PullResult` com o estado atual do servidor. O frontend então oferece “Usar dados do servidor” (aplica `data`) ou “Sobrescrever com meus dados” (`sync` com `force: true` e `baseHash`/`baseRevision` atuais).

### `backups`

Corpo: `{ "action": "backups", "token": "..." }`.

Resposta: `{ "backups": BackupMeta[] }` ordenado do mais recente para o mais antigo:

```ts
interface BackupMeta {
  id: string;                 // "bk_AAAAMMDDHHMMSS_xxxxxxxx"
  criadoEm: number;           // ms
  origem: 'auto' | 'manual' | 'pre-restore';
  revision: number;           // revisão associada ao snapshot
  estadoHash: string;         // sha256 do JSON canônico do MutableState do snapshot
  totalPartes: number;        // partes do snapshot no servidor (até 30.000 caracteres cada)
}
```

Não atualiza `ultimoUsoEm`. Lista no máximo 20 snapshots por perfil.

### `restore`

Corpo: `{ "action": "restore", "token": "...", "id": "bk_..." }`.

1. Busca as partes do snapshot no perfil autenticado (snapshot de outro perfil → `NOT_FOUND`), ordena por `parte`, concatena e faz `JSON.parse` + validação. Backups de outro perfil não são acessíveis.
2. Cria um snapshot **`pre-restore`** do estado mutável atual (mesma revisão atual), com retenção de 20.
3. Aplica o estado do snapshot (perfil, histórico, preferências do próximo semestre e agenda semanal), incrementa `revision`, define `updatedAt = agora`, `lastBackupAt = agora`, `lastBackupId = id do snapshot pre-restore`. Snapshots antigos sem `preferenciasProximoSemestre` ou sem `agendaSemanal` restauram com as listas vazias; `cursoTotais` legado é ignorado.
4. Resposta: `PullResult` do estado restaurado.

Erros: `VALIDATION_ERROR` (id ausente), `NOT_FOUND` (snapshot inexistente ou de outro perfil), `SNAPSHOT_CORRUPT` (conteúdo inválido).

## Códigos de erro

| Código | Quando |
| --- | --- |
| `VALIDATION_ERROR` | corpo/ação/estado inválido (com `data.field` para erros de campo) |
| `UNKNOWN_ACTION` | `action` ausente ou desconhecida |
| `AUTH_REQUIRED` | sem token, token inexistente/inválido, sessão removida ou perfil não encontrado |
| `TOKEN_EXPIRED` | token existente com `expiraEm <= agora` |
| `INVALID_CREDENTIALS` | cartão não cadastrado (ou sem perfil) ou senha incorreta no `login` |
| `PASSWORD_NOT_SET` | `login` com cartão cadastrado que ainda não tem senha (primeiro acesso) |
| `CARD_NOT_FOUND` | `setup` com cartão não cadastrado |
| `PASSWORD_ALREADY_SET` | `setup` com cartão que já tem senha |
| `RATE_LIMITED` | bloqueio após 5 falhas consecutivas de `login`/`setup` (15 min) |
| `CONFLICT` | `sync` com base desatualizada e sem `force` (acompanha `data`) |
| `NOT_FOUND` | snapshot inexistente no `restore` |
| `SNAPSHOT_CORRUPT` | JSON inválido no snapshot |
| `DATA_ERROR` | inconsistência nos dados do servidor (ex.: curso do perfil não encontrado) |
| `CONFIG_ERROR` | configuração ausente no servidor |
| `SERVICE_BUSY` | servidor ocupado além de 30s |
| `INTERNAL_ERROR` | erro inesperado (detalhes apenas no log do servidor) |
| `NETWORK_ERROR` / `INVALID_RESPONSE` | erros gerados no cliente (`frontend/src/api/client.ts`) quando a rede/HTTP falha ou a resposta não segue o envelope |


## Fluxo de sincronização do frontend

`frontend/src/hooks/useCurriculumSync.ts`:

- Token e validade em `sessionStorage`; `clientId` em `localStorage`.
- A cada 5 minutos: se há alterações locais (dirty), chama `sync` com `baseHash` atual; caso contrário chama `pull` silencioso (se não estiver editando nem em conflito).
- “Backup agora”: `sync` com `snapshot: 'manual'`. Se houver conflito em um backup manual pendente, a resolução por sobrescrita mantém `snapshot: 'manual'`.
- `CONFLICT`: guarda `data` + estado local e abre o diálogo bloqueante; “Usar dados do servidor” aplica `data`; “Sobrescrever com meus dados” reenvia o estado local com `force: true`.
- `AUTH_REQUIRED`/`TOKEN_EXPIRED`: limpa o token, preserva o estado local (edições pendentes) e abre o login em overlay. Após novo login, faz `pull`: se o perfil for o mesmo e o servidor não mudou desde a base, reenvia as edições pendentes; se mudou, abre conflito; se o perfil mudou, descarta as edições pendentes do perfil anterior e aplica o estado novo.
- `beforeunload` é registrado enquanto houver alterações não salvas.
- Restaurar backup (`restore`) aplica o `PullResult` retornado e limpa qualquer conflito pendente.
