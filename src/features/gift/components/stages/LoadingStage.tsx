// Stage 1: loading wreath spinner.
export default function LoadingStage() {
  return (
    <div role="status" className="stage-fade-target space-y-6 text-center">
      <img
        src="/assets/wreath.png"
        alt=""
        aria-hidden="true"
        className="wreath-spin mx-auto h-40 w-40 md:h-48 md:w-48"
      />
      <p className="font-sans text-caption font-semibold uppercase tracking-[0.4em] text-crimson">
        Loading your gift…
      </p>
    </div>
  )
}
