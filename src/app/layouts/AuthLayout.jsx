import { ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'

export default function AuthLayout() {
  const { t } = useTranslation()

  return (
    <main className="min-h-screen bg-muted/40 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center size-12 rounded-xl bg-primary text-primary-foreground shadow-sm mb-2">
            <ShieldCheck aria-hidden="true" className="size-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground font-heading">
            {t('app.name')}
          </h1>
          <p className="text-sm text-muted-foreground">{t('app.tagline')}</p>
        </div>

        <Outlet />
      </div>
    </main>
  )
}
