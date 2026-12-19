/** Input/select için id, sınıf ve hata durumunda erişilebilirlik özellikleri. */
export function control(id, error, base = 'form-control') {
  return {
    id,
    className: `${base}${error ? ' is-invalid' : ''}`,
    ...(error ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {}),
  };
}
