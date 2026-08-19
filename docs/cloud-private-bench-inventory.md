# Inventario de migracao para Private Bench

## Decisao de produto

A superficie canonica de cotacoes e a aba **Cotacoes** dentro do Deal, em
desktop e mobile. O painel separado `quotation-cockpit` e legado e sera
desativado. Esta decisao preserva o fluxo aprovado: cards por cotacao,
referencia ativa, acoes de aprovacao/PDF/aceite e o assistente de nova
cotacao no contexto do Deal.

## Repositorios que o Private Bench deve receber

1. Um fork privado de `crm`, baseado em `frappe/crm` v1.81.1, contendo apenas
   as extensoes de interface DEMAPE listadas abaixo.
2. O app privado `demape_crm`, com as regras de dominio, DocTypes, patches,
   scripts de formulario e integracoes.

`frappe` e `crm` precisam estar instalados antes de `demape_crm`, pois o app
usa DocTypes e a API de atividades do CRM.

## Escopo funcional do fork CRM DEMAPE

| Arquivo | Papel |
| --- | --- |
| `frontend/src/pages/Deal.vue` | Monta a aba Cotacoes no Deal desktop. |
| `frontend/src/pages/MobileDeal.vue` | Monta a aba Cotacoes no Deal mobile. |
| `frontend/src/components/DealQuotationCockpit.vue` | Cards, acoes, paginacao e integracao RPC do cockpit embutido. |
| `frontend/src/components/QuotationDetailDialog.vue` | Detalhe somente leitura, PDF e aceite. |
| `frontend/src/components/QuotationFact.vue` | Fato visual reutilizado pelos cards e detalhe. |
| `frontend/src/utils/quotation.js` | Funcoes puras de exibicao e acoes. |
| `frontend/tests/unit/quotation.test.js` | Testes das funcoes puras. |

As alteracoes em `Organization*.vue` e `OrganizationModal.vue` nao pertencem
ao cockpit: elas devem ser inventariadas e migradas separadamente. A ocultacao
de `cpf_cnpj` ja possui patch equivalente no `demape_crm`; nao deve depender
de alteracao direta no CRM.

## Contrato entre a aba e o app customizado

A aba embutida chama somente APIs `demape_crm`, inclusive
`quotation_cockpit.list_for_deal`, `get_detail`, `set_active_reference`,
`quotation_documents.generate_pdf` e `accept`. Logo, a regra de negocio e os
dados ja pertencem ao app customizado; o fork existe somente para a superficie
Vue aprovada.

## Painel legado a desativar

O legado e composto por:

- Page `quotation-cockpit` e seus JS/CSS;
- botao `painel_cotacoes` no CRM Deal;
- metodo `painel_cotacoes()` do CRM Form Script;
- patches que criavam/exibiam esse botao;
- testes que ainda esperam a Page e o botao.

A desativacao deve remover a Page e o botao por patch idempotente, retirar os
arquivos da Page da fonte e ajustar o Form Script/testes. Nenhuma API
`demape_crm.quotation_cockpit` deve ser removida: ela e usada pela aba
embutida.

## Itens que nao entram no Git de producao

- arquivos `*.orig`;
- arquivos vazios `crm` e `frappe` na raiz de `demape_crm`;
- caches `__pycache__`;
- arquivos de apoio local como `ping.txt`, `test-bat*.txt` e `start-server.bat`.

## Portao antes do ensaio Cloud

1. Limpar e versionar os dois repositorios, sem segredos.
2. Declarar a dependencia de `crm` no `demape_crm`.
3. Executar testes do frontend, testes do app e migracao local.
4. Criar o Private Bench v16, adicionar o fork CRM e `demape_crm`, fazer deploy
   e instalar ambos no site temporario.
5. Restaurar o backup completo e validar a aba Cotacoes dentro do Deal.
