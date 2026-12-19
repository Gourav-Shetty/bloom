import { useEffect, useRef, useState } from 'react'
import { Check, Copy, TriangleAlert } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

interface StepDoneProps {
  shareLink: string
  manageLink: string
  recipientName: string
  onRestart: () => void
}

type CopiedField = 'share' | 'manage'

const COPY_CHIP =
  'flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 font-sans text-[0.625rem] font-semibold tracking-[0.14em] text-atelier-paper uppercase transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson'

const LINK_PILL =
  'flex items-center justify-between gap-2 rounded-full border border-atelier-hairline bg-atelier-paper py-1.5 pr-1.5 pl-4'

// The success screen: the sealed gift link with its QR, the private manage
// link framed as the save-it warning, and a way to start over.
export default function StepDone({ shareLink, manageLink, recipientName, onRestart }: StepDoneProps) {
  const [copied, setCopied] = useState<CopiedField | null>(null)
  const [copyError, setCopyError] = useState<string | null>(null)
  // One timer for both buttons: a new copy clears the old countdown instead
  // of letting it switch off the new feedback early.
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    },
    [],
  )

  const markCopied = (field: CopiedField) => {
    if (copyTimer.current) clearTimeout(copyTimer.current)
    setCopyError(null)
    setCopied(field)
    copyTimer.current = setTimeout(() => setCopied(null), 2000)
  }

  const markCopyFailed = () => {
    setCopied(null)
    setCopyError('Could not copy automatically. Select the link and copy it manually.')
  }

  const fallbackCopyText = (text: string, field: CopiedField) => {
    const textArea = document.createElement('textarea')
    try {
      textArea.value = text
      textArea.style.top = '0'
      textArea.style.left = '0'
      textArea.style.position = 'fixed'
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      if (document.execCommand('copy')) {
        markCopied(field)
      } else {
        markCopyFailed()
      }
    } catch {
      markCopyFailed()
    } finally {
      // The throw path used to leave the helper textarea in the page.
      if (textArea.parentNode) textArea.parentNode.removeChild(textArea)
    }
  }

  const copyToClipboard = (text: string, field: CopiedField) => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard
        .writeText(text)
        .then(() => markCopied(field))
        .catch(() => fallbackCopyText(text, field))
    } else {
      fallbackCopyText(text, field)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center text-center">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="font-serif text-h1 text-atelier-ink focus:outline-hidden"
      >
        It&apos;s sealed.
      </h2>
      <p className="mt-1 font-script text-2xl text-crimson">
        a little world, locked for {recipientName || 'her'}
      </p>

      <figure className="mt-8 flex flex-col items-center">
        <div className="rounded-atelier border border-atelier-hairline bg-atelier-paper p-4">
          <QRCodeSVG value={shareLink} size={132} title="QR code for the gift link" />
        </div>
        <figcaption className="mt-2 font-sans text-caption text-atelier-ink-faint">
          Scan to open the gift
        </figcaption>
      </figure>

      <p className="mt-6 font-sans text-caption text-atelier-ink-soft">
        Share this link with {recipientName || 'her'} along with the secret 4-digit PIN.
      </p>

      <div className={`${LINK_PILL} mt-2 w-full`}>
        <span className="min-w-0 truncate font-mono text-caption text-atelier-ink-soft">
          {shareLink}
        </span>
        <button
          type="button"
          onClick={() => copyToClipboard(shareLink, 'share')}
          className={`${COPY_CHIP} bg-crimson hover:bg-crimson-dark`}
        >
          {copied === 'share' ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy gift link
            </>
          )}
        </button>
      </div>

      {manageLink && (
        <section
          aria-labelledby="manage-heading"
          className="mt-6 w-full rounded-atelier border border-dashed border-crimson/30 bg-atelier-paper p-4 text-left"
        >
          <h3
            id="manage-heading"
            className="flex items-center gap-1.5 font-sans text-caption font-semibold text-crimson"
          >
            <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Save this management link.
          </h3>
          <p className="mt-1 font-sans text-caption leading-relaxed text-atelier-ink-soft">
            It is the only way to delete the gift and her photos later.
          </p>
          <div className={`${LINK_PILL} mt-3 border-crimson/20`}>
            <span className="min-w-0 truncate font-mono text-caption text-atelier-ink-soft">
              {manageLink}
            </span>
            <button
              type="button"
              onClick={() => copyToClipboard(manageLink, 'manage')}
              className={`${COPY_CHIP} bg-crimson/80 hover:bg-crimson`}
            >
              {copied === 'manage' ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy manage link
                </>
              )}
            </button>
          </div>
        </section>
      )}

      <p role="status" className="sr-only">
        {copied ? 'Link copied to clipboard.' : ''}
      </p>
      {copyError && (
        <p
          role="alert"
          className="mt-4 w-full rounded-atelier border border-red-300 bg-red-50/70 px-4 py-3 font-sans text-xs text-red-800"
        >
          {copyError}
        </p>
      )}

      <button
        type="button"
        onClick={onRestart}
        className="mt-10 flex min-h-11 items-center font-sans text-[0.6875rem] font-medium tracking-[0.18em] text-atelier-ink-soft uppercase transition-colors hover:text-crimson focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
      >
        Compose another
      </button>
    </div>
  )
}
