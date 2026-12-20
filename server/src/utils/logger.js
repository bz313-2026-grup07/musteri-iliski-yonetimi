// Uygulama kayıtları: her satır tek bir JSON nesnesidir, böylece sonradan süzülüp sayılabilir.
// Kayda parola, token, e-posta, istek gövdesi veya arama metni yazılmaz (KVKK).
const LEVELS = { error: 0, warn: 1, info: 2 };

const logger = {
  write(level, event, data = {}) {
    const limit = process.env.LOG_LEVEL || 'info';
    if (limit === 'silent' || LEVELS[level] > (LEVELS[limit] ?? LEVELS.info)) return;
    const line = JSON.stringify({ time: new Date().toISOString(), level, event, ...data });
    if (level === 'error') console.error(line);
    else console.log(line);
  },
  error: (event, data) => logger.write('error', event, data),
  warn: (event, data) => logger.write('warn', event, data),
  info: (event, data) => logger.write('info', event, data),
};

/** Adresin sorgu dizesi olmadan yolu: "/api/customers?q=Ahmet" → "/api/customers". */
const pathWithoutQuery = (url = '') => url.split('?')[0];

/** İsteği tanımlayan, kişisel veri içermeyen alanlar. Sorgu dizesi (ör. ?q=Ahmet) bilerek yazılmaz. */
function requestContext(req) {
  return {
    method: req.method,
    path: `${req.baseUrl || ''}${req.path || ''}`,
    userId: req.user?.id ?? null,
    role: req.user?.role ?? null,
  };
}

module.exports = { logger, requestContext, pathWithoutQuery };
