export default function FieldError({ id, message }) {
  if (!message) {
    return null
  }

  return (
    <p className="mt-1.5 text-sm font-medium text-rose-600" id={id} role="alert">
      {message}
    </p>
  )
}
