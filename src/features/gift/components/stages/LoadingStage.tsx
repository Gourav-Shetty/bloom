// Stage 1: loading wreath spinner.
export default function LoadingStage() {
  return (
    <div className="stage-fade-target text-center space-y-6">
      <img
        src="/assets/wreath.png"
        alt="Wreath Spinner"
        className="w-40 h-40 md:w-48 md:h-48 mx-auto wreath-spin"
      />
      <div className="text-crimson font-mono tracking-[0.5em] text-sm font-semibold select-none">
        L O A D I N G
      </div>
    </div>
  )
}
