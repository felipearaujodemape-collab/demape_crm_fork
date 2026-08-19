export function calculateQuotationTotal(products = []) {
  return products.reduce((total, row) => {
    const qty = Number(row.qty || 0)
    const rate = Number(row.rate || 0)
    const discount = Number(row.discount_percentage || 0)
    return total + qty * rate * (1 - discount / 100)
  }, 0)
}

export function applyFreightSelection(options = [], reference = '') {
  return options.map((option) => ({
    ...option,
    selecionado: option.referencia === reference ? 1 : 0,
  }))
}

export function formatQuotationMoney(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value || 0))
}

export function formatQuotationMargin(value) {
  if (value === null || value === undefined) return 'Restrita ou indisponível'
  return `${Number(value).toLocaleString('pt-BR', {
    maximumFractionDigits: 2,
  })}%`
}

export function getQuotationPrimaryAction(item = {}) {
  if (item.actions?.approve) return { name: 'approve', label: 'Aprovar' }
  if (item.pdf) return { name: 'download-pdf', label: 'Baixar PDF' }
  if (item.actions?.generate_pdf) {
    return { name: 'generate-pdf', label: 'Gerar PDF' }
  }
  return null
}

export function getQuotationCardActions(item = {}) {
  const actions = []
  const primary = getQuotationPrimaryAction(item)
  if (primary) actions.push({ ...primary, variant: 'solid' })
  if (item.pdf) {
    actions.push({
      name: 'copy-message',
      label: 'Copiar',
      tooltip: 'Copiar mensagem',
    })
  }
  actions.push({ name: 'open', label: 'Abrir', tooltip: 'Abrir detalhes' })
  if (item.actions?.clone) {
    actions.push({ name: 'clone', label: 'Clonar' })
  }
  if (item.actions?.recalculate) {
    actions.push({ name: 'recalculate', label: 'Recalcular' })
  }
  if (item.actions?.new_revision) {
    actions.push({
      name: 'new-revision',
      label: 'Revisão',
      tooltip: 'Criar nova revisão',
    })
  }
  if (item.actions?.set_active_reference && !item.active_reference) {
    actions.push({
      name: 'set-reference',
      label: 'Referência',
      tooltip: 'Definir como referência',
    })
  }
  actions.push(
    {
      name: 'project',
      label: 'Projeto',
      tooltip: 'Transformar em projeto — modalidade ainda em definição',
      disabled: true,
    },
    {
      name: 'cancel',
      label: 'Cancelar',
      tooltip: 'Semântica de cancelamento ainda em decisão funcional',
      disabled: true,
    },
  )
  return actions
}

export function buildQuotationWhatsAppMessage(item = {}) {
  return `Olá! Segue a cotação DEMAPE #${item.name}, no valor de ${formatQuotationMoney(item.value)}. O PDF será anexado nesta conversa.`
}
