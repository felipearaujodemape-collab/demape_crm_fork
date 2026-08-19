<template>
  <section class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5">
    <div class="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <header
        class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
      >
        <div class="min-w-0">
          <h2 class="text-lg-medium text-ink-gray-9">{{ __('Cotações') }}</h2>
          <p class="mt-1 max-w-2xl text-sm text-ink-gray-6">
            {{
              __(
                'Compare alternativas, acompanhe aprovações e conduza a referência ativa até o aceite.',
              )
            }}
          </p>
        </div>
        <div class="flex shrink-0 gap-2">
          <Button
            :tooltip="__('Atualizar cotações')"
            icon="lucide-refresh-cw"
            :loading="loading"
            @click="load()"
          />
          <Button
            :label="__('Nova cotação')"
            iconLeft="plus"
            variant="solid"
            @click="emit('new')"
          />
        </div>
      </header>

      <div
        class="rounded-lg bg-surface-gray-1 px-3.5 py-3 text-sm text-ink-gray-6"
      >
        {{
          __(
            'Margem e alertas financeiros aparecem apenas para perfis autorizados. Status comercial, cálculo, aprovação, PDF e aceite permanecem separados.',
          )
        }}
      </div>

      <div
        v-if="loading && !items.length"
        class="flex min-h-48 items-center justify-center gap-2 text-sm text-ink-gray-5"
      >
        <LoadingIndicator class="size-4" />
        <span>{{ __('Carregando cotações...') }}</span>
      </div>

      <div
        v-else-if="errorMessage"
        class="flex min-h-48 flex-col items-center justify-center gap-3 rounded-xl border border-outline-gray-modals px-6 text-center"
        role="alert"
      >
        <div>
          <p class="text-base-medium text-ink-red-4">
            {{ __('Não foi possível carregar as cotações') }}
          </p>
          <p class="mt-1 text-sm text-ink-gray-6">{{ errorMessage }}</p>
        </div>
        <Button :label="__('Tentar novamente')" @click="load()" />
      </div>

      <div
        v-else-if="!items.length"
        class="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-outline-gray-modals px-6 text-center"
      >
        <p class="text-base-medium text-ink-gray-8">
          {{ __('Nenhuma cotação neste Deal') }}
        </p>
        <p class="mt-1 max-w-md text-sm text-ink-gray-5">
          {{
            __(
              'Crie o primeiro cenário comercial para produtos, frete e preço.',
            )
          }}
        </p>
        <Button
          class="mt-4"
          :label="__('Nova cotação')"
          iconLeft="plus"
          variant="outline"
          @click="emit('new')"
        />
      </div>

      <div v-else class="flex flex-col gap-3" aria-live="polite">
        <article
          v-for="item in items"
          :key="item.name"
          class="grid gap-4 rounded-xl border bg-surface-white p-4 md:grid-cols-[minmax(0,1fr)_9rem]"
          :class="
            item.active_reference
              ? 'border-outline-green-2 shadow-sm'
              : 'border-outline-gray-modals'
          "
        >
          <div class="min-w-0">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-base-medium text-ink-gray-9">
                    {{ __('Cotação') }} #{{ item.name }}
                  </h3>
                  <Badge
                    v-if="item.active_reference"
                    :label="__('Referência ativa')"
                    theme="green"
                    variant="subtle"
                  />
                </div>
                <p class="mt-1 text-sm text-ink-gray-6">
                  {{ formatQuotationMoney(item.value) }} · {{ item.path }} ·
                  {{ __('Revisão') }} {{ item.revision }}
                </p>
              </div>
            </div>

            <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
              <QuotationFact :label="__('Fase')" :value="item.phase" />
              <QuotationFact
                :label="__('Status comercial')"
                :value="item.status"
              />
              <QuotationFact
                :label="__('Margem comercial')"
                :value="formatQuotationMargin(item.margin)"
              />
              <QuotationFact
                :label="__('Cálculo')"
                :value="item.technical.snapshot"
              />
              <QuotationFact
                :label="__('Aprovação')"
                :value="item.technical.approval"
              />
              <QuotationFact
                :label="__('Documento')"
                :value="item.technical.document"
              />
              <QuotationFact
                :label="__('Aceite')"
                :value="item.technical.acceptance"
              />
            </dl>

            <div
              class="mt-4 flex flex-wrap gap-1.5"
              :aria-label="__('Alertas')"
            >
              <Badge
                v-for="watchout in normalizedWatchouts(item)"
                :key="`${item.name}-${watchout.label}`"
                :label="watchout.label"
                :theme="watchoutTheme(watchout.kind)"
                variant="subtle"
              />
            </div>
          </div>

          <aside
            class="grid grid-cols-1 content-start gap-2 border-t border-outline-gray-modals pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0"
            :aria-label="__('Ações da cotação')"
          >
            <Button
              v-for="action in cardActions(item)"
              :key="`${item.name}-${action.name}`"
              class="w-full"
              :label="__(action.label)"
              :variant="action.variant"
              :disabled="action.disabled"
              :tooltip="action.tooltip ? __(action.tooltip) : undefined"
              :loading="isActionLoading(item, action.name)"
              @click="runCardAction(action, item)"
            />
          </aside>
        </article>
      </div>

      <nav
        v-if="items.length && (start > 0 || data.has_more)"
        class="flex items-center justify-center gap-3 py-2"
        :aria-label="__('Paginação de cotações')"
      >
        <Button
          :label="__('Anterior')"
          :disabled="start <= 0"
          @click="load(Math.max(0, start - pageLength))"
        />
        <span class="min-w-20 text-center text-sm text-ink-gray-5">
          {{ __('Página') }} {{ Math.floor(start / pageLength) + 1 }}
        </span>
        <Button
          :label="__('Próxima')"
          :disabled="!data.has_more"
          @click="load(start + pageLength)"
        />
      </nav>
    </div>

    <QuotationDetailDialog
      v-model="showDetail"
      :quotationName="detailQuotationName"
      @updated="load()"
    />
  </section>
</template>

<script setup>
import LoadingIndicator from '@/components/Icons/LoadingIndicator.vue'
import QuotationFact from '@/components/QuotationFact.vue'
import QuotationDetailDialog from '@/components/QuotationDetailDialog.vue'
import { globalStore } from '@/stores/global'
import {
  buildQuotationWhatsAppMessage,
  formatQuotationMargin,
  formatQuotationMoney,
  getQuotationCardActions,
} from '@/utils/quotation'
import { renderFieldLayoutDialog } from '@/utils/renderFieldLayoutDialog'
import { Badge, call, toast } from 'frappe-ui'
import { computed, onMounted, ref, watch } from 'vue'

const props = defineProps({ dealId: { type: String, required: true } })
const emit = defineEmits(['new'])
const { $dialog } = globalStore()
const pageLength = 10
const start = ref(0)
const data = ref({ items: [], has_more: false })
const loading = ref(false)
const errorMessage = ref('')
const loadingAction = ref('')
const showDetail = ref(false)
const detailQuotationName = ref('')
const items = computed(() => data.value.items || [])

onMounted(() => load())
watch(
  () => props.dealId,
  () => load(0),
)

function unwrap(response) {
  return response?.message || response || {}
}

async function load(nextStart = start.value) {
  loading.value = true
  errorMessage.value = ''
  try {
    start.value = Math.max(0, Number(nextStart || 0))
    data.value = unwrap(
      await call('demape_crm.quotation_cockpit.list_for_deal', {
        deal: props.dealId,
        start: start.value,
        page_length: pageLength,
      }),
    )
  } catch (error) {
    errorMessage.value = getErrorMessage(error)
  } finally {
    loading.value = false
  }
}

function cardActions(item) {
  return getQuotationCardActions(item)
}

function normalizedWatchouts(item) {
  return item.watchouts?.length
    ? item.watchouts
    : [{ kind: 'success', label: __('Sem pendências confirmadas') }]
}

function watchoutTheme(kind) {
  return {
    danger: 'red',
    warning: 'orange',
    info: 'blue',
    neutral: 'gray',
    success: 'green',
  }[kind]
}

function actionKey(item, action) {
  return `${item.name}:${action}`
}

function isActionLoading(item, action) {
  return loadingAction.value === actionKey(item, action)
}

async function runCardAction(action, item) {
  if (action.disabled) return
  if (action.name === 'open') {
    detailQuotationName.value = String(item.name)
    showDetail.value = true
    return
  }
  if (action.name === 'clone') {
    confirmClone(item)
    return
  }
  if (action.name === 'recalculate') {
    confirmRecalculate(item)
    return
  }
  if (action.name === 'new-revision') {
    confirmClone(item, true)
    return
  }
  if (action.name === 'set-reference') {
    confirmSetReference(item)
    return
  }
  await runAction(action.name, item)
}

async function runAction(action, item) {
  if (action === 'download-pdf') {
    window.open(item.pdf.arquivo, '_blank', 'noopener')
    return
  }
  if (action === 'copy-message') {
    await copyMessage(item)
    return
  }
  if (action === 'approve') {
    await approve(item)
    return
  }
  if (action === 'generate-pdf') {
    await callAction(
      item,
      action,
      'demape_crm.quotation_documents.generate_pdf',
      { quotation: item.name },
      __('PDF comercial gerado.'),
    )
  }
}

async function approve(item) {
  const evidence = await renderFieldLayoutDialog({
    title: __('Aprovar cotação #{0}', [item.name]),
    size: 'lg',
    fields: [
      {
        fieldname: 'justification',
        fieldtype: 'Small Text',
        label: __('Evidência escrita'),
        reqd: 1,
      },
      {
        fieldname: 'evidence_attachment',
        fieldtype: 'Attach',
        label: __('Anexo opcional'),
      },
    ],
    required: ['justification'],
    submitLabel: __('Aprovar'),
    cancelLabel: __('Voltar'),
  })
  if (!evidence) return
  await callAction(
    item,
    'approve',
    'demape_crm.quote_integration.record_approval',
    {
      quotation: item.name,
      level: item.actions.approval_level,
      decision: 'Aprovada',
      justification: evidence.justification,
      evidence_attachment: evidence.evidence_attachment || null,
    },
    __('Aprovação registrada.'),
  )
}

function confirmClone(item, isRevision = false) {
  $dialog({
    title: isRevision ? __('Criar nova revisão') : __('Clonar cotação'),
    message: __(
      'Criar uma nova cotação a partir da cotação #{0}? Aprovações, PDF e aceite não serão herdados.',
      [item.name],
    ),
    actions: [
      {
        label: isRevision ? __('Criar revisão') : __('Clonar'),
        variant: 'solid',
        onClick: async (close) => {
          await callAction(
            item,
            isRevision ? 'new-revision' : 'clone',
            'demape_crm.quote_integration.create_revision',
            { quotation: item.name },
            __('Nova cotação criada.'),
          )
          close()
        },
      },
    ],
  })
}

function confirmRecalculate(item) {
  $dialog({
    title: __('Recalcular cotação #{0}', [item.name]),
    message: __(
      'Recalcular frete e impostos? O snapshot anterior será preservado no histórico.',
    ),
    actions: [
      {
        label: __('Recalcular'),
        variant: 'solid',
        onClick: async (close) => {
          await callAction(
            item,
            'recalculate',
            'demape_crm.quote_integration.calculate',
            { quotation: item.name },
            __('Cotação recalculada.'),
          )
          close()
        },
      },
    ],
  })
}

function confirmSetReference(item) {
  $dialog({
    title: __('Definir referência ativa'),
    message: __('Definir a cotação #{0} como referência ativa deste Deal?', [
      item.name,
    ]),
    actions: [
      {
        label: __('Definir como referência'),
        variant: 'solid',
        onClick: async (close) => {
          await callAction(
            item,
            'set-reference',
            'demape_crm.quotation_cockpit.set_active_reference',
            { quotation: item.name },
            __('Referência ativa atualizada.'),
          )
          close()
        },
      },
    ],
  })
}

async function callAction(item, action, method, args, successMessage) {
  loadingAction.value = actionKey(item, action)
  try {
    await call(method, args)
    toast.success(successMessage)
    await load()
  } catch (error) {
    toast.error(getErrorMessage(error))
  } finally {
    loadingAction.value = ''
  }
}

async function copyMessage(item) {
  const message = buildQuotationWhatsAppMessage(item)
  try {
    await navigator.clipboard.writeText(message)
  } catch {
    const area = document.createElement('textarea')
    area.value = message
    document.body.appendChild(area)
    area.select()
    document.execCommand('copy')
    area.remove()
  }
  toast.success(__('Mensagem copiada. Anexe o PDF manualmente no WhatsApp.'))
}

function getErrorMessage(error) {
  return error?.messages?.[0] || error?.message || __('Erro inesperado.')
}

defineExpose({ reload: load })
</script>
