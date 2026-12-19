/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen } from '@testing-library/react'
import { axe } from 'jest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field, PaperCard, Stepper, StepTitle } from './index'

const SIX_STEPS = ['Names', 'Bouquet', 'Letter', 'Song', 'Photos', 'Theme']

/** Pretend the OS reports (or not) a reduced-motion preference. */
function stubReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? matches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  )
}

async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe(container)
  expect(results.violations).toEqual([])
}

/** WCAG relative luminance of a #rrggbb color. */
function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two #rrggbb colors. */
function contrastRatio(foreground: string, background: string): number {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Field', () => {
  it('associates its label and announces its error', () => {
    render(
      <Field id="recipient" label="Recipient" error="Tell me her name">
        <input id="recipient" />
      </Field>,
    )

    expect(screen.getByLabelText('Recipient')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Tell me her name')
    expect(screen.getByRole('alert')).toHaveAttribute('id', 'recipient-error')
  })

  it('shows the hint until an error takes its place', () => {
    const { rerender } = render(
      <Field id="pin" label="Secret PIN" hint="Four digits she'll remember">
        <input id="pin" />
      </Field>,
    )

    expect(screen.getByText("Four digits she'll remember")).toHaveAttribute('id', 'pin-hint')
    expect(screen.queryByRole('alert')).toBeNull()

    rerender(
      <Field id="pin" label="Secret PIN" hint="Four digits she'll remember" error="PIN must be 4 digits">
        <input id="pin" />
      </Field>,
    )

    expect(screen.queryByText("Four digits she'll remember")).toBeNull()
    expect(screen.getByRole('alert')).toHaveTextContent('PIN must be 4 digits')
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <Field id="recipient" label="Recipient" error="Tell me her name">
        <input id="recipient" aria-invalid="true" aria-describedby="recipient-error" />
      </Field>,
    )

    await expectNoAxeViolations(container)
  })
})

describe('Stepper', () => {
  it('marks the active step and keeps all labels in the DOM', () => {
    render(<Stepper steps={SIX_STEPS} current={2} />)

    expect(screen.getByText('Letter').closest('[aria-current="step"]')).not.toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(6)
  })

  it('collapses to a step count and progress bar below md', () => {
    render(<Stepper steps={SIX_STEPS} current={2} />)

    expect(screen.getByText('Step 3 of 6')).toBeInTheDocument()
    const bar = screen.getByRole('progressbar', { name: 'Step progress' })
    expect(bar).toHaveAttribute('aria-valuenow', '3')
    expect(bar).toHaveAttribute('aria-valuemax', '6')
  })

  it('only gives the active step aria-current', () => {
    render(<Stepper steps={SIX_STEPS} current={0} />)

    expect(screen.getByText('Names').closest('[aria-current]')).not.toBeNull()
    expect(screen.getByText('Bouquet').closest('[aria-current]')).toBeNull()
  })

  it('has no axe violations', async () => {
    const { container } = render(<Stepper steps={SIX_STEPS} current={2} />)

    await expectNoAxeViolations(container)
  })
})

describe('StepTitle', () => {
  it('renders the step numeral, serif title and subtitle', () => {
    render(<StepTitle step={3} title="Your letter." subtitle="Take your time. She'll read it more than once." />)

    expect(screen.getByText('03')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Your letter.' })).toBeInTheDocument()
    expect(screen.getByText("Take your time. She'll read it more than once.")).toBeInTheDocument()
  })

  it('rises into place by default', () => {
    const { container } = render(<StepTitle step={1} title="Her name." />)

    expect(container.firstElementChild).toHaveClass('atelier-rise')
  })

  it('rests when the reader prefers reduced motion', () => {
    stubReducedMotion(true)
    const { container } = render(<StepTitle step={1} title="Her name." />)

    expect(container.firstElementChild).not.toHaveClass('atelier-rise')
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <StepTitle step={1} title="Her name." subtitle="And the words only you two use." />,
    )

    await expectNoAxeViolations(container)
  })
})

describe('PaperCard', () => {
  it('renders its children on the atelier paper surface and merges a className', () => {
    render(
      <PaperCard className="max-w-xl">
        <p>Sealed with wax.</p>
      </PaperCard>,
    )

    const card = screen.getByText('Sealed with wax.').parentElement
    expect(card).toHaveClass('bg-atelier-paper', 'border-atelier-hairline', 'max-w-xl')
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <PaperCard>
        <p>Sealed with wax.</p>
      </PaperCard>,
    )

    await expectNoAxeViolations(container)
  })
})

describe('Atelier tokens', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8')

  it.each([
    '--color-atelier-paper',
    '--color-atelier-ink',
    '--color-atelier-ink-soft',
    '--color-atelier-ink-faint',
    '--color-atelier-hairline',
    '--color-atelier-hairline-strong',
    '--radius-atelier',
  ])('declares %s in @theme', (token) => {
    expect(css).toContain(token)
  })

  it('declares the dot-grid background utility', () => {
    expect(css).toMatch(/@utility\s+bg-atelier-dots/)
  })

  const tokenValue = (name: string): string => {
    const match = css.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`))
    if (!match) throw new Error(`${name} is not declared in index.css`)
    return match[1]
  }

  // axe cannot compute color contrast in jsdom, so the text tokens' AA
  // compliance on the paper background is checked here by the WCAG math.
  it.each([
    '--color-atelier-ink',
    '--color-atelier-ink-soft',
    '--color-atelier-ink-faint',
  ])('keeps %s readable on paper at WCAG AA (4.5:1)', (token) => {
    expect(
      contrastRatio(tokenValue(token), tokenValue('--color-atelier-paper')),
    ).toBeGreaterThanOrEqual(4.5)
  })
})
