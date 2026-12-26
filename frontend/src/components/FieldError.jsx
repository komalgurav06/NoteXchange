export default function FieldError({ id, message }) {
  if (!message) {
    return null
  }

  return (
    <p className="nx-field-error mt-1" id={id} role="alert">
      {message}
    </p>
  )
}
