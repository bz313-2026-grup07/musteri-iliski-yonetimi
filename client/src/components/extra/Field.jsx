// Etiketli form alanı; sunucudan gelen alan hatası kutunun altında gösterilir.
export default function Field({ id, label, error, className = 'col-12', help, children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="form-label">{label}</label>
      {children}
      {help && !error && <div className="form-text">{help}</div>}
      {error && <div className="invalid-feedback d-block" id={`${id}-error`}>{error}</div>}
    </div>
  );
}
