interface Props<T extends string> {
  label: string
  options: { value: T; name: string }[]
  value: T
  columns: number
  onPick: (value: T) => void
}

export function Choices<T extends string>({ label, options, value, columns, onPick }: Props<T>) {
  return (
    <div className="choices" role="group" aria-label={label} style={{ '--columns': columns }}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="choice"
          aria-pressed={option.value === value}
          onClick={() => onPick(option.value)}
        >
          {option.name}
        </button>
      ))}
    </div>
  )
}
