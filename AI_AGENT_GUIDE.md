# CRM — Guia Operacional e Especificação para Agentes de IA

> **Finalidade:** fornecer contexto suficiente para um agente de IA entender o
> sistema, localizar a fonte de verdade, escolher a camada correta, executar uma
> alteração com segurança e entregar evidências verificáveis.
>
> **Escopo:** app `crm` deste bench Frappe, incluindo o frontend Vue, APIs Python
> do CRM, layouts de campos, Form Scripts e a fronteira com apps customizados como
> `demape_crm`.
>
> **Data da revisão:** 2026-08-14.

Este documento é um mapa operacional. Ele não substitui o código nem redefine
contratos públicos. Se houver divergência, siga a ordem de precedência abaixo e
registre a correção documental na mesma mudança.

## 1. Ordem de leitura e fontes de verdade

Antes de alterar qualquer arquivo, leia nesta ordem:

1. [`AGENTS.md`](./AGENTS.md): regras obrigatórias do repositório, arquivos-chave,
   testes, estilo de commit e fila compartilhada.
2. [`SPEC.md`](./.pi/SPEC.md): contratos públicos e estáveis de Form Scripts,
   `setFieldProperty()` e `formDialog()`.
3. [`PLAN.md`](./.pi/PLAN.md): trabalho futuro e decisões ainda pendentes. Não trate
   propostas deste arquivo como comportamento implementado.
4. [`ARCHIVE.md`](./.pi/ARCHIVE.md): fases concluídas, decisões tomadas, bugs já
   corrigidos e limitações conhecidas.
5. [`feats/form-scripting/guide.md`](./.pi/feats/form-scripting/guide.md): guia de uso
   de Form Scripts.
6. [`feats/form-scripting/form-dialog.md`](./.pi/feats/form-scripting/form-dialog.md):
   referência completa do `formDialog()`.
7. Código e testes locais: fonte final do comportamento instalado.

Precedência em caso de conflito:

```text
código instalado + testes
  > SPEC.md (contratos estáveis)
  > ARCHIVE.md (histórico e decisões concluídas)
  > PLAN.md (propostas futuras)
  > este guia (mapa operacional)
```

Se um contrato estável mudar, atualize `SPEC.md`. Se uma fase planejada terminar,
mova seu conteúdo de `PLAN.md` para `ARCHIVE.md`. Se o comportamento voltado ao
usuário mudar, atualize também os guias em `.pi/feats/`.

## 2. Limites do sistema e responsabilidade de cada app

Este repositório contém o **Frappe CRM genérico**. Ele deve continuar reutilizável
e não deve receber regras específicas da DEMAPE sem uma razão arquitetural
explícita.

| Necessidade | Camada preferida | Exemplos |
|---|---|---|
| Campo, permissão, workflow, notificação ou metadata configurável | Configuração Frappe; fixture quando precisar ser versionada | Custom Field, Property Setter, Workflow |
| Comportamento de formulário por DocType | `CRM Form Script` | botões, validações e reações a campos |
| Lógica frontend genérica e reutilizável | `frontend/src/` neste app | componente Vue, composable, utilitário puro |
| Regra de negócio, integração ou API permanente da DEMAPE | app versionado `demape_crm` | resumo de Deal, integrações, jobs e hooks |
| Evolução de dados ou schema | patch idempotente no app responsável | criar campo, corrigir registros existentes |
| Experimento descartável | somente ambiente controlado, claramente identificado | protótipo sem dependência de produção |

Regras práticas:

- Não colocar lógica de negócio permanente apenas em registros administrativos.
- Não modificar componentes genéricos (`FieldLayout`, `Field`, `Grid`) para resolver
  um caso específico de um cliente.
- Preferir os DocTypes e recursos nativos do Frappe antes de criar schema novo.
- Toda API Python deve validar permissões no servidor; esconder um botão no
  frontend não é controle de acesso.
- Patches devem ser idempotentes e seguros para múltiplas execuções de `migrate`.
- Implementações determinísticas e auditáveis vêm antes de experimentos com LLM.

## 3. Arquitetura do app

### 3.1 Stack

- Backend: Frappe/Python, DocTypes, métodos whitelisted e patches.
- Frontend: Vue 3, Vue Router, Pinia e `frappe-ui`.
- Build frontend: Vite.
- Testes unitários frontend: Vitest em `happy-dom`.
- Form Scripts: strings JavaScript avaliadas no navegador. Não possuem imports nem
  build próprio.

### 3.2 Diretórios principais

| Caminho | Responsabilidade |
|---|---|
| `crm/` | pacote Python do app Frappe |
| `crm/fcrm/doctype/` | controllers, schemas e APIs de DocTypes do CRM |
| `crm/patches/` | migrações/evoluções versionadas do app |
| `frontend/src/pages/` | páginas desktop e mobile |
| `frontend/src/components/` | componentes compartilhados e específicos de UI |
| `frontend/src/data/` | recursos de documento e motor de scripts |
| `frontend/src/stores/` | stores globais, meta, usuários, views e configurações |
| `frontend/src/utils/` | lógica pura/reutilizável; deve receber testes unitários |
| `frontend/tests/unit/` | testes Vitest de utilitários puros |
| `.pi/` | plano, contratos, histórico e documentação operacional |
| `scripts/codex-task-queue.sh` | trava cooperativa do bench compartilhado |

### 3.3 Fluxo principal de um formulário

```text
Página Vue
  -> solicita layout via crm_fields_layout.py
  -> usa useDocument(doctype, docname)
       -> carrega documento e meta
       -> carrega controllers de arquivo + CRM Form Scripts habilitados
       -> cria proxies e injeta helpers
       -> dispara onLoad e onRender
  -> FieldLayout renderiza tabs/sections/columns/fields
       -> Field renderiza o controle adequado
       -> Grid trata tabelas filhas
  -> alteração de campo atualiza doc e dispara hook homônimo
  -> save dispara onValidate, valida obrigatórios e persiste
       -> sucesso: onSave
       -> falha: onError
```

Os pontos centrais são:

- `frontend/src/data/document.js`: cache por `doctype/docname`, recursos de
  documento, permissões, assignees, save e disparo dos hooks.
- `frontend/src/data/script.js`: busca/evaluação de scripts, criação dos
  controllers, injeção de helpers e métodos auxiliares.
- `frontend/src/stores/meta.js`: cache e leitura de metadata dos DocTypes.
- `frontend/src/components/FieldLayout/`: renderização do layout.
- `crm/fcrm/doctype/crm_fields_layout/crm_fields_layout.py`: montagem e
  persistência dos layouts.

## 4. Modelo de documentos e cache frontend

`useDocument(doctype, docname)` mantém caches em memória para:

- documento (`documentsCache`);
- controllers de script (`controllersCache`);
- responsáveis (`assigneesCache`);
- permissões (`permissionsCache`).

O contexto do documento contém, entre outros:

```js
{
  doc,
  actions: [],
  statuses: [],
  fieldHtmlMap: {},
  fieldPropertyOverrides: {},
}
```

Documentos novos usam a chave vazia `''` dentro do cache do DocType e recebem
`{ __newDocument: true, doctype }`.

Não crie manualmente uma segunda fonte de estado para o mesmo formulário. O
`this.doc` dos Form Scripts é um `Proxy` vivo sobre o documento atual; leitura e
escrita devem ocorrer diretamente nele.

## 5. Motor de Form Scripts

### 5.1 Origem dos controllers

O motor combina duas fontes:

1. controllers versionados em `frontend/src/doctypes/<doctype_slug>/<view>.js`,
   carregados por `import.meta.glob`;
2. registros habilitados do DocType `CRM Form Script`, filtrados por DocType e
   view.

Os scripts de banco são avaliados por `new Function`. Portanto:

- não podem usar `import`;
- dependem somente de JavaScript disponível no navegador e dos helpers injetados;
- precisam definir uma classe cujo nome seja o DocType sem espaços;
- erros de avaliação aparecem no console e não devem ser silenciosamente ignorados
  durante a validação.

Exemplo mínimo:

```js
class CRMDeal {
  onLoad() {}

  status() {
    // this.value, this.oldValue e this.doc estão disponíveis
  }
}
```

Uma classe de DocType filho pode existir no mesmo script, mas o controller do
DocType pai é obrigatório, ainda que vazio.

### 5.2 Hooks estáveis

| Hook | Momento |
|---|---|
| `onLoad` / `on_load` | primeira carga do documento |
| `onRender` / `on_render` / `refresh` | cada renderização/retorno à página |
| `onValidate` / `on_validate` / `validate` | antes de salvar; pode bloquear com erro |
| `onSave` / `on_save` | após persistência bem-sucedida |
| `onError` / `on_error` | após falha ao salvar |
| `onBeforeCreate` / `on_before_create` | antes da criação por modal |
| `onCreateLead` / `on_create_lead` | fluxo específico de criação de Lead |
| `convertToDeal` / `convert_to_deal` | conversão de Lead para Deal |

Hooks podem ser assíncronos. Controllers aplicáveis são executados
sequencialmente, não em paralelo.

Mudanças de campo disparam um método com o próprio `fieldname`. Em tabelas filhas:

- `<parentfield>_add`: linha adicionada em `this.value`;
- `<parentfield>_remove`: nomes removidos em `this.selectedRows`;
- `this.currentRowIdx`: índice corrente quando houver uma única linha-alvo.

### 5.3 Helpers estáveis

Os helpers são injetados no escopo e na instância do controller:

- `call(method, params)`;
- `toast`;
- `createDialog(options)`;
- `formDialog(options)`;
- `router`;
- `socket`;
- `throwError(message)`;
- `crm.makePhoneCall(number)`;
- `crm.openSettings(page)`.

Trate esses nomes e assinaturas como API pública. Mudanças devem ser aditivas;
renomear ou remover requer decisão explícita, compatibilidade e documentação.

### 5.4 Métodos auxiliares do controller

- `this.doc.trigger(methodName, ...args)`: chama método do próprio controller.
- `this.doc.getRow(parentField, idx)`: obtém proxy de uma linha filha.
- `this.getRow(parentField, idx)`: resolução equivalente pelo controller.
- `this.setFieldHtml(fieldname, html)`: define conteúdo de campo HTML.
- `this.setFieldProperty(target, property, value, rowName?)`.
- `this.setFieldProperties(target, properties, rowName?)`.
- `this.removeFieldProperty(target, property, rowName?)`.
- `this.getField(fieldname)`: clone da meta combinado com override simples atual.
- `this.actions`: ações da página; deve ser array.
- `this.statuses`: status expostos pela página; deve ser array.

A propriedade `trigger` não deve ser usada como nome de campo, pois conflita com
o método embutido do proxy.

## 6. Layout, campos e propriedades dinâmicas

### 6.1 Estrutura de layout

O formato atual é:

```text
tabs[]
  -> sections[]
       -> columns[]
            -> fields[]
```

Layouts persistidos usam nomes de campos. A API `get_fields_layout()` resolve
esses nomes para objetos completos de metadata antes de devolver ao cliente.
Quando não existe layout salvo, `get_default_layout()` deriva tabs, sections e
columns dos campos `Tab Break`, `Section Break` e `Column Break` do DocType.

Tipos de layout incluem `Quick Entry`, `Side Panel`, `Data Fields`, `Grid Row`,
`Required Fields`. Permissões por `permlevel` são atualmente calculadas no
servidor e convertidas em `read_only` ou `hidden` no objeto do campo.

`save_fields_layout()` exige permissão de escrita em `CRM Fields Layout`.

### 6.2 Overrides de Form Script

`fieldPropertyOverrides` usa chaves com estas formas:

```js
{
  status: { hidden: true },
  financial_section: { opened: false },
  'products.qty': { read_only: true },
  'products.rate:row_abc123': { read_only: false },
}
```

Prioridade efetiva:

```text
override por linha
  > override de coluna de tabela
  > override do campo
  > expressão depends_on/read_only_depends_on
  > metadata do servidor
```

Propriedades suportadas estão enumeradas em `SPEC.md`. Não invente uma
propriedade nova apenas porque o componente Vue aceita um prop parecido; primeiro
defina o contrato, comportamento, precedência e testes.

### 6.3 Transformações e obrigatoriedade

`frontend/src/utils/fieldTransforms.js` contém lógica pura para:

- `parseLinkFilters()`: aceita JSON string ou objeto;
- `processField()`: clona metadata, aplica overrides e transforma Select/User;
- `applyStateFieldOptions()`: adapta `Address.state` a opções regionais quando
  disponíveis, preservando valores antigos;
- `findMissingMandatory()`: valida `reqd`, `mandatory_depends_on`, hidden e
  overrides sem mutar metadata.

Campos ocultos não entram na validação obrigatória, mesmo quando `reqd` estiver
ativo. Zero e `false` são valores válidos; vazio é `undefined`, `null`, string em
branco ou array vazio.

Limite atual importante: `getMeta().getFields()` ainda transforma objetos do cache
de metadata in-place e filtra campos `hidden`. A correção estrutural está planejada
para a Fase 4. Até lá, consumidores de renderização devem clonar antes de mutar.

## 7. FieldLayout e modo standalone

`FieldLayout.vue` normalmente usa `useDocument()`. Quando recebe a prop `context`,
opera em modo standalone e não carrega documento nem Form Script.

Esse limite existe para diálogos e outros coletores locais:

- o contexto standalone contém seu próprio `fieldPropertyOverrides` e
  `fieldHtmlMap`;
- mudanças atualizam o documento local;
- gatilhos de Form Script são no-op;
- um `doctype` vazio não deve provocar `getMeta('')`;
- não conecte o contexto do diálogo ao contexto da página sem uma decisão
  arquitetural explícita.

O `fieldLayoutContext` fornecido por provide/inject é uma ligação interna. A API
pública de componentes deve preferir props. A Fase 3B prevê unificar o contexto de
`FieldLayout`, `Field` e `Grid`, mas isso ainda não está implementado.

## 8. `formDialog()`

`formDialog(options)` adiciona uma entrada a um array reativo global, renderizado
por `FieldLayoutDialogContainer` dentro de `GlobalModals.vue`. Ele retorna sempre
`Promise<object|null>`.

Modos de layout, em prioridade:

1. `tabs`;
2. `fields`;
3. `doctype` + `fieldnames`;
4. somente `doctype`, usando Quick Entry.

Modos de ação:

- padrão: valida, fecha e resolve com os dados;
- `onSubmit`: executa callback após validar; erro mantém o diálogo aberto;
- `actions`: substitui os botões padrão e recebe `{ data, close, validate }`.

Cancelar, fechar por X, overlay ou Escape resolve com `null` e chama `onCancel`
quando fornecido.

Limite deliberado: campos do diálogo não são scriptáveis. Overrides disparados por
um Form Script pertencem à página, não ao diálogo. Alterar essa fronteira exige um
contexto isolado e atualização formal do contrato.

## 9. Backend, segurança e dados

Uma alteração backend deve responder explicitamente:

1. Qual usuário pode chamar a API?
2. Qual permissão do DocType é exigida (`read`, `write`, `create`, etc.)?
3. Quais campos o usuário pode ler e alterar?
4. A operação é idempotente?
5. Há efeitos colaterais, filas, rede ou integração externa?
6. A transação pode deixar estado parcial?
7. É necessário patch, fixture ou `bench migrate`?

Padrões obrigatórios:

- métodos expostos ao cliente usam `@frappe.whitelist()` e validação de permissão;
- não aceitar `doctype`, nome de método ou campo arbitrário sem allowlist/validação;
- validação de negócio crítica vive no servidor;
- não usar `ignore_permissions=True` como atalho sem justificativa e controle
  equivalente;
- operações HTTP servidoras validam URL, redirects, DNS e destino para evitar
  SSRF;
- jobs devem ser seguros contra repetição e escrita obsoleta;
- não registrar segredos, tokens ou conteúdo sensível em logs.

Customizações DEMAPE já demonstraram o padrão preferido: API Python versionada no
`demape_crm`, patch idempotente para campos/Form Script/layout, checagem de
permissão no servidor e validação do endpoint no site real.

## 10. Como iniciar qualquer modificação

### 10.1 Segurança do bench compartilhado

Execute a partir da raiz deste app:

```bash
scripts/codex-task-queue.sh status
scripts/codex-task-queue.sh acquire "resumo curto da solicitacao"
```

Se a trava estiver ocupada:

- espere;
- não edite, migre, compile, teste com efeitos externos ou reinicie processos;
- não remova a trava de outra conversa;
- `force-release` somente após confirmação de que o responsável anterior encerrou.

Guarde o token retornado e libere ao final:

```bash
scripts/codex-task-queue.sh release <token>
```

### 10.2 Inspeção inicial obrigatória

```bash
git status --short
git diff --stat
```

Todas as mudanças já existentes pertencem ao usuário ou a outra tarefa até prova
em contrário. Não faça reset, checkout destrutivo, limpeza ou commit misturando
escopos.

Depois:

1. identifique a rota/tela/DocType real;
2. siga o fluxo até o componente, resource, API, hook e schema envolvidos;
3. leia testes e convenções adjacentes;
4. escolha a menor camada que resolve o problema;
5. registre decisões que afetem API, lifecycle, schema, permissão ou migração;
6. implemente e valide do estreito para o amplo.

Se o acesso PowerShell ao caminho UNC falhar com `helper_unknown_error`, isso não
prova que o arquivo não existe. Use o WSL nativo:

```bash
wsl.exe -d Ubuntu -- bash -lc "cd /home/frappe/code/frappe-bench/apps/crm && <comando>"
```

## 11. Estratégia de implementação por tipo de mudança

### Form Script

- confirmar o nome exato do DocType e da classe;
- usar somente helpers injetados, sem imports;
- manter regra sensível no servidor;
- testar lifecycle, mudança de campo, salvamento e reentrada na rota;
- conferir console do navegador.

### Utilitário frontend puro

- criar/alterar em `frontend/src/utils/`;
- evitar dependência de componente ou estado global quando possível;
- adicionar teste em `frontend/tests/unit/`;
- executar `yarn test:run`.

### Componente Vue

- preservar API pública existente;
- preferir prop para API e provide/inject apenas para wiring interno;
- testar desktop e mobile quando existirem páginas duplicadas;
- verificar estados vazio, loading, erro, permissão e responsividade;
- não considerar o build como prova de comportamento interativo.

### API Python ou regra de negócio

- implementar no app responsável (`demape_crm` para regras DEMAPE);
- aplicar permissão no servidor;
- criar testes de sucesso, permissão negada e entradas inválidas;
- validar via endpoint real do site quando aplicável;
- usar `bench migrate` somente quando schema, patch ou fixture mudou.

### DocType, Custom Field, fixture ou patch

- verificar o schema instalado antes de decidir;
- tornar a alteração idempotente;
- registrar patch quando necessário;
- migrar o site correto;
- validar metadata, layout, persistência, permissões e rollback operacional.

## 12. Validação e definição de pronto

Use o menor teste relevante primeiro. Para a suíte frontend:

```bash
cd frontend
yarn test:run
```

No snapshot desta documentação existem sete arquivos de teste unitário em
`frontend/tests/unit/`. O número total de testes pode mudar; nunca copie uma
contagem antiga como evidência. Reporte a saída real da execução atual.

Checklist proporcional ao risco:

- [ ] testes unitários afetados;
- [ ] suíte frontend quando houver mudança em `src/utils/` ou contrato relacionado;
- [ ] testes Python do app responsável;
- [ ] compilação/lint/build aplicáveis;
- [ ] `bench --site crm.localhost migrate` apenas quando necessário;
- [ ] rota real desktop e mobile, quando ambas existirem;
- [ ] persistência após recarregar;
- [ ] usuário com permissão e usuário sem permissão;
- [ ] estados vazio, loading e erro;
- [ ] console do navegador sem novos erros;
- [ ] `git diff --check`;
- [ ] `git status --short` e revisão do diff final;
- [ ] documentação atualizada;
- [ ] fila liberada.

Uma mudança não está comissionada apenas porque o código compila ou os testes
unitários passam. Quando a feature é de UI ou persistência, é necessária validação
funcional no ambiente real ou uma declaração explícita do que não foi possível
validar.

## 13. Git e entrega

Estilo de commit:

```text
feat: descricao curta
fix: descricao curta
refactor: descricao curta
test: descricao curta
docs: descricao curta
```

Um commit por mudança coerente. Não inclua alterações preexistentes ou de outra
solicitação. Hooks de pre-commit podem rodar Prettier, ESLint e Oxlint; se eles
alterarem arquivos, revise e adicione novamente antes de repetir o commit.

Não faça commit, push, deploy, reinício de serviço ou ação externa sem autorização
correspondente. A conclusão deve dizer claramente:

- o que mudou;
- arquivos alterados;
- testes executados e resultados reais;
- migração/validação funcional realizada;
- limitações ou riscos restantes;
- mudanças preexistentes preservadas.

## 14. Estado arquitetural e roadmap

Implementado e estável:

- helpers de propriedade de campo (`setFieldProperty` e relacionados);
- overrides de campos, tabs, sections, colunas e linhas de tabela;
- validação obrigatória consciente de overrides;
- `FieldLayout` standalone via `context`;
- `formDialog()` com Promise, callback e ações customizadas;
- helpers puros para expressões, transformações e proxy de documento.

Próximas fases registradas em `PLAN.md`:

1. **Fase 3B:** desacoplar `Grid` e unificar o contexto de FieldLayout;
2. **Fase 4:** tornar `getMeta.getField()` a fonte única de transformação e
   simplificar o payload de layouts;
3. **Fase 6:** campos/seções virtuais e permlevel no cliente;
4. **Fase 5:** evolução aditiva da experiência de scripting.

Decisões ainda abertas não podem ser assumidas por um agente:

- comportamento do `Grid` sem contexto completo;
- se `FieldLayout` deve buscar seu próprio layout;
- nomes e forma final do composable unificado;
- qualquer quebra ou redesign da API de Form Scripts.

Apresente opções e trade-offs ao mantenedor antes de implementar uma decisão
arquitetural aberta.

## 15. Anti-padrões que o agente deve evitar

- concluir pela aparência da UI sem seguir a rota até dados e backend;
- modificar apenas a página desktop e esquecer a variante mobile;
- duplicar regra de negócio em várias páginas Vue;
- adicionar regra DEMAPE ao núcleo genérico do CRM;
- confiar em validação exclusivamente client-side;
- alterar metadata compartilhada in-place;
- usar Form Script como depósito de backend permanente;
- criar campo/schema novo antes de verificar recursos nativos;
- tratar `PLAN.md` como se já estivesse implementado;
- declarar teste, migração ou validação visual que não foi executada;
- misturar arquivos já modificados no commit atual;
- executar `migrate`, build ou reinício enquanto outra tarefa possui a trava;
- liberar à força uma trava ativa.

## 16. Modelo de handoff para o próximo agente

Ao encerrar uma modificação, deixe um resumo com este formato:

```markdown
## Objetivo
<problema resolvido e critério de aceite>

## Camada escolhida
<configuração, Form Script, frontend core, demape_crm, patch etc. e motivo>

## Arquivos alterados
- <arquivo>: <responsabilidade da mudança>

## Contratos e dados
- APIs públicas alteradas: <sim/não; detalhes>
- Schema/migração: <sim/não; patch e idempotência>
- Permissões: <checagens realizadas>

## Validação
- <comando>: <resultado real>
- Rota/persistência/console: <evidência ou limite>

## Estado do repositório
- Mudanças preexistentes preservadas: <lista ou referência>
- Commit: <hash, se autorizado>
- Fila: <token liberado>

## Pendências
<somente o que realmente restou>
```

## 17. Regra final

Um agente novo não deve começar pela edição. Deve primeiro reconstruir o caminho
real do comportamento, confirmar a fonte de verdade e decidir a camada correta.
Se a mudança afetar API pública, arquitetura, lifecycle, schema, permissão ou
migração, a decisão precisa ficar explícita e documentada antes da implementação.
