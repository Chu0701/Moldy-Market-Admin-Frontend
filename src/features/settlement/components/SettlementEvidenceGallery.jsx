
import { FileText, ImageOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { normalizeMediaUrl } from '@/services/api/mediaUrl'

export function SettlementEvidenceGallery({ evidence }) {
  const { t } = useTranslation()
  const media = evidence?.media ?? []

  return (
    <section className="admin-card">
      <h2 className="admin-card-title">
        {t('settlements.detail.evidenceTitle')}
      </h2>

      {evidence?.note && (
        <p className="mt-3 text-sm text-muted-foreground">
          {evidence.note}
        </p>
      )}

      {media.length === 0 ? (
        <div className="admin-feedback-box admin-feedback-empty mt-4 py-8">
          <ImageOff
            aria-hidden="true"
            className="size-6 text-muted-foreground"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {t('settlements.detail.noEvidence')}
          </p>
        </div>
      ) : (
        <div className="admin-evidence-grid mt-4">
          {media.map((item) => {
            const url = normalizeMediaUrl(item.viewUrl)
            const isImage = item.contentType?.startsWith('image/')

            if (!url) {
              return (
                <div
                  key={item.id}
                  className="admin-evidence-thumb flex flex-col items-center justify-center gap-2 p-3"
                >
                  <ImageOff className="size-5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">
                    {t('settlements.detail.fileUnavailable')}
                  </span>
                </div>
              )
            }

            if (isImage) {
              return (
                <a
                  key={item.id}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-evidence-thumb"
                  title={item.fileName}
                >
                  <img
                    src={url}
                    alt={item.fileName || t('settlements.detail.evidenceImage')}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </a>
              )
            }

            return (
              <a
                key={item.id}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-24 items-center gap-3 rounded-lg border border-border p-3 text-sm hover:bg-surface-subtle"
              >
                <FileText className="size-6 shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-all">
                  {item.fileName || 'Evidence.pdf'}
                </span>
              </a>
            )
          })}
        </div>
      )}
    </section>
  )
}
