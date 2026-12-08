import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { categoryChildren, normalizeCategoryName } from '@/features/categories/categorySearch'
import { CategoryTreeRow } from '@/features/categories/components/CategoryTreeRow'

export function CategoryTree({
  categories,
  selectedId,
  addedId,
  onSelect,
  onDelete,
  openBranches,
  onToggle,
  keyword,
  canDelete,
  disabled,
}) {
  const { t } = useTranslation()
  const rows = useRef(new Map())
  const [focusedId, setFocusedId] = useState(null)
  const query = normalizeCategoryName(keyword.trim())
  const branches = categories.flatMap((category) => {
    const allChildren = categoryChildren(category)
    const match = normalizeCategoryName(category.name).includes(query)
    const matches = query
      ? allChildren.filter((child) => normalizeCategoryName(child.name).includes(query))
      : []
    if (!match && matches.length === 0) return []
    const children = match ? allChildren : matches
    const expanded =
      children.length > 0 && (openBranches[category.id] ?? (query ? matches.length > 0 : false))
    return [{ category, children, expanded }]
  })
  const visible = branches.flatMap(({ category, children, expanded }) => [
    category.id,
    ...(expanded ? children.map((child) => child.id) : []),
  ])
  const tabStop = [focusedId, selectedId, visible[0]].find((id) => visible.includes(id))

  function focusItem(id) {
    if (id) rows.current.get(id)?.focus()
  }

  function renderItem(category, parent, branch) {
    const root = parent === null
    const expanded = branch?.expanded
    const children = branch?.children ?? []
    const childCount = categoryChildren(category).length
    const toggle = () => onToggle(category.id, !expanded)
    const select = () => {
      setFocusedId(category.id)
      onSelect(category, parent)
    }
    const activate = () => {
      if (disabled) return
      if (root && children.length) toggle()
      select()
    }

    function handleKey(event) {
      if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey)
        return
      const index = visible.indexOf(category.id)
      switch (event.key) {
        case 'ArrowDown':
          focusItem(visible[index + 1])
          break
        case 'ArrowUp':
          focusItem(visible[index - 1])
          break
        case 'Home':
          focusItem(visible[0])
          break
        case 'End':
          focusItem(visible.at(-1))
          break
        case 'ArrowRight':
          if (root && children.length) {
            if (!expanded) toggle()
            else focusItem(children[0].id)
          }
          break
        case 'ArrowLeft':
          if (root && expanded) toggle()
          else focusItem(parent?.id)
          break
        case 'Enter':
        case ' ':
          if (!disabled) activate()
          break
        default:
          return
      }
      event.preventDefault()
      event.stopPropagation()
    }

    return (
      <li
        key={category.id}
        role="treeitem"
        tabIndex={tabStop === category.id ? 0 : -1}
        aria-label={category.name}
        aria-selected={selectedId === category.id}
        aria-expanded={root && children.length ? expanded : undefined}
        ref={(node) => {
          if (node) rows.current.set(category.id, node)
          else rows.current.delete(category.id)
        }}
        onFocus={(event) => {
          if (event.target === event.currentTarget) setFocusedId(category.id)
        }}
        onKeyDown={handleKey}
        className="category-tree-item"
        data-added={addedId === category.id}
      >
        <CategoryTreeRow
          category={category}
          root={root}
          childCount={childCount}
          expanded={expanded}
          query={query}
          onToggle={toggle}
          onSelect={activate}
          onDelete={() => onDelete(category)}
          canDelete={canDelete}
          disabled={disabled}
        />
        {root && children.length > 0 && (expanded || Object.hasOwn(openBranches, category.id)) && (
          <ul
            role="group"
            className="category-tree-children"
            data-expanded={expanded}
            aria-hidden={!expanded}
            inert={!expanded}
          >
            {children.map((child) => renderItem(child, category))}
          </ul>
        )}
      </li>
    )
  }

  if (branches.length === 0)
    return (
      <p className="category-search-empty" role="status">
        {t('adminCategories.noMatches')}
      </p>
    )

  return (
    <ul role="tree" aria-label={t('adminCategories.tree')} className="category-tree">
      {branches.map((branch) => renderItem(branch.category, null, branch))}
    </ul>
  )
}
