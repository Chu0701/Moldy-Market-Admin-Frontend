/**
 * Flattens a hierarchical category tree into selectable items with readable path labels.
 * @param {Array<{ id: string, name: string, children?: Array<unknown> }> | undefined} categories
 * @param {string[]} [parents]
 * @returns {Array<{ id: string, name: string, label: string }>}
 */
export function flattenCategories(categories, parents = []) {
  if (!Array.isArray(categories)) return []

  const items = []
  for (const category of categories) {
    if (!category?.id) continue
    const path = [...parents, category.name || category.id]
    items.push({
      id: category.id,
      name: category.name || category.id,
      label: path.join(' / '),
    })
    if (Array.isArray(category.children) && category.children.length > 0) {
      items.push(...flattenCategories(category.children, path))
    }
  }
  return items
}

/**
 * Builds a lookup map from category UUID to its hierarchical display label.
 * @param {Array<{ id: string, name: string, children?: Array<unknown> }> | undefined} categories
 * @returns {Map<string, string>}
 */
export function buildCategoryNameMap(categories) {
  const map = new Map()
  for (const item of flattenCategories(categories)) {
    map.set(item.id, item.label)
  }
  return map
}

/**
 * Formats a reference price amount with its currency code.
 * @param {number | string | null | undefined} amount
 * @param {string | null | undefined} currency
 * @param {string} [locale]
 */
export function formatReferencePrice(amount, currency = 'VND', locale = 'vi') {
  if (amount === null || amount === undefined || amount === '') return '-'
  const numeric = Number(amount)
  if (!Number.isFinite(numeric)) return '-'

  const code =
    typeof currency === 'string' && currency.trim().length === 3 ? currency.trim() : 'VND'
  const intlLocale = locale === 'en' ? 'en-US' : 'vi-VN'
  const hasFraction = !Number.isInteger(numeric)

  try {
    return new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency: code,
      maximumFractionDigits: hasFraction ? 2 : 0,
    }).format(numeric)
  } catch {
    return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 }).format(numeric)} ${code}`
  }
}
