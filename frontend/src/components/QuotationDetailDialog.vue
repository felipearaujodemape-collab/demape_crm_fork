<template>
  <Dialog v-model:open="show" size="2xl" bare>
    <template #default>
      <div
        class="flex h-[92vh] max-h-[900px] flex-col overflow-hidden bg-surface-elevation-1"
      >
        <header
          class="flex shrink-0 flex-col gap-4 border-b border-outline-gray-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-5"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-xl-semibold text-ink-gray-9">
                {{ __('Cotação') }} #{{ detail?.name || quotationName }}
              </h2>
              <Badge
                v-if="detail?.active_reference"
                :label="__('Referência ativa')"
                theme="green"
                variant="subtle"
              />
            </div>
            <p v-if="detail" class="mt-1 text-sm text-ink-gray-6">
              {{ detail.path }} · {{ __('Revisão') }} {{ detail.revision }} ·
              {{ detail.phase }}
            </p>
          </div>

          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <Button
              v-if="detail?.pdf"
              :label="__('Baixar PDF')"
              @click="downloadPdf"
            />
            <Button
              v-if="detail?.actions?.accept"
              :label="__('Cliente Aprovado')"
              variant="solid"
              theme="green"
              :loading="accepting"
              @click="approveCustomer"
            />
            <Button
              variant="ghost"
              icon="lucide-x"
              :tooltip="__('Fechar')"
              @click="show = false"
            />
          </div>
        </header>

        <main class="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div
            v-if="loading"
            class="flex min-h-64 items-center justify-center gap-2 text-sm text-ink-gray-5"
          >
            <LoadingIndicator class="size-4" />
            <span>{{ __('Carregando cotação...') }}</span>
          </div>

          <div
            v-else-if="errorMessage"
            class="flex min-h-64 flex-col items-center justify-center gap-3 text-center"
            role="alert"
          >
            <div>
              <p class="text-base-medium text-ink-red-4">
                {{ __('Não foi possível abrir a cotação') }}
              </p>
              <p class="mt-1 text-sm text-ink-gray-6">{{ errorMessage }}</p>
            </div>
            <Button :label="__('Tentar novamente')" @click="load" />
          </div>

          <div v-else-if="detail" class="mx-auto max-w-5xl">
            <section class="border-b border-outline-gray-2 pb-5">
              <h3 class="text-base-semibold text-ink-gray-9">
                {{ __('Visão geral') }}
              </h3>
              <dl class="mt-3 grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-4">
                <QuotationFact
                  :label="__('Status comercial')"
                  :value="detail.status"
                />
                <QuotationFact
                  :label="__('Valor total')"
                  :value="formatQuotationMoney(detail.value)"
                />
                <QuotationFact
                  :label="__('Cálculo')"
                  :value="detail.technical.snapshot"
                />
                <QuotationFact
                  :label="__('Aprovação')"
                  :value="detail.technical.approval"
                />
                <QuotationFact
                  :label="__('Documento')"
                  :value="detail.technical.document"
                />
                <QuotationFact
                  :label="__('Aceite')"
                  :value="detail.technical.acceptance"
                />
                <QuotationFact
                  :label="__('Solicitada em')"
                  :value="formatDate(detail.commercial.request_date)"
                />
                <QuotationFact
                  :label="__('Responsável')"
                  :value="detail.commercial.owner"
                />
              </dl>
            </section>

            <section class="border-b border-outline-gray-2 py-5">
              <h3 class="text-base-semibold text-ink-gray-9">
                {{ __('Dados comerciais') }}
              </h3>
              <dl
                class="mt-3 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                <QuotationFact
                  :label="__('Grupo econômico')"
                  :value="detail.commercial.organization"
                />
                <QuotationFact
                  :label="__('Empresa de faturamento')"
                  :value="detail.commercial.billing_company"
                />
                <QuotationFact
                  :label="__('Empresa de entrega')"
                  :value="detail.commercial.delivery_company"
                />
                <QuotationFact
                  :label="__('Endereço de entrega')"
                  :value="formatAddress(detail.commercial.delivery_address)"
                />
                <QuotationFact
                  :label="__('Contato principal')"
                  :value="detail.commercial.contact"
                />
                <QuotationFact
                  :label="__('Representante')"
                  :value="detail.commercial.representative"
                />
                <QuotationFact
                  :label="__('Condição de pagamento')"
                  :value="paymentLabel"
                />
                <QuotationFact
                  :label="__('Modalidade de frete')"
                  :value="detail.commercial.freight_modality"
                />
                <QuotationFact
                  :label="__('Tipo de frete')"
                  :value="detail.commercial.freight_type"
                />
              </dl>
              <div
                v-if="detail.commercial.need"
                class="mt-5 max-w-3xl text-sm text-ink-gray-7"
              >
                <p class="text-xs text-ink-gray-5">
                  {{ __('Necessidade') }}
                </p>
                <p class="mt-1 whitespace-pre-wrap">
                  {{ detail.commercial.need }}
                </p>
              </div>
              <div
                v-if="detail.commercial.different_delivery_reason"
                class="mt-4 max-w-3xl text-sm text-ink-gray-7"
              >
                <p class="text-xs text-ink-gray-5">
                  {{ __('Justificativa de entrega') }}
                </p>
                <p class="mt-1 whitespace-pre-wrap">
                  {{ detail.commercial.different_delivery_reason }}
                </p>
              </div>
            </section>

            <section class="border-b border-outline-gray-2 py-5">
              <div class="flex items-center justify-between gap-4">
                <h3 class="text-base-semibold text-ink-gray-9">
                  {{ __('Produtos') }}
                </h3>
                <span class="text-sm text-ink-gray-5">
                  {{ __('{0} item(ns)', [detail.items.length]) }}
                </span>
              </div>
              <div class="mt-3 overflow-x-auto">
                <table class="w-full min-w-[640px] text-left text-sm">
                  <thead class="border-y border-outline-gray-2 text-ink-gray-5">
                    <tr>
                      <th class="px-2 py-2 font-normal">{{ __('Código') }}</th>
                      <th class="px-2 py-2 font-normal">{{ __('Produto') }}</th>
                      <th class="px-2 py-2 text-right font-normal">
                        {{ __('Quantidade') }}
                      </th>
                      <th class="px-2 py-2 text-right font-normal">
                        {{ __('Unitário') }}
                      </th>
                      <th class="px-2 py-2 text-right font-normal">
                        {{ __('Total') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-outline-gray-2">
                    <tr v-for="item in detail.items" :key="item.name">
                      <td class="px-2 py-3 text-ink-gray-7">{{ item.code }}</td>
                      <td class="px-2 py-3 text-ink-gray-9">
                        {{ item.description || item.product }}
                      </td>
                      <td class="px-2 py-3 text-right text-ink-gray-7">
                        {{ formatNumber(item.quantity) }}
                      </td>
                      <td class="px-2 py-3 text-right text-ink-gray-7">
                        {{ formatQuotationMoney(item.unit_value) }}
                      </td>
                      <td
                        class="px-2 py-3 text-right text-sm-medium text-ink-gray-9"
                      >
                        {{ formatQuotationMoney(item.total) }}
                      </td>
                    </tr>
                    <tr v-if="!detail.items.length">
                      <td
                        colspan="5"
                        class="px-2 py-6 text-center text-ink-gray-5"
                      >
                        {{ __('Nenhum produto registrado.') }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="border-b border-outline-gray-2 py-5">
              <h3 class="text-base-semibold text-ink-gray-9">
                {{ __('Frete') }}
              </h3>
              <dl class="mt-3 grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-4">
                <QuotationFact
                  :label="__('Status')"
                  :value="detail.freight.status"
                />
                <QuotationFact
                  :label="__('Transportadora')"
                  :value="detail.freight.carrier"
                />
                <QuotationFact
                  :label="__('Prazo')"
                  :value="__('{0} dias', [detail.freight.days || 0])"
                />
                <QuotationFact
                  :label="__('Valor')"
                  :value="formatQuotationMoney(detail.freight.value)"
                />
              </dl>
              <p
                v-if="detail.freight.error"
                class="mt-4 rounded-lg bg-surface-red-1 px-3 py-2 text-sm text-ink-red-4"
              >
                {{ detail.freight.error }}
              </p>
              <div
                v-if="detail.freight.options.length"
                class="mt-4 overflow-x-auto"
              >
                <table class="w-full min-w-[560px] text-left text-sm">
                  <thead class="border-y border-outline-gray-2 text-ink-gray-5">
                    <tr>
                      <th class="px-2 py-2 font-normal">{{ __('Opção') }}</th>
                      <th class="px-2 py-2 font-normal">{{ __('Serviço') }}</th>
                      <th class="px-2 py-2 text-right font-normal">
                        {{ __('Prazo') }}
                      </th>
                      <th class="px-2 py-2 text-right font-normal">
                        {{ __('Valor') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-outline-gray-2">
                    <tr
                      v-for="option in detail.freight.options"
                      :key="option.name"
                      :class="option.selected ? 'bg-surface-green-1' : ''"
                    >
                      <td class="px-2 py-3 text-ink-gray-9">
                        {{ option.carrier }}
                        <Badge
                          v-if="option.selected"
                          class="ml-2"
                          :label="__('Selecionada')"
                          theme="green"
                          variant="subtle"
                        />
                      </td>
                      <td class="px-2 py-3 text-ink-gray-7">
                        {{ option.service }}
                      </td>
                      <td class="px-2 py-3 text-right text-ink-gray-7">
                        {{ __('{0} dias', [option.days]) }}
                      </td>
                      <td class="px-2 py-3 text-right text-ink-gray-9">
                        {{ formatQuotationMoney(option.value) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section
              v-if="detail.financial"
              class="border-b border-outline-gray-2 py-5"
            >
              <h3 class="text-base-semibold text-ink-gray-9">
                {{ __('Resumo financeiro') }}
              </h3>
              <dl class="mt-3 grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-4">
                <QuotationFact
                  :label="__('Receita líquida')"
                  :value="formatQuotationMoney(detail.financial.net_revenue)"
                />
                <QuotationFact
                  :label="__('Custo do produto')"
                  :value="formatQuotationMoney(detail.financial.product_cost)"
                />
                <QuotationFact
                  :label="__('Margem bruta')"
                  :value="formatQuotationMoney(detail.financial.gross_margin)"
                />
                <QuotationFact
                  :label="__('Frete')"
                  :value="formatQuotationMoney(detail.financial.freight)"
                />
                <QuotationFact
                  :label="__('Comissão')"
                  :value="formatQuotationMoney(detail.financial.commission)"
                />
                <QuotationFact
                  :label="__('Custo financeiro')"
                  :value="formatQuotationMoney(detail.financial.financial_cost)"
                />
                <QuotationFact
                  :label="__('Margem comercial')"
                  :value="
                    formatQuotationMoney(detail.financial.commercial_margin)
                  "
                />
                <QuotationFact
                  :label="__('Margem comercial (%)')"
                  :value="
                    formatQuotationMargin(
                      detail.financial.commercial_margin_percentage,
                    )
                  "
                />
              </dl>
            </section>

            <section class="py-5">
              <h3 class="text-base-semibold text-ink-gray-9">
                {{ __('Documento e aceite') }}
              </h3>
              <dl
                class="mt-3 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                <QuotationFact
                  :label="__('PDF')"
                  :value="
                    detail.pdf
                      ? __('Versão {0}', [detail.pdf.versao])
                      : __('Não gerado')
                  "
                />
                <QuotationFact
                  :label="__('Cliente')"
                  :value="detail.acceptance?.aceito_por_nome"
                />
                <QuotationFact
                  :label="__('E-mail')"
                  :value="detail.acceptance?.aceito_por_email"
                />
                <QuotationFact
                  :label="__('Aprovado em')"
                  :value="formatDateTime(detail.acceptance?.aceito_em)"
                />
              </dl>

              <div v-if="detail.approvals.length" class="mt-5 overflow-x-auto">
                <p class="mb-2 text-sm-medium text-ink-gray-8">
                  {{ __('Histórico de aprovação') }}
                </p>
                <table class="w-full min-w-[560px] text-left text-sm">
                  <thead class="border-y border-outline-gray-2 text-ink-gray-5">
                    <tr>
                      <th class="px-2 py-2 font-normal">{{ __('Nível') }}</th>
                      <th class="px-2 py-2 font-normal">{{ __('Decisão') }}</th>
                      <th class="px-2 py-2 font-normal">
                        {{ __('Aprovador') }}
                      </th>
                      <th class="px-2 py-2 font-normal">
                        {{ __('Justificativa') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-outline-gray-2">
                    <tr
                      v-for="approval in detail.approvals"
                      :key="approval.name"
                    >
                      <td class="px-2 py-3 text-ink-gray-7">
                        {{ approval.nivel }}
                      </td>
                      <td class="px-2 py-3 text-ink-gray-9">
                        {{ approval.decisao }}
                      </td>
                      <td class="px-2 py-3 text-ink-gray-7">
                        {{ approval.aprovador }}
                      </td>
                      <td class="px-2 py-3 text-ink-gray-7">
                        {{ approval.justificativa || '—' }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </main>

        <footer
          class="flex shrink-0 items-center justify-between gap-4 border-t border-outline-gray-2 px-5 py-3 sm:px-6"
        >
          <span class="text-xs text-ink-gray-5">
            {{ __('Atualizada em {0}', [formatDateTime(detail?.modified_at)]) }}
          </span>
          <Button :label="__('Fechar')" @click="show = false" />
        </footer>
      </div>
    </template>
  </Dialog>
</template>

<script setup>
import LoadingIndicator from '@/components/Icons/LoadingIndicator.vue'
import QuotationFact from '@/components/QuotationFact.vue'
import { renderFieldLayoutDialog } from '@/utils/renderFieldLayoutDialog'
import { formatQuotationMargin, formatQuotationMoney } from '@/utils/quotation'
import { Badge, call, Dialog, toast } from 'frappe-ui'
import { computed, ref, watch } from 'vue'

const props = defineProps({
  quotationName: { type: [String, Number], default: '' },
})
const show = defineModel({ type: Boolean })
const emit = defineEmits(['updated'])
const detail = ref(null)
const loading = ref(false)
const accepting = ref(false)
const errorMessage = ref('')

const paymentLabel = computed(() => {
  if (!detail.value) return '—'
  const condition = detail.value.commercial.payment_condition || '—'
  const days = Number(detail.value.commercial.payment_days || 0)
  return `${condition} · ${days ? `${days} dias` : 'à vista'}`
})

watch(
  [show, () => props.quotationName],
  ([isOpen, quotationName]) => {
    if (isOpen && quotationName) load()
  },
  { immediate: true },
)

function unwrap(response) {
  return response?.message || response || {}
}

async function load() {
  if (!props.quotationName) return
  loading.value = true
  errorMessage.value = ''
  try {
    detail.value = unwrap(
      await call('demape_crm.quotation_cockpit.get_detail', {
        quotation: String(props.quotationName),
      }),
    )
  } catch (error) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    loading.value = false
  }
}

function downloadPdf() {
  if (!detail.value?.pdf?.arquivo) return
  window.open(detail.value.pdf.arquivo, '_blank', 'noopener')
}

async function approveCustomer() {
  const acceptance = await renderFieldLayoutDialog({
    title: __('Cliente Aprovado'),
    size: 'lg',
    fields: [
      {
        fieldname: 'accepted_by_name',
        fieldtype: 'Data',
        label: __('Nome do cliente'),
        reqd: 1,
      },
      {
        fieldname: 'accepted_by_email',
        fieldtype: 'Data',
        label: __('E-mail do cliente'),
        reqd: 1,
      },
      {
        fieldname: 'proof',
        fieldtype: 'Attach',
        label: __('Comprovante opcional'),
      },
    ],
    required: ['accepted_by_name', 'accepted_by_email'],
    submitLabel: __('Confirmar'),
    cancelLabel: __('Voltar'),
  })
  if (!acceptance) return

  accepting.value = true
  try {
    await call('demape_crm.quotation_documents.accept', {
      quotation: String(detail.value.name),
      pdf_version: String(detail.value.pdf.name),
      accepted_by_name: String(acceptance.accepted_by_name || ''),
      accepted_by_email: String(acceptance.accepted_by_email || ''),
      proof: String(acceptance.proof || ''),
    })
    toast.success(__('Cliente aprovado registrado.'))
    await load()
    emit('updated')
  } catch (error) {
    toast.error(getErrorMessage(error))
  } finally {
    accepting.value = false
  }
}

function formatAddress(address) {
  if (!address) return '—'
  return (
    [
      address.line1,
      address.line2,
      address.city,
      address.state,
      address.pincode,
      address.country,
    ]
      .filter(Boolean)
      .join(', ') || address.name
  )
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    maximumFractionDigits: 3,
  })
}

function formatDate(value) {
  if (!value) return '—'
  const parsed = new Date(`${value}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return parsed.toLocaleDateString('pt-BR')
}

function formatDateTime(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return String(value)
  return parsed.toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })
}

function getErrorMessage(error) {
  return error?.messages?.[0] || error?.message || __('Erro inesperado.')
}
</script>
