# Análise de Curso - UFRGS

## *Português*

### Visão Geral do Projeto

O **Análise de Curso** é uma aplicação web para acompanhar o currículo da UFRGS (créditos, pré-requisitos, reprovações, plano de estudos e guia de professores), com **um mesmo frontend** para múltiplos perfis/cursos. Construído com **React**, **Vite**, **TypeScript**, **Mantine** e **lucide-react**.

O login usa o **cartão UFRGS** (que identifica o perfil) e uma **senha escolhida pela pessoa** no primeiro acesso. A sessão fica em `sessionStorage` por 24 horas.

### Funcionalidades Principais

* **Análise curricular:** visão geral com recomendações, plano de estudos simulado por créditos e elegibilidade por pré-requisitos e gates de crédito.
* **Agenda semanal:** grade de horários (disciplinas e bolsas) para desktop e celular, com detecção de conflitos e exportação `.ics`.
* **Cadeiras e guia:** disciplinas organizadas por etapa, editor de histórico, filtros de status e guia de professores com avaliações.
* **Preferências:** fixação de disciplinas para o próximo semestre e professor desejado.
* **Sincronização e backups:** sincronização automática, resolução de conflitos, snapshots e restauração.
* **Interface:** busca global (`Ctrl+K`), layout responsivo e acessibilidade.

### Execução

1. Requisitos: **Node.js 20+** (testado com Node 24) e **npm**.

2. Clone o repositório e abra o terminal na pasta `apps/analise-curso`.

3. Instale as dependências com `npm install`.

4. Crie `frontend/.env.local` (ignorado pelo git) com a URL da API:

   ```env
   VITE_API_URL=https://sua-api.exemplo/exec
   ```

5. Execute `npm run dev` e abra `http://localhost:5173`.

Para testes, lint e build: `npm run check` (ou `npm run lint`, `npm test`, `npm run build` separadamente).

## *English*

### Project Overview

**Análise de Curso** is a web application for tracking the UFRGS curriculum (credits, prerequisites, failed courses, study plan and professor guide), with **the same frontend** serving multiple profiles/degrees. Built with **React**, **Vite**, **TypeScript**, **Mantine** and **lucide-react**.

Login uses the **UFRGS card** (which identifies the profile) and a **password chosen by the user** on first access. The session is stored in `sessionStorage` for 24 hours.

### Key Features

* **Curriculum analysis:** overview with recommendations, credit-based simulated study plan, and eligibility based on prerequisites and credit gates.
* **Weekly schedule:** timetable grid (courses and scholarships) for desktop and mobile, with conflict detection and `.ics` export.
* **Courses and guide:** courses organized by stage, history editor, status filters and professor guide with ratings.
* **Preferences:** pin courses for the next semester and choose a desired professor.
* **Sync and backups:** automatic synchronization, conflict resolution, snapshots and restore.
* **Interface:** global search (`Ctrl+K`), responsive layout and accessibility.

### Running the Project

1. Requirements: **Node.js 20+** (tested with Node 24) and **npm**.

2. Clone the repository and open a terminal in the `apps/analise-curso` folder.

3. Install dependencies with `npm install`.

4. Create `frontend/.env.local` (ignored by git) with the API URL:

   ```env
   VITE_API_URL=https://your-api.example/exec
   ```

5. Run `npm run dev` and open `http://localhost:5173`.

For tests, lint and build: `npm run check` (or `npm run lint`, `npm test`, `npm run build` separately).

---

### Application Images / Imagens do Aplicativo

<div align="center">
  <img src="../../assets/apps/analise-curso-ufrgs-desktop.gif" alt="Análise de Curso - Desktop">
  <br><br>
  <img src="../../assets/apps/analise-curso-ufrgs-mobile.gif" alt="Análise de Curso - Mobile" width="360">
</div>

---

## Project Structure / Estrutura do Projeto

```text
analise-curso/
│   package.json                 # Workspace raiz e scripts (dev, lint, test, build, check)
│   package-lock.json            # Lockfile de dependências
│   README.md                    # Documentação do projeto
│
├── docs/                        # Documentação técnica
│   ├── api.md                   # Contrato HTTP/JSON da API
│   └── visao-geral.md           # Detalhamento funcional, limitações, testes e segurança
│
└── frontend/                    # SPA React 19 + Vite + TypeScript + Mantine
    │   index.html               # Página HTML de entrada
    │   vite.config.ts           # Configuração do Vite (base relativa e chunks)
    │   package.json             # Dependências e scripts do frontend
    │
    └── src/                     # Código-fonte principal do frontend
        │   main.tsx             # Ponto de entrada da aplicação
        │   App.tsx              # Componente raiz, telas e modais
        │   theme.ts             # Tema Mantine
        │   index.css            # Estilos globais
        │
        ├── api/                 # Cliente HTTP e tipos do contrato da API
        ├── components/          # Componentes de interface (telas, modais, agenda)
        ├── domain/              # Regras de domínio (currículo, plano, análise, agenda)
        ├── hooks/               # Hooks React reutilizáveis
        ├── utils/               # Utilitários (sessão, formatação, download, busca)
        └── styles/              # Folhas de estilo por área da interface
```
