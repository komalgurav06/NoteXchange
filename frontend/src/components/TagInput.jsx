import { useState } from 'react'
import { Badge } from './ui'
import { dangerTextButtonClass, fieldClass, secondaryButtonClass } from '../utils/styles'

const MAX_TAGS = 10
const MAX_TAG_LENGTH = 30

export default function TagInput({ tags, onChange, error, disabled = false }) {
  const [value, setValue] = useState('')
  const [localError, setLocalError] = useState('')

  function addTag(rawValue) {
    const tag = rawValue.toLowerCase().replace(/\s+/g, ' ').trim()

    if (!tag) {
      return
    }

    if (tag.length > MAX_TAG_LENGTH) {
      setLocalError(`Each tag must be ${MAX_TAG_LENGTH} characters or fewer.`)
      return
    }

    if (tags.length >= MAX_TAGS) {
      setLocalError(`You can add up to ${MAX_TAGS} tags.`)
      return
    }

    if (tags.includes(tag)) {
      setLocalError('That tag has already been added.')
      return
    }

    onChange([...tags, tag])
    setValue('')
    setLocalError('')
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addTag(value)
      return
    }

    if (event.key === 'Backspace' && value === '' && tags.length > 0) {
      onChange(tags.slice(0, -1))
    }
  }

  const message = error || localError

  return (
    <div className="nx-field nx-field--full">
      <label className="nx-label" htmlFor="tags">
        Tags
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          aria-describedby={message ? 'tags-error' : 'tags-hint'}
          aria-invalid={Boolean(message)}
          className={fieldClass(Boolean(message))}
          disabled={disabled}
          id="tags"
          maxLength={MAX_TAG_LENGTH}
          onChange={(event) => {
            setValue(event.target.value)
            setLocalError('')
          }}
          onKeyDown={handleKeyDown}
          placeholder="Type a tag and press Enter"
          type="text"
          value={value}
        />
        <button
          className={`${secondaryButtonClass} shrink-0`}
          disabled={disabled || !value.trim()}
          onClick={() => addTag(value)}
          type="button"
        >
          Add
        </button>
      </div>

      {tags.length > 0 && (
        <ul aria-label="Selected tags" className="mt-2 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li key={tag}>
              <Badge className="gap-1 py-1 pl-2.5 pr-1" tone="brand">
                <span className="max-w-40 truncate">{tag}</span>
                <button
                  aria-label={`Remove tag ${tag}`}
                  className={`${dangerTextButtonClass} h-6 w-6 rounded-full p-0 focus-visible:ring-2 focus-visible:ring-brand-500`}
                  disabled={disabled}
                  onClick={() => onChange(tags.filter((item) => item !== tag))}
                  type="button"
                >
                  <svg
                    aria-hidden="true"
                    className="h-3 w-3"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    viewBox="0 0 24 24"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {message ? (
        <p className="nx-field-error" id="tags-error" role="alert">
          {message}
        </p>
      ) : (
        <p className="nx-hint" id="tags-hint">
          Up to {MAX_TAGS} tags, {MAX_TAG_LENGTH} characters each. Press Enter or comma to
          add. {tags.length}/{MAX_TAGS} used.
        </p>
      )}
    </div>
  )
}
