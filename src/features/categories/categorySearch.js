export function normalizeCategoryName(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('vi').replace(/đ/g, 'd')
}

export function categoryNameParts(name, query) {
  if (!query) return [{ text: name, matched: false }]
  const spans = [...name.matchAll(/\P{M}\p{M}*|\p{M}+/gu)].flatMap(({ 0: text, index }) =>
    normalizeCategoryName(text)
      .split('')
      .map(() => ({ start: index, end: index + text.length })),
  )
  const normalized = normalizeCategoryName(name)
  const parts = []
  let position = 0
  let match = normalized.indexOf(query)
  while (match !== -1) {
    const start = spans[match].start
    const end = spans[match + query.length - 1].end
    if (start > position) parts.push({ text: name.slice(position, start), matched: false })
    parts.push({ text: name.slice(start, end), matched: true })
    position = end
    match = normalized.indexOf(query, match + query.length)
  }
  if (position < name.length) parts.push({ text: name.slice(position), matched: false })
  return parts
}

export function categoryChildren(category) {
  return category?.children ?? []
}
