import { useEffect, useRef, useState } from 'react'
import { Check, Copy, KeyRound, Sparkles, TriangleAlert } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

interface StepDoneProps {
  shareLink: string
  manageLink: string
  recipientName: string
  onRestart: () => void
}

type CopiedField = 'share' | 'manage'

const COPY_BUTTON =
  'flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-white shadow-md transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson'

// Step 7: the finished gift link, its QR code, the private manage link and a
// way to start over.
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
    <div className="flex flex-col items-center justify-center py-6 text-center space-y-6 animate-fade-in">
      <div
        aria-hidden="true"
        className="w-16 h-16 bg-[#6B0F1A]/10 rounded-full flex items-center justify-center text-[#6B0F1A]"
      >
        <Sparkles className="w-8 h-8" />
      </div>

      <div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-serif text-stone-800 font-bold focus:outline-hidden"
        >
          Your Memory Collage is Locked!
        </h2>
        <p className="text-stone-500 font-sans text-sm mt-1 max-w-sm">
          Share this link with {recipientName || 'her'} along with the secret 4-digit PIN.
        </p>
      </div>

      <figure className="flex flex-col items-center">
        <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-[#D4A0A0]/30 shadow-inner">
          <QRCodeSVG value={shareLink} size={150} title="QR code for the gift link" />
        </div>
        <figcaption className="mt-2 text-xs text-stone-500">Scan to open the gift</figcaption>
      </figure>

      <div className="w-full max-w-md bg-white/70 border-2 border-dashed border-[#D4A0A0] rounded-xl p-3 flex items-center justify-between gap-2 shadow-xs">
        <span className="text-xs text-stone-600 truncate pl-1 font-mono font-semibold">
          {shareLink}
        </span>
        <button
          type="button"
          onClick={() => copyToClipboard(shareLink, 'share')}
          className={`${COPY_BUTTON} shrink-0 bg-[#6B0F1A] hover:bg-[#8B1A27]`}
        >
          {copied === 'share' ? (
            <>
              <Check className="w-3.5 h-3.5" aria-hidden="true" /> Copied
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy gift link
            </>
          )}
        </button>
      </div>

      {manageLink && (
        <section
          aria-labelledby="manage-heading"
          className="w-full max-w-md bg-white/70 border-2 border-dashed border-[#728C69]/50 rounded-xl p-4 text-left shadow-xs"
        >
          <h3
            id="manage-heading"
            className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#4B5E43] font-bold"
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" /> Private manage link
          </h3>
          <p className="mt-2 break-all font-mono text-xs font-semibold text-stone-600">
            {manageLink}
          </p>
          <p className="mt-2 flex items-start gap-1.5 text-xs font-semibold text-[#6B0F1A]">
            <TriangleAlert className="mt-0.5 w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Save this link now - it is the only way to delete this gift later.
          </p>
          <button
            type="button"
            onClick={() => copyToClipboard(manageLink, 'manage')}
            className={`${COPY_BUTTON} mt-3 w-full bg-[#728C69] hover:bg-[#4B5E43]`}
          >
            {copied === 'manage' ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" /> Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy manage link
              </>
            )}
          </button>
        </section>
      )}

      <p role="status" className="sr-only">
        {copied ? 'Link copied to clipboard.' : ''}
      </p>
      {copyError && (
        <p
          role="alert"
          className="max-w-md rounded-lg border border-red-300 bg-red-50/70 px-4 py-3 font-sans text-xs text-red-800"
        >
          {copyError}
        </p>
      )}

      <button
        type="button"
        onClick={onRestart}
        className="min-h-11 text-[#6B0F1A] hover:text-[#8B1A27] font-script text-xl underline mt-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson"
      >
        Compose another memory
      </button>
    </div>
  )
}
