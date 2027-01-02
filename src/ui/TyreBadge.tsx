import type { Compound } from '../engine/types'

const colours: Record<Compound, string> = {
  soft: 'border-soft text-soft',
  medium: 'border-medium text-medium',
  hard: 'border-hard text-hard',
  intermediate: 'border-intermediate text-intermediate',
  wet: 'border-wet text-wet',
}

/** Hidden from screen readers, so always put the compound's name next to it. */
export function TyreBadge({ compound }: { compound: Compound }) {
  return (
    <span
      aria-hidden="true"
      className={`mr-1 inline-flex size-5 items-center justify-center rounded-full border-2 font-mono text-xs ${colours[compound]}`}
    >
      {compound.charAt(0).toUpperCase()}
    </span>
  )
}
