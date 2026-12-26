import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, NavLink, useLocation, useOutletContext } from 'react-router'
import {
  LayoutDashboard,
  Users,
  Store,
  Package,
  Tags,
  CircleDollarSign,
  BadgeCheck,
  ShoppingBag,
  AlertTriangle,
  BanknoteArrowUp,
  TicketPercent,
  LogOut,
  Menu,
  X,
  Shield,
  ChevronRight,
  ChevronDown,
  Flag,
  History,
  Landmark,
} from 'lucide-react'

import { LanguageSwitcher } from '@/components/common/LanguageSwitcher'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { resolveAvatarUrl } from '@/features/profile/avatarUrl'
import { Button } from '@/components/ui/button'
import { signOut } from '@/features/auth/adminSession'
import { adminDisputeKeys } from '@/features/disputes/hooks/useAdminDisputes'
import { adminWithdrawalKeys } from '@/features/withdrawals/hooks/useAdminWithdrawals'
import { cn } from '@/lib/utils'
import { isDisputeReviewable } from '@/services/disputes/adminDisputeService'
import { USER_ROLE_FILTERS } from '@/services/users/adminUserService'

const NAV_GROUPS = [
  {
    id: 'overview',
    labelKey: null,
    items: [{ titleKey: 'nav.dashboard', href: '/dashboard', icon: LayoutDashboard }],
  },
  {
    id: 'catalog',
    labelKey: 'nav.groups.catalog',
    items: [
      {
        titleKey: 'nav.users',
        href: '/users',
        permission: 'USER_STORE_MANAGE',
        icon: Users,
        // Menu con theo vai trò: bấm vào sẽ mở /users?role=...
        children: [
          { titleKey: 'users.roleMenu.all', role: '' },
          ...USER_ROLE_FILTERS.map((role) => ({
            titleKey: `users.roles.${role}`,
            role,
          })),
        ],
      },
      { titleKey: 'nav.stores', href: '/stores', icon: Store, permission: 'USER_STORE_MANAGE' },
      { titleKey: 'nav.products', href: '/products', icon: Package },
      {
        titleKey: 'moderation.reports.title',
        href: '/product-reports',
        icon: Flag,
        permission: 'PRODUCT_MODERATE',
      },
      { titleKey: 'adminCategories.title', href: '/categories', icon: Tags },
      {
        titleKey: 'nav.referencePrices',
        href: '/reference-prices',
        icon: CircleDollarSign,
        permission: 'ADMIN_PORTAL_ACCESS',
      },
      {
        titleKey: 'nav.appraisers',
        href: '/appraisers',
        icon: BadgeCheck,
        permission: 'APPRAISER_APPROVE',
        badgeKey: 'appraisers',
      },
    ],
  },
  {
    id: 'operations',
    labelKey: 'nav.groups.operations',
    items: [
      { titleKey: 'nav.orders', href: '/orders', icon: ShoppingBag, badgeKey: 'orders' },
      {
        titleKey: 'nav.disputes',
        href: '/disputes',
        permission: 'DISPUTE_ADJUDICATE',
        icon: AlertTriangle,
        badgeKey: 'disputes',
        badgeTone: 'urgent',
      },
      {
        titleKey: 'moderation.audit.title',
        href: '/audit',
        icon: History,
        permission: 'ADMIN_PORTAL_ACCESS',
      },
    ],
  },
  {
    id: 'finance',
    labelKey: 'nav.groups.finance',
    items: [
      {
        titleKey: 'nav.withdrawals',
        href: '/withdrawals',
        permission: 'ADMIN_PORTAL_ACCESS',
        icon: BanknoteArrowUp,
        badgeKey: 'withdrawals',
        badgeTone: 'urgent',
      },
      {
        titleKey: 'nav.settlements',
        href: '/settlements',
        permission: 'ADMIN_PORTAL_ACCESS',
        icon: Landmark,
      },
      {
        titleKey: 'nav.vouchers',
        href: '/vouchers',
        icon: TicketPercent,
        permission: 'VOUCHER_SYSTEM_MANAGE',
      },
    ],
  },
]

function BrandMark() {
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="size-4.5"
        stroke="currentColor"
        strokeWidth="2.2"
      >
        <path d="M4 19V6.5L12 13l8-6.5V19" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

export default function AdminLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [usersMenuOpen, setUsersMenuOpen] = useState(() =>
    typeof window === 'undefined' ? true : window.location.pathname.startsWith('/users'),
  )
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )
  const { t } = useTranslation()
  const user = useOutletContext()
  const location = useLocation()

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  // Passively observe cached queue counters already fetched by Dashboard or list pages (zero extra HTTP calls).
  const cachedConfirmedOrders = useQuery({
    queryKey: [
      'admin',
      'orders',
      user?.id,
      'list',
      { page: 1, size: 1, status: 'CONFIRMED', keyword: undefined, from: undefined, to: undefined },
    ],
    queryFn: () => null,
    enabled: false,
  })
  const cachedPendingAppraisers = useQuery({
    queryKey: ['admin', 'appraisers', user?.id, 'list', { page: 1, size: 1, status: 'PENDING' }],
    queryFn: () => null,
    enabled: false,
  })
  const cachedDisputes = useQuery({
    queryKey: adminDisputeKeys.list(),
    queryFn: () => null,
    enabled: false,
  })
  const cachedWithdrawals = useQuery({
    queryKey: adminWithdrawalKeys.list(),
    queryFn: () => null,
    enabled: false,
  })

  const queueCounts = {
    orders: Number.isInteger(cachedConfirmedOrders.data?.totalElements)
      ? cachedConfirmedOrders.data.totalElements
      : 0,
    appraisers: Number.isInteger(cachedPendingAppraisers.data?.totalElements)
      ? cachedPendingAppraisers.data.totalElements
      : 0,
    disputes: Array.isArray(cachedDisputes.data)
      ? cachedDisputes.data.filter((item) => isDisputeReviewable(item?.status)).length
      : 0,
    withdrawals: Array.isArray(cachedWithdrawals.data)
      ? cachedWithdrawals.data.filter((item) => item?.status === 'REQUESTED').length
      : 0,
  }

  const navGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.permission || user?.permissions?.includes(item.permission),
    ),
  })).filter((group) => group.items.length > 0)

  const navItems = navGroups.flatMap((group) => group.items)

  const handleLogout = () => void signOut()

  const currentNav = navItems.find((item) => location.pathname.startsWith(item.href)) || {
    titleKey: location.pathname.startsWith('/profile') ? 'profile.title' : 'nav.portal',
  }

  const displayName = user?.fullName || user?.email || t('nav.adminRoot')
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const activeRole = new URLSearchParams(location.search).get('role') ?? ''
  function renderUsersMenu(item, onNavigate, idPrefix) {
    const Icon = item.icon
    const onUsersPage = location.pathname.startsWith(item.href)
    const submenuId = `${idPrefix}-users-submenu`

    return (
      <div key={item.href}>
        <div
          className={cn(
            'flex h-9 items-center rounded-lg text-sm font-medium transition-colors duration-150',
            onUsersPage
              ? 'text-foreground'
              : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
          )}
        >
          <button
            type="button"
            aria-expanded={usersMenuOpen}
            aria-controls={submenuId}
            onClick={() => setUsersMenuOpen((open) => !open)}
            className={cn(
              'flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium transition-colors duration-150',
              onUsersPage
                ? 'text-foreground'
                : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
            )}
          >
            <Icon aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{t(item.titleKey)}</span>
            {usersMenuOpen ? (
              <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
            ) : (
              <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
            )}
          </button>
        </div>

        {usersMenuOpen && (
          <ul id={submenuId} className="mt-0.5 ml-5 space-y-0.5 border-l border-border pl-2">
            {item.children.map((child) => {
              const isActive =
                onUsersPage && location.pathname === item.href && activeRole === child.role

              return (
                <li key={child.role || 'all'}>
                  <NavLink
                    to={child.role ? `${item.href}?role=${child.role}` : item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex h-8 items-center rounded-md px-3 text-sm transition-colors duration-150',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
                    )}
                  >
                    {t(child.titleKey)}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    )
  }
  function renderNavGroups(onNavigate, idPrefix = 'desktop') {
    return navGroups.map((group, groupIndex) => (
      <div key={group.id} className={groupIndex > 0 ? 'mt-5' : undefined}>
        {group.labelKey && (
          <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
            {t(group.labelKey)}
          </p>
        )}
        <div className="space-y-0.5">
          {group.items.map((item) => {
            if (item.children) return renderUsersMenu(item, onNavigate, idPrefix)
            const Icon = item.icon
            const badgeCount = item.badgeKey ? queueCounts[item.badgeKey] : 0
            return (
              <NavLink
                key={item.href}
                to={item.href}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{t(item.titleKey)}</span>
                    {badgeCount > 0 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
                          isActive
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : item.badgeTone === 'urgent'
                              ? 'bg-warning/15 text-warning'
                              : 'bg-surface-subtle text-foreground',
                        )}
                      >
                        {badgeCount > 99 ? '99+' : badgeCount}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      </div>
    ))
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 z-30 hidden border-r border-border bg-sidebar lg:flex lg:w-64 lg:flex-col">
        <div className="flex h-16 items-center gap-3 border-b border-border px-5">
          <BrandMark />
          <div className="flex min-w-0 flex-col">
            <span className="font-heading text-base leading-tight font-semibold text-foreground">
              Moldy Market
            </span>
            <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
              <Shield aria-hidden="true" className="size-3 shrink-0 text-success" />
              <span className="truncate">{t('nav.workspace')}</span>
            </span>
          </div>
        </div>

        <nav aria-label={t('nav.ariaLabel')} className="flex-1 overflow-y-auto px-3 py-4">
          {renderNavGroups(() => setMobileMenuOpen(false), 'mobile')}
        </nav>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-sidebar p-4">
          <Link
            to="/profile"
            aria-label={t('profile.open')}
            className="flex min-w-0 items-center gap-3 rounded-md hover:opacity-80"
          >
            <Avatar className="size-9 shrink-0 bg-surface-subtle text-xs font-medium text-foreground">
              <AvatarImage src={resolveAvatarUrl(user?.avatarUrl)} alt="" />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col">
              <p className="truncate text-xs font-medium text-foreground">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
          </Link>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleLogout}
            aria-label={t('auth.signOut')}
            className="shrink-0 text-muted-foreground hover:text-destructive"
          >
            <LogOut aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('nav.ariaLabel')}
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-foreground/30 backdrop-blur-[2px] transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative flex w-full max-w-xs flex-1 flex-col border-r border-border bg-sidebar shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <BrandMark />
                <div className="flex min-w-0 flex-col">
                  <span className="font-heading text-base leading-tight font-semibold text-foreground">
                    Moldy Market
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {t('nav.workspace')}
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('actions.close')}
                onClick={() => setMobileMenuOpen(false)}
              >
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>

            <nav aria-label={t('nav.ariaLabel')} className="flex-1 overflow-y-auto px-3 py-4">
              {renderNavGroups(() => setMobileMenuOpen(false))}
            </nav>

            <div className="space-y-3 border-t border-border p-4">
              <Link
                onClick={() => setMobileMenuOpen(false)}
                to="/profile"
                aria-label={t('profile.open')}
                className="flex min-w-0 items-center gap-3 rounded-md hover:opacity-80"
              >
                <Avatar className="size-9 shrink-0 bg-surface-subtle text-xs font-medium text-foreground">
                  <AvatarImage src={resolveAvatarUrl(user?.avatarUrl)} alt="" />
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-col">
                  <p className="truncate text-xs font-medium text-foreground">{displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </Link>
              <Button
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2 text-destructive"
                onClick={handleLogout}
              >
                <LogOut aria-hidden="true" className="size-4" /> {t('auth.signOut')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 h-16 border-b border-border bg-card/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                variant="ghost"
                size="icon-sm"
                className="shrink-0 lg:hidden"
                aria-label={t('nav.openMenu')}
                onClick={() => setMobileMenuOpen(true)}
              >
                <Menu aria-hidden="true" className="size-5" />
              </Button>
              <nav
                aria-label={t('nav.breadcrumb')}
                className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground"
              >
                <span className="shrink-0">{t('nav.adminRoot')}</span>
                <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
                <span className="truncate font-medium text-foreground">
                  {t(currentNav.titleKey)}
                </span>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <LanguageSwitcher />
              <span
                className={cn(
                  'hidden items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium sm:inline-flex',
                  isOnline
                    ? 'border-success/25 bg-success/10 text-success'
                    : 'border-warning/30 bg-warning/10 text-warning',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-1.5 rounded-full',
                    isOnline ? 'bg-success motion-safe:animate-pulse' : 'bg-warning',
                  )}
                />
                {t(isOnline ? 'nav.liveGateway' : 'nav.reconnecting')}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet context={user} />
        </main>
      </div>
    </div>
  )
}
