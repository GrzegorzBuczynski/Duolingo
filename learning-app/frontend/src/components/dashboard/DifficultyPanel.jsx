const OPTIONS = [
  { type: 'multiple_choice', label: 'Wielokrotny wybór' },
  { type: 'word_blocks', label: 'Bloki tekstu' },
  { type: 'typing', label: 'Wpisywanie' },
  { type: 'matching', label: 'Dopasuj pary' },
  { type: 'listening', label: 'Słuchanie (audio)' },
]

export default function DifficultyPanel({ settings, onToggle }) {
  return (
    <div>
      <p><strong>Włączone typy pytań:</strong></p>
      {OPTIONS.map((opt) => (
        <label key={opt.type} style={{ display: 'block', margin: '8px 0' }}>
          <input
            type="checkbox"
            checked={settings.types.includes(opt.type)}
            onChange={() => onToggle(opt.type)}
          />
          {' '}
          {opt.label}
        </label>
      ))}
    </div>
  )
}
