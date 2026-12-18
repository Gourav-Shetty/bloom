import { useState } from 'react'
import { Check, Copy, Sparkles } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

interface StepDoneProps {
  shareLink: string
  manageLink: string
  recipientName: string
  onRestart: () => void
}

type CopiedField = 'share' | 'manage'

// Step 7: the finished gift link, its QR code, the private manage link and a
// way to start over. Task 19 redesigns this screen; keep it functional here.
export default function StepDone({ shareLink, manageLink, recipientName, onRestart }: StepDoneProps) {
  const [copied, setCopied] = useState<CopiedField | null>(null)

  const markCopied = (field: CopiedField) => {
    setCopied(field)
    setTimeout(() => setCopied(null), 2000)
  }

  const fallbackCopyText = (text: string, field: CopiedField) => {
    try {
      const textArea = document.createElement('textarea')
      textArea.value = text
      textArea.style.top = '0'
      textArea.style.left = '0'
      textArea.style.position = 'fixed'
      document.body.appendChild(textArea)
      textArea.focus()
      textArea.select()
      const successful = document.execCommand('copy')
      document.body.removeChild(textArea)
      if (successful) {
        markCopied(field)
      } else {
        alert('Failed to copy link. Please manually copy: ' + text)
      }
    } catch (err) {
      console.error('Fallback copy failed: ', err)
      alert('Please manually copy the link: ' + text)
    }
  }

  const copyToClipboard = (text: string, field: CopiedField) => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text)
        .then(() => markCopied(field))
        .catch(err => {
          console.error('Clipboard copy failed: ', err)
          fallbackCopyText(text, field)
        })
    } else {
      fallbackCopyText(text, field)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center py-6 text-center space-y-6 animate-fade-in">
      <div className="w-16 h-16 bg-[#6B0F1A]/10 rounded-full flex items-center justify-center text-[#6B0F1A] animate-bounce">
        <Sparkles className="w-8 h-8" />
      </div>
      <div>
        <h2 className="text-2xl font-serif text-stone-800 font-bold">Your Memory Collage is Locked!</h2>
        <p className="text-stone-500 font-sans text-sm mt-1 max-w-sm">Share this unique link with {recipientName || 'her'} along with the secret 4-digit PIN.</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-[#D4A0A0]/30 shadow-inner">
        <QRCodeSVG value={shareLink} size={150} />
      </div>

      <div className="w-full max-w-md bg-white/70 border-2 border-dashed border-[#D4A0A0] rounded-xl p-2.5 flex items-center justify-between shadow-xs">
        <span className="text-xs text-stone-600 truncate pl-3 pr-2 font-mono font-semibold">{shareLink}</span>
        <button
          onClick={() => copyToClipboard(shareLink, 'share')}
          className="bg-[#6B0F1A] hover:bg-[#8B1A27] text-white px-4 py-2.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold shadow-md active:scale-95"
        >
          {copied === 'share' ? (
            <>
              <Check className="w-3.5 h-3.5" /> Copied
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" /> Copy Link
            </>
          )}
        </button>
      </div>

      {manageLink && (
        <div className="w-full max-w-md bg-white/70 border-2 border-dashed border-[#728C69]/50 rounded-xl p-2.5 flex items-center justify-between shadow-xs">
          <div className="min-w-0 pl-3 pr-2 text-left">
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#4B5E43] font-bold">Private manage link</div>
            <span className="text-xs text-stone-600 truncate block font-mono font-semibold">{manageLink}</span>
          </div>
          <button
            onClick={() => copyToClipboard(manageLink, 'manage')}
            className="bg-[#728C69] hover:bg-[#4B5E43] text-white px-4 py-2.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold shadow-md active:scale-95"
          >
            {copied === 'manage' ? (
              <>
                <Check className="w-3.5 h-3.5" /> Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> Copy
              </>
            )}
          </button>
        </div>
      )}

      {manageLink && (
        <p className="text-xs text-[#6B0F1A] font-semibold max-w-md">
          Save the manage link somewhere safe - it is the only way to delete this gift later.
        </p>
      )}

      <button
        onClick={onRestart}
        className="text-[#6B0F1A] hover:text-[#8B1A27] font-script text-xl underline mt-4"
      >
        Compose another memory
      </button>
    </div>
  )
}
