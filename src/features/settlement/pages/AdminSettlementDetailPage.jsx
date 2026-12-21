
import { useState } from 'react'
import { ArrowLeft, CheckCircle2, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { CopyableId } from '@/components/common/CopyableId'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { Button } from '@/components/ui/button'

import { SettlementEvidenceGallery } from '@/features/settlement/components/SettlementEvidenceGallery'
import { SettlementEvidenceUpload } from '../components/SettlementEvidenceUpload.jsx'

import {
  useCompleteBankTransfer,
  useSettlementDetail,
} from '@/features/settlement/hooks/useAdminSettlements'

import { uploadTransferEvidence } from '@/services/files/fileUploadService'
import { formatDateTime } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

function formatVnd(amount) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount ?? 0)
}

function DetailRow({ label, children }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className="font-medium">{children ?? '—'}</dd>
    </div>
  )
}

export function AdminSettlementDetailPage() {
  const { orderId } = useParams()
  const { search } = useLocation()
  const { t, i18n } = useTranslation()

  const [isUploading, setIsUploading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [uploadError, setUploadError] = useState(null)

  const {
    data,
    isPending,
    isFetching,
    isError,
    error,
    refetch,
  } = useSettlementDetail(orderId)

  const completeMutation = useCompleteBankTransfer()

  const settlement = data?.settlement
  const evidence = data?.evidence

  async function handleComplete({ files, note }) {
    setSuccessMessage('')
    setUploadError(null)
    setIsUploading(true)

    try {
      // Upload each file and collect the returned file IDs.
      const uploadedFiles = []

      for (const file of files) {
        const result = await uploadTransferEvidence(file)
        uploadedFiles.push(result.fileId)
      }

      await completeMutation.mutateAsync({
        orderId,
        payload: {
          fileIds: uploadedFiles,
          note,
        },
      })

      setSuccessMessage(t('settlements.detail.completeSuccess'))
    } catch (uploadOrSubmitError) {
      setUploadError(uploadOrSubmitError)
    } finally {
      setIsUploading(false)
    }
  }

  if (error?.status === 403) {
    return <ForbiddenState />
  }

  if (isPending) {
    return (
      <section className="admin-page" aria-busy="true">
        <div className="skeleton-shimmer h-8 w-56 rounded" />
        <div className="admin-detail-grid">
          <div className="skeleton-shimmer h-72 rounded-lg lg:col-span-2" />
          <div className="skeleton-shimmer h-72 rounded-lg" />
        </div>
      </section>
    )
  }

  if (isError || !settlement) {
    return (
      <section className="admin-page">
        <Button asChild variant="ghost" size="sm">
          <Link to={{ pathname: '/settlements', search }}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('settlements.detail.backToList')}
          </Link>
        </Button>

        <ErrorState
          title={t('settlements.detail.loadError')}
          description={getApiErrorMessage(error, t)}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      </section>
    )
  }

  const canComplete = settlement.state === 'PENDING_BANK_TRANSFER'

  return (
    <section className="admin-page" aria-labelledby="settlement-detail-heading">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to={{ pathname: '/settlements', search }}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t('settlements.detail.backToList')}
          </Link>
        </Button>

        <PageHeader
          headingId="settlement-detail-heading"
          title={t('settlements.detail.title')}
          description={settlement.orderCode}
          actions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={`size-3.5 ${isFetching ? 'animate-spin' : ''}`}
              />
              {t('actions.refresh')}
            </Button>
          }
        />
      </div>

      {successMessage && (
        <div role="status" className="admin-alert admin-alert-success">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="admin-detail-grid">
        <div className="admin-detail-main space-y-4">
          <section className="admin-card">
            <h2 className="admin-card-title">
              {t('settlements.detail.infoTitle')}
            </h2>

            <dl className="admin-dl mt-4">
              <DetailRow label={t('settlements.detail.orderId')}>
                <CopyableId value={settlement.orderId} truncate={false} />
              </DetailRow>

              <DetailRow label={t('settlements.detail.orderCode')}>
                {settlement.orderCode}
              </DetailRow>

              <DetailRow label={t('settlements.detail.sellerId')}>
                <CopyableId value={settlement.sellerId} truncate={false} />
              </DetailRow>

              <DetailRow label={t('settlements.detail.state')}>
                {t(`settlements.states.${settlement.state}`, {
                  defaultValue: settlement.state,
                })}
              </DetailRow>

              <DetailRow label={t('settlements.detail.buyerPaidAmount')}>
                {formatVnd(settlement.buyerPaidAmount)}
              </DetailRow>

              <DetailRow label={t('settlements.detail.sellerPayoutAmount')}>
                {formatVnd(settlement.sellerPayoutAmount)}
              </DetailRow>

              <DetailRow label={t('settlements.detail.requestedAt')}>
                {formatDateTime(
                  settlement.settlementRequestedAt,
                  i18n.language,
                )}
              </DetailRow>

              <DetailRow label={t('settlements.detail.returnDeadline')}>
                {formatDateTime(settlement.returnDeadline, i18n.language)}
              </DetailRow>

              <DetailRow label={t('settlements.detail.settledAt')}>
                {formatDateTime(settlement.settledAt, i18n.language)}
              </DetailRow>
            </dl>
          </section>

          <section className="admin-card">
            <h2 className="admin-card-title">
              {t('settlements.detail.bankInfoTitle')}
            </h2>

            <dl className="admin-dl mt-4">
              <DetailRow label={t('settlements.detail.bankName')}>
                {settlement.bankName}
              </DetailRow>

              <DetailRow label={t('settlements.detail.accountNumber')}>
                {settlement.bankAccountNumber}
              </DetailRow>

              <DetailRow label={t('settlements.detail.accountHolder')}>
                {settlement.accountHolderName}
              </DetailRow>
            </dl>
          </section>

          <SettlementEvidenceGallery evidence={evidence} />
        </div>

        <div className="admin-detail-side">
          {canComplete ? (
            <SettlementEvidenceUpload
              onSubmit={handleComplete}
              isSubmitting={isUploading || completeMutation.isPending}
              submitError={uploadError || completeMutation.error}
            />
          ) : (
            <section className="admin-card">
              <h2 className="admin-card-title">
                {t('settlements.detail.completedTitle')}
              </h2>
              <p className="mt-3 text-sm text-muted-foreground">
                {t('settlements.detail.notPending')}
              </p>
            </section>
          )}
        </div>
      </div>
    </section>
  )
}
