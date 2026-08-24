# CRM — Project Context

## What this project is

Frappe CRM frontend. Vue 3 + frappe-ui. The backend is Frappe Python. Scripts in
`frontend/` only; Python in `crm/` (Frappe app). No build step for Form Scripts —
they run as evaluated strings in the browser.

---

## Where to read before working

| Task | Read first |
|---|---|
| What are we building next | [PLAN.md](./.pi/PLAN.md) |
| Stable API contracts (setFieldProperty, formDialog, helpers) | [SPEC.md](./.pi/SPEC.md) |
| Why code is the way it is (decisions, bugs fixed, history) | [ARCHIVE.md](./.pi/ARCHIVE.md) |
| Form scripting user guide | [feats/form-scripting/guide.md](./.pi/feats/form-scripting/guide.md) |
| formDialog() API reference | [feats/form-scripting/form-dialog.md](./.pi/feats/form-scripting/form-dialog.md) |

---

## Key files

### Scripting engine
| File | Role |
|---|---|
| `frontend/src/data/document.js` | `useDocument` — loads doc, wires script, patches `save.submit`, exposes triggers |
| `frontend/src/data/script.js` | `getScript` — fetches Form Script records, evaluates class via `new Function`, injects helpers, `setupHelperMethods` |
| `frontend/src/utils/scriptHelpers.js` | `createDocProxy`, `getClassNames` — extracted pure helpers |

### Field rendering
| File | Role |
|---|---|
| `frontend/src/components/FieldLayout/FieldLayout.vue` | Tab/section/column layout. Accepts `context` prop for standalone mode (no useDocument) |
| `frontend/src/components/FieldLayout/Field.vue` | Renders a single field. Calls `useDocument` unless `fieldLayoutContext` is injected |
| `frontend/src/components/FieldLayout/Section.vue` | Section with CollapsibleSection |
| `frontend/src/components/FieldLayout/Column.vue` | Column wrapper |

### Form dialog system
| File | Role |
|---|---|
| `frontend/src/components/Modals/FieldLayoutDialog.vue` | Dialog shell + standalone FieldLayout + local reactive doc |
| `frontend/src/components/Modals/FieldLayoutDialogContainer.vue` | Renders dialog entries from reactive array |
| `frontend/src/utils/renderFieldLayoutDialog.js` | `formDialog()` — pushes to array, returns Promise |
| `frontend/src/components/Modals/GlobalModals.vue` | Mounts FieldLayoutDialogContainer + other app-wide modals |

### Field transforms & validation
| File | Role |
|---|---|
| `frontend/src/utils/fieldTransforms.js` | `processField()`, `findMissingMandatory()`, `parseLinkFilters()` — pure, tested |
| `frontend/src/utils/expressions.js` | `evaluateDependsOnValue()`, `evaluateExpression()` |

### Meta & stores
| File | Role |
|---|---|
| `frontend/src/stores/meta.js` | `getMeta(doctype)` — fetches DocType meta, exposes `getFields()`, formatters |
| `frontend/src/stores/global.js` | `$dialog`, `$socket`, `makeCall` |

---

## Tests

```bash
cd frontend
yarn test:run      # single run
yarn test          # watch mode
```

- **134 tests** — all must pass before committing
- Location: `frontend/tests/unit/`
- Only pure utility functions are unit-tested (no Vue component tests yet)
- Add tests in `tests/unit/` when adding pure logic to `src/utils/`

---

## Commit style

```
feat: short description
fix: short description
refactor: short description
test: short description
docs: short description
```

Multiple logical commits per PR — one commit per coherent change, not one giant commit.
Pre-commit hooks run prettier + eslint + oxlint automatically. If they modify a file,
`git add` the file again and re-commit.

---

## Docs structure

```
PLAN.md          — future only (phases 3B, 4, 5, 6)
SPEC.md          — stable contracts
ARCHIVE.md       — completed phases + decision rationale
feats/           — user-facing feature docs
archives/        — old docs preserved verbatim
```

When a phase completes: move its spec from PLAN.md to ARCHIVE.md, update SPEC.md if
the API surface changed.

---

## Acesso ao checkout WSL pelo Codex no Windows

O caminho UNC exibido pelo workspace serve para navegacao da interface, mas nao deve
ser usado como diretorio de trabalho de processos Windows. O helper pode falhar
antes de executar o comando, com helper_unknown_error: setup refresh had errors.

Para ler, buscar, editar, validar ou executar testes neste bench, use um diretorio
Windows estavel para iniciar o processo e entre diretamente no checkout com
wsl.exe -d Ubuntu --cd /home/frappe/code/frappe-bench/apps/crm -- seguido do
comando Linux. Para comandos compostos, execute bash -lc depois desse prefixo.

Nao repita a mesma operacao pela ponte UNC depois desse erro. Troque imediatamente
para /home/frappe/code/frappe-bench/apps/crm; para arquivos do app customizado, use
o caminho Linux correspondente em /home/frappe/code/frappe-bench/apps/demape_crm.

---

## Shared change queue

Para evitar que conversas diferentes alterem este mesmo bench ao mesmo tempo,
obtenha a trava antes de editar, migrar, compilar, testar com efeitos externos ou
reiniciar processos:

1. `scripts/codex-task-queue.sh status`
2. `scripts/codex-task-queue.sh acquire "resumo da solicitacao"`
3. Execute uma solicitacao completa: verificar, implementar, testar, migrar, validar, revisar diff e commitar.
4. `scripts/codex-task-queue.sh release <token>`

Use uma conversa por mudanca e aguarde quando a trava estiver ocupada. Nao remova
uma trava de outra conversa; `force-release` so e permitido quando o responsavel
confirmar que a conversa dona nao esta mais executando.

A trava protege o bench compartilhado, nao substitui revisar `git status` e nao
autoriza misturar mudancas de solicitacoes diferentes no mesmo commit.
