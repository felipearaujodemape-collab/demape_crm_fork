import {
  applyFreightSelection,
  buildQuotationWhatsAppMessage,
  calculateQuotationTotal,
  formatQuotationMargin,
  formatQuotationMoney,
  getQuotationCardActions,
  getQuotationPrimaryAction,
} from '@/utils/quotation'

describe('quotation helpers', () => {
  it('calculates quantity, rate and percentage discount', () => {
    expect(
      calculateQuotationTotal([
        { qty: 2, rate: 100, discount_percentage: 10 },
        { qty: 1, rate: 50 },
      ]),
    ).toBe(230)
  })

  it('marks exactly one freight option', () => {
    const options = applyFreightSelection(
      [
        { referencia: 'EXP', selecionado: 0 },
        { referencia: 'ECO', selecionado: 0 },
      ],
      'ECO',
    )

    expect(options.map((option) => option.selecionado)).toEqual([0, 1])
  })

  it('formats cockpit money and restricted margin', () => {
    expect(formatQuotationMoney(5428)).toBe('R$ 5.428,00')
    expect(formatQuotationMargin(24.72)).toBe('24,72%')
    expect(formatQuotationMargin(null)).toBe('Restrita ou indisponível')
  })

  it('chooses one contextual primary action', () => {
    expect(
      getQuotationPrimaryAction({ actions: { approve: true }, pdf: {} }),
    ).toEqual({ name: 'approve', label: 'Aprovar' })
    expect(
      getQuotationPrimaryAction({ actions: {}, pdf: { arquivo: 'x' } }),
    ).toEqual({ name: 'download-pdf', label: 'Baixar PDF' })
    expect(
      getQuotationPrimaryAction({ actions: { generate_pdf: true } }),
    ).toEqual({ name: 'generate-pdf', label: 'Gerar PDF' })
  })

  it('builds the manual WhatsApp handoff message', () => {
    expect(buildQuotationWhatsAppMessage({ name: 89, value: 5428 })).toContain(
      'cotação DEMAPE #89, no valor de R$ 5.428,00',
    )
  })

  it('orders compact cockpit actions for the right-side rail', () => {
    const actions = getQuotationCardActions({
      pdf: { arquivo: '/private/files/quote.pdf' },
      active_reference: false,
      actions: {
        clone: true,
        recalculate: true,
        new_revision: true,
        set_active_reference: true,
      },
    })

    expect(actions.map((action) => action.name)).toEqual([
      'download-pdf',
      'copy-message',
      'open',
      'clone',
      'recalculate',
      'new-revision',
      'set-reference',
      'project',
      'cancel',
    ])
    expect(actions.every((action) => action.label.length <= 10)).toBe(true)
  })
})
