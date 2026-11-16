import { useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function AccountField({
  label,
  name,
  type = 'text',
  autoComplete,
  error,
  defaultValue,
}: {
  label: string
  name: string
  type?: string
  autoComplete?: string
  error?: string
  defaultValue?: string
}) {
  const [visible, setVisible] = useState(false)
  const id = useId()
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="account-field-input">
        <input
          id={id}
          name={name}
          type={type === 'password' && visible ? 'text' : type}
          className="field__input"
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          required
          maxLength={type === 'password' ? undefined : name === 'email' ? 254 : 100}
          aria-invalid={!!error}
          aria-describedby={error ? id + '-error' : undefined}
        />
        {type === 'password' && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
            aria-pressed={visible}
          >
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        )}
      </div>
      {error && (
        <p id={id + '-error'} className="field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
