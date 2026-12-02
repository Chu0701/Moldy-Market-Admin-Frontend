import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

export function CategoryTree({ categories, onEdit, onDelete, disabled }) {
  const { t } = useTranslation()

  function renderActions(category, compact = false) {
    return (
      <div className="flex shrink-0 flex-wrap items-center gap-1">
        <Button
          type="button"
          variant={compact ? 'ghost' : 'outline'}
          size="sm"
          className={
            compact ? 'h-7 px-2 text-xs text-muted-foreground hover:text-foreground' : undefined
          }
          disabled={disabled}
          onClick={() => onEdit(category)}
        >
          {t('adminCategories.form.edit')}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={compact ? 'h-7 px-2 text-xs text-destructive' : 'text-destructive'}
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
    <ul className="grid items-start gap-4 sm:grid-cols-2">
      {categories.map((category) => (
        <li key={category.id} className="admin-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <h2 className="admin-card-title">{category.name}</h2>
              {category.children.length > 0 && (
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {category.children.length}
                </span>
              )}
            </div>
            {renderActions(category)}
          </div>
          {category.description && (
            <p className="mt-1 text-sm text-muted-foreground">{category.description}</p>
          )}

          {category.children.length > 0 && (
            <ul className="mt-3 divide-y divide-border/60 border-t border-border pt-1">
              {category.children.map((child) => (
                <li
                  key={child.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm"
                >
                  <span className="text-foreground">{child.name}</span>
                  {renderActions(child, true)}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}
