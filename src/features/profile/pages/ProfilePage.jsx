import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useOutletContext } from 'react-router'

import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { meQueryKey, signOut } from '@/features/auth/adminSession'
import { resolveAvatarUrl } from '@/features/profile/avatarUrl'
import {
  createPasswordSchema,
  createProfileSchema,
} from '@/features/profile/schemas/profileSchemas'
import { formatDateTime } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { uploadAvatarImage } from '@/services/files/fileUploadService'
import { changeMyPassword, removeMyAvatar, updateMyProfile } from '@/services/users/profileService'

function initialsOf(name) {
  return (name ?? '')
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export default function ProfilePage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const queryClient = useQueryClient()
  const fileInputRef = useRef(null)
  const [notice, setNotice] = useState('')

  const profileSchema = useMemo(() => createProfileSchema(t), [t])
  const passwordSchema = useMemo(() => createPasswordSchema(t), [t])

  const saveMutation = useMutation({
    mutationFn: (values) => updateMyProfile(values),
    onSuccess: (updated) => {
      queryClient.setQueryData(meQueryKey, updated)
      setNotice(t('profile.saved'))
    },
  })

  const avatarMutation = useMutation({
    mutationFn: async (file) => {
      const { fileId } = await uploadAvatarImage(file)
      return updateMyProfile({
        fullName: profile.fullName,
        phone: profile.phone ?? '',
        address: profile.address ?? '',
        avatarFileId: fileId,
      })
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(meQueryKey, updated)
      setNotice(t('profile.avatarSaved'))
    },
  })

  const removeAvatarMutation = useMutation({
    mutationFn: () => removeMyAvatar({ fullName: profile.fullName }),
    onSuccess: (updated) => {
      queryClient.setQueryData(meQueryKey, updated)
      setNotice(t('profile.avatarRemoved'))
    },
  })

  const passwordMutation = useMutation({
    mutationFn: (values) => changeMyPassword(values),
    // Backend thu hồi mọi refresh token nên phải đăng nhập lại.
    onSuccess: () => void signOut(),
  })

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: profile?.fullName ?? '',
      phone: profile?.phone ?? '',
      address: profile?.address ?? '',
    },
  })

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    formState: { errors: passwordErrors },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  if (!profile) return null

  const avatarSrc = resolveAvatarUrl(profile.avatarUrl)
  const avatarBusy = avatarMutation.isPending || removeAvatarMutation.isPending
  const avatarError = avatarMutation.error ?? removeAvatarMutation.error

  function onPickAvatar(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setNotice('')
    removeAvatarMutation.reset()
    avatarMutation.mutate(file)
  }

  return (
    <section className="admin-page" aria-labelledby="admin-profile-heading">
      <PageHeader
        headingId="admin-profile-heading"
        title={t('profile.title')}
        description={t('profile.subtitle')}
      />

      {notice && (
        <div role="status" className="admin-alert admin-alert-success">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="admin-card space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar className="size-20 text-xl">
            <AvatarImage src={avatarSrc} alt={profile.fullName} />
            <AvatarFallback>{initialsOf(profile.fullName || profile.email)}</AvatarFallback>
          </Avatar>
          <div className="space-y-2">
            <p className="text-lg font-semibold">{profile.fullName || profile.email}</p>
            <p className="text-sm text-muted-foreground">{profile.email}</p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                aria-label={t('profile.avatarInput')}
                data-testid="avatar-input"
                onChange={onPickAvatar}
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
              >
                {avatarMutation.isPending && (
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                )}
                {t('profile.changeAvatar')}
              </Button>
              {profile.avatarUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={avatarBusy}
                  onClick={() => {
                    setNotice('')
                    avatarMutation.reset()
                    removeAvatarMutation.mutate()
                  }}
                >
                  {t('profile.removeAvatar')}
                </Button>
              )}
            </div>
            <p className="admin-field-hint">{t('profile.avatarHint')}</p>
          </div>
        </div>
        {avatarError && (
          <div role="alert" className="admin-alert admin-alert-error">
            {getApiErrorMessage(avatarError, t)}
          </div>
        )}
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">{t('profile.roles')}</dt>
            <dd className="font-medium">{(profile.roles ?? []).join(', ') || '—'}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('profile.status')}</dt>
            <dd className="font-medium">{profile.status}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('profile.createdAt')}</dt>
            <dd className="font-medium">
              {profile.createdAt ? formatDateTime(profile.createdAt, i18n.language) : '—'}
            </dd>
          </div>
        </dl>
      </div>

      <form
        className="admin-card space-y-4 p-5"
        noValidate
        onSubmit={handleSubmit((values) => {
          setNotice('')
          saveMutation.mutate(values)
        })}
      >
        <h2 className="admin-card-title">{t('profile.infoTitle')}</h2>

        <FormField id="profile-email" label={t('profile.email')} hint={t('profile.emailHint')}>
          <input
            id="profile-email"
            className="kn-input"
            value={profile.email ?? ''}
            readOnly
            disabled
          />
        </FormField>
        <FormField
          id="profile-fullName"
          label={t('profile.fullName')}
          error={errors.fullName?.message}
        >
          <input
            id="profile-fullName"
            className="kn-input"
            aria-invalid={Boolean(errors.fullName)}
            {...register('fullName')}
          />
        </FormField>
        <FormField id="profile-phone" label={t('profile.phone')} error={errors.phone?.message}>
          <input
            id="profile-phone"
            className="kn-input"
            inputMode="tel"
            placeholder="0912345678"
            aria-invalid={Boolean(errors.phone)}
            {...register('phone')}
          />
        </FormField>
        <FormField
          id="profile-address"
          label={t('profile.address')}
          error={errors.address?.message}
        >
          <textarea
            id="profile-address"
            rows={2}
            className="kn-input resize-y"
            aria-invalid={Boolean(errors.address)}
            {...register('address')}
          />
        </FormField>

        {saveMutation.error && (
          <div role="alert" className="admin-alert admin-alert-error">
            {getApiErrorMessage(saveMutation.error, t)}
          </div>
        )}
        <Button type="submit" disabled={!isDirty || saveMutation.isPending}>
          {saveMutation.isPending ? t('actions.submitting') : t('profile.save')}
        </Button>
      </form>

      <form
        className="admin-card space-y-4 p-5"
        noValidate
        onSubmit={handlePasswordSubmit((values) => {
          setNotice('')
          passwordMutation.mutate({
            currentPassword: values.currentPassword,
            newPassword: values.newPassword,
          })
        })}
      >
        <h2 className="admin-card-title">{t('profile.passwordTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('profile.passwordNote')}</p>

        <FormField
          id="profile-current-password"
          label={t('profile.currentPassword')}
          error={passwordErrors.currentPassword?.message}
        >
          <input
            id="profile-current-password"
            type="password"
            autoComplete="current-password"
            className="kn-input"
            {...registerPassword('currentPassword')}
          />
        </FormField>
        <FormField
          id="profile-new-password"
          label={t('profile.newPassword')}
          hint={t('profile.newPasswordHint')}
          error={passwordErrors.newPassword?.message}
        >
          <input
            id="profile-new-password"
            type="password"
            autoComplete="new-password"
            className="kn-input"
            {...registerPassword('newPassword')}
          />
        </FormField>
        <FormField
          id="profile-confirm-password"
          label={t('profile.confirmPassword')}
          error={passwordErrors.confirmPassword?.message}
        >
          <input
            id="profile-confirm-password"
            type="password"
            autoComplete="new-password"
            className="kn-input"
            {...registerPassword('confirmPassword')}
          />
        </FormField>

        {passwordMutation.error && (
          <div role="alert" className="admin-alert admin-alert-error">
            {getApiErrorMessage(passwordMutation.error, t)}
          </div>
        )}
        <Button type="submit" disabled={passwordMutation.isPending}>
          {passwordMutation.isPending ? t('actions.submitting') : t('profile.changePassword')}
        </Button>
      </form>
    </section>
  )
}
