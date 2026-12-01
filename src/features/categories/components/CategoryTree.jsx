import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

export function CategoryTree({ categories, onEdit, onDelete, disabled }) {
  const { t } = useTranslation()

  function renderActions(category) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => onEdit(category)}
        >
          {t('adminCategories.form.edit')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-destructive"
          aria-label={t('adminCategories.remove.actionLabel', { name: category.name })}
          disabled={disabled}
          onClick={() => onDelete(category)}
        >
          {t('adminCategories.remove.action')}
        </Button>
      </div>
    )
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {categories.map((category) => (
        <li key={category.id} className="admin-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="admin-card-title">{category.name}</h2>
            {renderActions(category)}
          </div>
          {category.description && (
            <p className="mt-1 text-sm text-muted-foreground">{category.description}</p>
          )}

          {category.children.length > 0 && (
            <ul className="mt-3 space-y-2 border-l border-border pl-4">
              {category.children.map((child) => (
                <li
                  key={child.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <span>{child.name}</span>
                  {renderActions(child)}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}
