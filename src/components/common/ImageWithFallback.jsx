import { useState } from 'react'
import { Package } from 'lucide-react'

/**
 * Thumbnail image with a clean neutral fallback placeholder when URL is missing or fails to load.
 * @param {{ src?: string | null, alt: string }} props
 */
export function ImageWithFallback({ src, alt }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const trimmedSrc = typeof src === 'string' ? src.trim() : ''
  const showImage = Boolean(trimmedSrc) && failedSrc !== trimmedSrc

  return (
    <div className="admin-thumb">
      {showImage ? (
        <img
          src={trimmedSrc}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(trimmedSrc)}
          className="size-full object-cover"
        />
      ) : (
        <div className="admin-thumb-fallback" aria-hidden="true">
          <Package className="size-4 opacity-70" />
        </div>
      )}
    </div>
  )
}
