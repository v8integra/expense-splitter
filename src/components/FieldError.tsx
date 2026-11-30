/** An error under a form field. `id` is what the field's aria-describedby points to. */
export default function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null
  return (
    <p className="error" id={id}>
      {message}
    </p>
  )
}
