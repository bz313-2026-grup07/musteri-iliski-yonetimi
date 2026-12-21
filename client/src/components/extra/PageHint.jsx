// Sayfanın nasıl çalıştığını kısaca anlatan bilgi satırı.
export default function PageHint({ children }) {
  return (
    <p className="small text-body-secondary d-flex gap-2 align-items-start mb-3">
      <i className="bi bi-info-circle mt-1" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
