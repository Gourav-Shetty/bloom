import { useState } from 'react'
import { Check, Copy, Sparkles } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

interface StepDoneProps {
  shareLink: string
  recipientName: string
  onRestart: () => void
}

// Step 7: the finished gift link, its QR code and a way to start over.
export default function StepDone({ shareLink, recipientName, onRestart }: StepDoneProps) {
  const [copied, setCopied] = useState(false)

  const fallbackCopyText = (text: string) => {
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
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } else {
        alert('Failed to copy link. Please manually copy: ' + text)
      }
    } catch (err) {
      console.error('Fallback copy failed: ', err)
      alert('Please manually copy the link: ' + text)
    }
  }

  const copyToClipboard = () => {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(shareLink)
        .then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        })
        .catch(err => {
          console.error('Clipboard copy failed: ', err)
          fallbackCopyText(shareLink)
        })
    } else {
      fallbackCopyText(shareLink)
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

      <div className="w-full max-w-md bg-white/70 border-2 border-dashed border-[#D4A0A0] rounded-xl p-2.5 flex items-center justify-between shadow-sm">
        <span className="text-xs text-stone-600 truncate pl-3 pr-2 font-mono font-semibold">{shareLink}</span>
        <button
          onClick={copyToClipboard}
          className="bg-[#6B0F1A] hover:bg-[#8B1A27] text-white px-4 py-2.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-semibold shadow-md active:scale-95"
        >
          {copied ? (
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

      <button
        onClick={onRestart}
        className="text-[#6B0F1A] hover:text-[#8B1A27] font-script text-xl underline mt-4"
      >
        Compose another memory
      </button>
    </div>
  )
}
