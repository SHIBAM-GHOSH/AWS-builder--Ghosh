import { useState } from 'react'
import { ChevronDown, Pencil, Clock3, TriangleAlert, Leaf } from 'lucide-react'
import { time } from '../lib/config'
import type { Confidence, Recipe } from '../services/contract'
const labels = {
  SUPPORTED: 'Speech and visual evidence',
  PARTIAL: 'Limited evidence',
  UNCERTAIN: 'Needs clarification',
  NOT_SPECIFIED: 'Not specified',
}
export function Badge({ value }: { value: Confidence }) {
  return (
    <span className={'badge ' + value}>
      {value === 'UNCERTAIN' && <TriangleAlert size={13} />}
      {labels[value]}
    </span>
  )
}
export function Ingredients({
  recipe,
  seek,
  dadi,
}: {
  recipe: Recipe
  seek: (n: number) => void
  dadi: boolean
}) {
  const [checked, setChecked] = useState<string[]>([])
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState('')
  return (
    <details open className="ingredients panel">
      <summary>
        <Leaf /> <h2>Ingredients</h2>
        <span className="ml-auto text-sm muted">
          {checked.length} of {recipe.ingredients.length} ready
        </span>
        <ChevronDown size={17} />
      </summary>
      {!recipe.ingredients.length && <p>No ingredients were identified in this recording.</p>}
      {recipe.ingredients.map((item) => {
        const done = checked.includes(item.id)
        const quantity =
          item.quantity != null
            ? [item.quantity, item.unit].filter((part) => part != null).join(' ')
            : 'Unspecified'
        const edited = Object.hasOwn(edits, item.id) ? edits[item.id] : null
        return (
          <div key={item.id} className="ingredient">
            <div className="flex gap-3 items-center">
              <label className="flex gap-3 items-center flex-1">
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() =>
                    setChecked(
                      done ? checked.filter((id) => id !== item.id) : [...checked, item.id],
                    )
                  }
                />
                <strong className={done ? 'line-through muted' : ''}>{item.name}</strong>
              </label>
              <b>{edited ? <span className="sage">Your edit · {edited}</span> : quantity}</b>
              <button
                className="p-2"
                aria-label={'Edit quantity for ' + item.name}
                onClick={() => setEditing(editing === item.id ? '' : item.id)}
              >
                <Pencil size={15} />
              </button>
            </div>
            <div className="ingredient-notes">
              <span className={dadi ? 'quote' : ''}>
                {item.originalPhrase && '“' + item.originalPhrase + '”'}
                {edited && ' · Original quantity ' + quantity}
              </span>
              <Badge value={item.confidence} />
              {item.timestamp != null && (
                <button className="timestamp" onClick={() => seek(item.timestamp!)}>
                  <Clock3 />
                  {time(item.timestamp)}
                </button>
              )}
            </div>
            {item.quantity == null && (
              <p className="note">
                An exact amount wasn’t established. Check with {recipe.cookName || 'the cook'}.
              </p>
            )}
            {editing === item.id && (
              <form
                className="flex flex-wrap gap-2 mt-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  setEdits({
                    ...edits,
                    [item.id]: String(new FormData(e.currentTarget).get('quantity')).trim(),
                  })
                  setEditing('')
                }}
              >
                <input
                  autoFocus
                  name="quantity"
                  defaultValue={edited || ''}
                  maxLength={50}
                  placeholder="Quantity and unit"
                  aria-label="Your quantity and unit"
                />
                <button className="text-link">Apply</button>
                <button
                  type="button"
                  onClick={() => {
                    setEdits({ ...edits, [item.id]: '' })
                    setEditing('')
                  }}
                >
                  Reset
                </button>
                <small className="w-full">Edits apply to this view and printout only.</small>
              </form>
            )}
          </div>
        )
      })}
      {recipe.unresolvedQuestions.map((q) => (
        <div className="notice mt-3" key={q.id}>
          <strong>{q.question}</strong> {q.reason}
        </div>
      ))}
    </details>
  )
}
