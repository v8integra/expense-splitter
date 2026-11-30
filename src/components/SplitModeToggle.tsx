import type { Split } from '../lib/types.ts'

type Mode = Split['mode']

const MODES: { mode: Mode; label: string }[] = [
  { mode: 'equal', label: 'Equal' },
  { mode: 'exact', label: 'Exact amounts' },
  { mode: 'percent', label: 'Percentages' },
]

type Props = { mode: Mode; onChange: (mode: Mode) => void }

/** Equal / Exact amounts / Percentages, as radio buttons styled like a switch. */
export default function SplitModeToggle({ mode, onChange }: Props) {
  return (
    <fieldset className="segmented">
      <legend>How to split</legend>
      <div className="segmented-options">
        {MODES.map((option) => (
          <label key={option.mode} className={option.mode === mode ? 'is-selected' : undefined}>
            <input
              type="radio"
              name="split-mode"
              value={option.mode}
              checked={option.mode === mode}
              onChange={() => onChange(option.mode)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
