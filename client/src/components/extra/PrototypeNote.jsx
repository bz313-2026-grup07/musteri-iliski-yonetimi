// İlk sürüm kapsamı dışında hazırlanan modüllerde gösterilen bilgi notu.
export default function PrototypeNote({ children }) {
  return (
    <div className="alert alert-info small d-flex gap-2 align-items-start" role="note">
      <i className="bi bi-info-circle mt-1" aria-hidden="true" />
      <div>
        <strong>Ön sürüm.</strong> Bu bölüm ilk sürüm kapsamı dışındadır ve içeriği Prasoft ile birlikte netleştirilecektir.
        {children && <> {children}</>}
      </div>
    </div>
  );
}
