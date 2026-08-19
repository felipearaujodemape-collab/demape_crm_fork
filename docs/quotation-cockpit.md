# Deal Quotation Cockpit

> **Status:** implemented and visually accepted on 2026-08-18.
> **Primary surface:** CRM Deal > Quotations, on desktop and mobile.
> **Commercial and data authority:** the `demape_crm` custom app and, for official calculations, Protheus.

## Purpose

The cockpit lets a seller compare the quotation alternatives of one Deal and move the active commercial reference toward customer acceptance without mixing commercial status with calculation, approval, document, or acceptance state.

It is rendered inside the existing **Quotations** tab. It is not a Deal side-panel field and the separate Desk Page prototype is not the primary CRM navigation surface.

## Architecture boundary

The CRM frontend contains only the reusable presentation and mounting points needed by the existing Deal pages:

- `frontend/src/components/DealQuotationCockpit.vue` renders the list and actions.
- `frontend/src/components/QuotationDetailDialog.vue` renders the permission-aware, read-only detail screen.
- `frontend/src/components/QuotationFact.vue` renders compact status facts.
- `frontend/src/pages/Deal.vue` mounts the cockpit on desktop.
- `frontend/src/pages/MobileDeal.vue` mounts the same cockpit on mobile.
- `frontend/src/utils/quotation.js` contains pure formatting and primary-action helpers.

Business rules, permissions, persistence, PDF generation, approval, calculation, and the active-reference invariant remain in `demape_crm`. The cockpit calls whitelisted custom-app methods and does not reproduce Protheus fiscal or margin logic in Vue.

This is a deliberately narrow core extension because the Form Script contract cannot replace a CRM tab body with a custom Vue component. It does not authorize broader expansion of the legacy CRM-core quotation implementation.

## Card contract

`demape_crm.quotation_cockpit.list_for_deal` returns a permission-aware, bounded page. The frontend requests 10 records per page; the backend caps page length at 25.

Each card keeps the following dimensions separate:

| Dimension | Meaning |
|---|---|
| Phase | Friendly commercial stage: preparation, approval, PDF/customer, customer accepted, or closed. |
| Commercial status | Current status of `Solicitacao de Cotacao`. |
| Commercial margin | Available only to authorized financial roles and only for an official snapshot. |
| Calculation | Snapshot state, separate from approval and document state. |
| Approval | Not started, pending level, completed, or not applicable. |
| Document | PDF/document state. |
| Acceptance | Customer acceptance state. |
| Active reference | At most one quotation per Deal; an accepted reference cannot be replaced. |

The API first checks read permission on the Deal and on every returned quotation. Action availability is also derived from the quotation write permission, lifecycle, approval level, snapshot, existing PDF, and whether the Deal already has an accepted quotation.

## Actions and lifecycle

The card exposes one contextual primary action using this priority:

1. **Approve**, when the current user can approve the next required level.
2. **Download PDF**, when a PDF already exists.
3. **Generate PDF**, when the official/complex quotation is approved or auto-approved, has a current snapshot, and has no PDF yet.

Additional actions follow these rules:

| Action | Implemented behavior |
|---|---|
| Copy message | Copies a short WhatsApp handoff message. The seller attaches and sends the PDF manually. |
| Open | Opens the complete read-only quotation detail inside the Deal, without entering the editing wizard. |
| Customer approved | Available in the detail screen when the current approved revision has a PDF and no previous acceptance. It records the identified customer acceptance through the existing server-side acceptance service. |
| Clone / New revision | Creates a separate quotation. Approval, PDF, and acceptance are not inherited. |
| Recalculate | Available only before approved or terminal states; prior snapshot history remains auditable. |
| Set as reference | Atomically clears the previous reference and records the change on the Deal. It cannot replace an accepted quotation. |
| Transform into project | Visible but disabled while the project modality is undefined. |
| Cancel | Visible but disabled until cancellation semantics for the parent quotation are decided. |

Approval opens a responsive evidence dialog with mandatory written justification and an optional attachment.

The simplified path is shown distinctly, but the current Gate 2 implementation does not yet define simplified eligibility/calculation. Therefore, the cockpit does not silently generate a simplified PDF from the synthetic official snapshot.

## Detail contract

`demape_crm.quotation_cockpit.get_detail` checks read permission on the quotation and returns only user-facing data: commercial context, delivery address, items, freight options, lifecycle states, PDF and customer acceptance. It deliberately excludes raw integration JSON, hashes, transport metadata, and internal identifiers.

Financial summary and approval-history rows are returned only to roles already authorized by the Gate 2 financial boundary. Commercial profiles still receive calculation and approval status labels, but never costs or margins.

The detail screen is read-only. Creating or changing a quotation remains in the four-step wizard, while an approved or accepted revision remains immutable. The **Cliente Aprovado** action reuses `demape_crm.quotation_documents.accept`; it does not duplicate acceptance rules in Vue.

Card actions use a single right-side rail on desktop. Every compact card label is at most ten characters and every button uses the same width; longer meanings remain available as tooltips. On narrow screens, the rail moves below the content while preserving the same order and full-width controls.

## Watch-outs

Implemented watch-outs are derived from persisted state:

- approval pending;
- approved quotation with PDF pending;
- quotation is not the active reference;
- partial, failed, or obsolete snapshot;
- freight calculation error;
- margin below policy, visible only to authorized financial roles and only for the official/complex path.

Price trending against a previous version is not implemented. It still requires an explicit comparison basis and tolerance.

## Navigation and compatibility

- Desktop and mobile use the same cockpit component and backend contract.
- The erroneous `painel_cotacoes` side-panel entry is removed idempotently from CRM Deal layouts by a `demape_crm` patch.
- The separate Desk Page prototype may remain installed for technical compatibility, but it is not linked from the Deal side panel and is not the seller's primary workflow.
- The existing Gate 2 vertical is preserved. Protheus remains authoritative for official price, tax, freight, and margin snapshots.

## Validation evidence

The completed batch was validated with:

- successful bench migration, including idempotent removal of the side-panel entry;
- 135 passing CRM frontend unit tests;
- 56 passing `demape_crm` backend tests, including 5 focused cockpit tests;
- clean ESLint and `git diff --check` on the changed scope;
- successful production frontend build with a 4 GB Node heap;
- manual authenticated visual acceptance on the Deal Quotations tab.

The default 2 GB production build exhausted memory; rerunning the same Vite build with `NODE_OPTIONS=--max-old-space-size=4096` completed successfully. This was an environment capacity constraint, not a functional failure.
