import { useEffect, useState } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'

import { signIn, signOut } from '@/features/auth/adminSession'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'auth.emailRequired')
    .max(254, 'auth.emailInvalid')
    .pipe(z.email({ error: 'auth.emailInvalid' })),
  password: z.string().refine((value) => value.trim() !== '', 'auth.passwordRequired'),
})

function returnPath(from) {
  if (typeof from !== 'string' || !from.startsWith('/')) return '/dashboard'

  let target
  try {
    target = new URL(from, window.location.origin)
  } catch {
    return '/dashboard'
  }
  if (
    target.origin !== window.location.origin ||
    target.pathname.startsWith('//') ||
    /^\/login\/?$/i.test(target.pathname)
  ) {
    return '/dashboard'
  }

  return `${target.pathname}${target.search}${target.hash}`
}

export default function LoginPage() {
  const { t } = useTranslation()
  const [errorMessage, setErrorMessage] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const forbidden = location.state?.forbidden === true

  useEffect(() => {
    if (forbidden) void signOut()
  }, [forbidden])

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(credentials) {
    setErrorMessage(null)
    try {
      await signIn(credentials)
      void navigate(returnPath(location.state?.from), { replace: true })
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, t, 'auth.signInError'))
    }
  }

  const feedback = errorMessage ?? (forbidden ? t('errors.FE_ADMIN_REQUIRED') : null)

  return (
    <Card className="border-border shadow-md">
      <CardHeader className="space-y-1">
        <CardTitle className="text-xl font-bold">{t('auth.signIn')}</CardTitle>
        <CardDescription>{t('auth.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {feedback && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle aria-hidden="true" className="size-4 shrink-0 mt-0.5" />
            <div className="flex-1 font-medium">{feedback}</div>
          </div>
        )}

        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">{t('auth.email')}</Label>
            <div className="relative">
              <Mail
                aria-hidden="true"
                className="absolute left-3 top-2.5 size-4 text-muted-foreground"
              />
              <Input
                id="email"
                type="email"
                className="pl-9"
                autoComplete="username"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...register('email')}
              />
            </div>
            {errors.email && (
              <p id="email-error" className="text-xs text-destructive">
                {t(errors.email.message)}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">{t('auth.password')}</Label>
            <div className="relative">
              <Lock
                aria-hidden="true"
                className="absolute left-3 top-2.5 size-4 text-muted-foreground"
              />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="pl-9 pr-10"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'password-error' : undefined}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" className="size-4" />
                ) : (
                  <Eye aria-hidden="true" className="size-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p id="password-error" className="text-xs text-destructive">
                {t(errors.password.message)}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full mt-2" disabled={isSubmitting}>
            {isSubmitting && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
            {t(isSubmitting ? 'auth.signingIn' : 'auth.signIn')}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
