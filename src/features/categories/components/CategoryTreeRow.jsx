import { ChevronRight, Ellipsis, EyeOff, Folder, Pencil } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useTranslation } from 'react-i18next'

import { categoryNameParts } from '@/features/categories/categorySearch'
import { CategoryCount } from '@/features/categories/components/CategoryCount'
import { cn } from '@/lib/utils'

export function CategoryTreeRow({
  category,
  root,
  childCount,
  expanded,
  query,
  onToggle,
  onSelect,
  onDelete,
  canDelete,
  disabled,
}) {
  const { t } = useTranslation()
  const hidden = category.status === 'INACTIVE'
  const editLabel = t('adminCategories.editLabel', { name: category.name })
  const menuLabel = t('adminCategories.menuLabel', { name: category.name })
  return (
    <div
      className={cn(
        'category-tree-row',
        root && 'category-tree-root',
        hidden && 'category-tree-inactive',
      )}
      onClick={onSelect}
    >
      {root && (
        <>
          {childCount > 0 ? (
            <button
              type="button"
              className="category-disclosure"
              tabIndex={-1}
              aria-label={t(expanded ? 'adminCategories.collapse' : 'adminCategories.expand', {
                name: category.name,
              })}
              onClick={(event) => {
                event.stopPropagation()
                onToggle()
              }}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          ) : (
            <span className="category-disclosure" aria-hidden="true" />
          )}
          <span className="category-folder">
            <Folder aria-hidden="true" />
          </span>
        </>
      )}
      <div className="category-tree-text">
        <span className="category-tree-name" title={category.name}>
          {categoryNameParts(category.name, query).map(({ text, matched }, index) =>
            matched ? <mark key={index}>{text}</mark> : <span key={index}>{text}</span>,
          )}
        </span>
        {root && category.description && (
          <span className="category-tree-description" title={category.description}>
            {category.description}
          </span>
        )}
      </div>
      {root && (
        <span className="category-child-count">
          {t('adminCategories.childCount', { count: childCount })}
        </span>
      )}
      <CategoryCount count={category.productCount} />
      {hidden && (
        <span title={t('adminCategories.hidden')}>
          <EyeOff aria-label={t('adminCategories.hidden')} className="size-4" />
        </span>
      )}
      <div className="category-row-actions" onClick={(event) => event.stopPropagation()}>
        <button
          type="button"
          className="category-row-button category-row-edit"
          title={editLabel}
          aria-label={editLabel}
          disabled={disabled}
          onClick={onSelect}
        >
          <Pencil aria-hidden="true" />
        </button>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="category-row-button"
              title={menuLabel}
              aria-label={menuLabel}
              disabled={disabled}
            >
              <Ellipsis aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="category-row-menu" align="end" sideOffset={6}>
              <DropdownMenu.Item className="category-menu-item" onSelect={onSelect}>
                {t('adminCategories.edit')}
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="category-menu-separator" />
              <DropdownMenu.Item
                className="category-menu-item category-delete-item"
                aria-disabled={!canDelete}
                title={!canDelete ? t('adminCategories.adminOnly') : undefined}
                onSelect={(event) => {
                  if (canDelete) onDelete()
                  else event.preventDefault()
                }}
              >
                {t('adminCategories.remove.action')}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </div>
  )
}
