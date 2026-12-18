import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Flower2, HeartCrack, Trash2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'

/** The jsonb payload of `get_manage_state`. */
interface ManageState {
  recipient_name: string
  created_at: string
  photos_count: number
}

type PageState =
  | { status: 'loading' }
  | { status: 'invalid' }
  | { status: 'ready'; gift: ManageState }
  | { status: 'deleted' }

/** Word the sender has to type before the destructive button unlocks. */
const CONFIRMATION_WORD = 'delete'

/** HTTP status carried by a failed `functions.invoke`, when there is one. */
function invokeStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object' || !('context' in error)) return null
  const context = (error as { context?: unknown }).context
  if (!context || typeof context !== 'object' || !('status' in context)) return null
  const status = (context as { status?: unknown }).status
  return typeof status === 'number' ? status : null
}

function revokeErrorMessage(error: unknown): string {
  switch (invokeStatus(error)) {
    case 403:
      return 'This link cannot delete this gift.'
    case 404:
      return 'This gift no longer exists.'
    default:
      return 'Could not delete the gift. Please try again.'
  }
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

/**
 * Sender-only management page reached from the private link issued at creation:
 * it shows a small gift summary and can permanently delete the gift and its
 * photos through the `revoke-gift` edge function.
 */
export function ManagePage() {
  const { giftId, token } = useParams()
  const [state, setState] = useState<PageState>({ status: 'loading' })
  const [confirmation, setConfirmation] = useState('')
  const [revoking, setRevoking] = useState(false)
  const [revokeError, setRevokeError] = useState('')

  const hasLink = Boolean(giftId && token)

  useEffect(() => {
    let cancelled = false

    if (!giftId || !token) return

    async function load() {
      try {
        const { data, error } = await supabase.rpc('get_manage_state', {
          p_gift_id: giftId,
          p_token: token,
        })
        if (cancelled) return
        if (error || !data) {
          setState({ status: 'invalid' })
          return
        }
        setState({ status: 'ready', gift: data as ManageState })
      } catch (err) {
        console.error('get_manage_state failed:', err)
        if (!cancelled) setState({ status: 'invalid' })
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [giftId, token])

  // A route without both params can never be a valid management link, so it is
  // reported as invalid without storing that in state from the effect.
  const pageState: PageState = hasLink ? state : { status: 'invalid' }

  const confirmed = confirmation.trim().toLowerCase() === CONFIRMATION_WORD

  const handleRevoke = async () => {
    if (!giftId || !token || !confirmed || revoking) return

    setRevoking(true)
    setRevokeError('')
    try {
      const { data, error } = await supabase.functions.invoke('revoke-gift', {
        body: { gift_id: giftId, token },
      })

      if (error) {
        setRevokeError(revokeErrorMessage(error))
        return
      }
      if ((data as { deleted?: boolean } | null)?.deleted === true) {
        setState({ status: 'deleted' })
      } else {
        setRevokeError('Could not delete the gift. Please try again.')
      }
    } catch (err) {
      console.error('revoke-gift failed:', err)
      setRevokeError('Could not delete the gift. Please check your connection and try again.')
    } finally {
      setRevoking(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream-light flex flex-col items-center justify-center px-4 py-12">
      <main className="w-full max-w-md bg-parchment rounded-xs shadow-2xl border border-tan/30 p-8 relative">
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-24 h-6 bg-rose-200/50 rotate-[-4deg] shadow-xs pointer-events-none" />

        <header className="text-center mb-8">
          <Flower2 className="w-8 h-8 text-crimson mx-auto mb-3" aria-hidden="true" />
          <h1 className="font-serif text-3xl text-crimson font-bold tracking-wide">Manage this gift</h1>
          <p className="text-stone-500 font-script text-lg mt-1">only you, the sender, can be here</p>
        </header>

        {pageState.status === 'loading' && (
          <p role="status" className="text-center text-stone-500 text-sm">
            Opening your management page…
          </p>
        )}

        {pageState.status === 'invalid' && (
          <div role="alert" className="text-center space-y-3">
            <HeartCrack className="w-10 h-10 text-stone-300 mx-auto" aria-hidden="true" />
            <p className="font-serif text-xl text-stone-700">This management link is invalid or has expired.</p>
            <p className="text-sm text-stone-500">
              Check that you copied the whole link, including both the gift id and the private token.
            </p>
          </div>
        )}

        {pageState.status === 'ready' && (
          <>
            <dl className="bg-white/70 border border-dashed border-[#D4A0A0]/50 rounded-xl divide-y divide-[#D4A0A0]/20 mb-8">
              <div className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="text-[11px] uppercase tracking-[0.18em] text-stone-400 font-semibold">Made for</dt>
                <dd className="font-serif text-lg text-stone-800">{pageState.gift.recipient_name}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="text-[11px] uppercase tracking-[0.18em] text-stone-400 font-semibold">Photos</dt>
                <dd className="text-stone-700 font-semibold">
                  {pageState.gift.photos_count} photo{pageState.gift.photos_count === 1 ? '' : 's'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 px-4 py-3">
                <dt className="text-[11px] uppercase tracking-[0.18em] text-stone-400 font-semibold">Created</dt>
                <dd className="text-stone-700 text-sm">{formatDate(pageState.gift.created_at)}</dd>
              </div>
            </dl>

            <section aria-labelledby="danger-heading" className="border-t-2 border-dashed border-[#D4A0A0]/40 pt-6">
              <h2 id="danger-heading" className="font-serif text-xl text-crimson mb-1">
                Danger zone
              </h2>
              <p className="text-sm text-stone-500 mb-4">
                Deleting removes the gift, its letter and its photos for good. The link will stop working.
              </p>

              <label htmlFor="confirm-delete" className="block text-sm font-semibold text-stone-700 mb-2">
                Type delete to confirm
              </label>
              <input
                id="confirm-delete"
                type="text"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className="w-full min-h-11 rounded-lg border border-[#D4A0A0]/60 bg-white px-3 text-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-crimson/40"
              />

              {revokeError && (
                <p role="alert" className="mt-3 text-sm text-crimson font-semibold">
                  {revokeError}
                </p>
              )}

              <button
                type="button"
                onClick={handleRevoke}
                disabled={!confirmed || revoking}
                className="mt-4 w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-crimson text-white px-5 py-3 text-sm font-semibold shadow-md transition-all hover:bg-crimson-dark active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                {revoking ? 'Deleting…' : 'Delete this gift forever'}
              </button>
            </section>
          </>
        )}

        {pageState.status === 'deleted' && (
          <div className="text-center space-y-3" role="status">
            <Flower2 className="w-10 h-10 text-sage mx-auto" aria-hidden="true" />
            <p className="font-serif text-xl text-stone-700">This gift has been deleted.</p>
            <p className="text-sm text-stone-500">Its letter and photos are gone. Nothing else to do here.</p>
          </div>
        )}
      </main>
    </div>
  )
}

export default ManagePage
