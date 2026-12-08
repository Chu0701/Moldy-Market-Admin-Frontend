import { useTranslation } from 'react-i18next'

export function CategoryCount({ count }) {
  const { t, i18n } = useTranslation()
  if (!Number.isSafeInteger(count) || count < 0) return null
  const formatted = new Intl.NumberFormat(i18n.language).format(count)
  return (
    <span
      className="category-product-count"
      title={t('adminCategories.productCount', { count: formatted })}
    >
      <span aria-hidden="true">{formatted}</span>
      <span className="sr-only">{t('adminCategories.productCount', { count: formatted })}</span>
    </span>
  )
}
