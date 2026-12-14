const { parse } = require('csv-parse/sync');
const { badRequest } = require('../../utils/httpError');

const MAX_ROWS = 200000;

// Santral programları dosyayı çoğu zaman Windows Türkçe kodlamasıyla (1254) yazar; UTF-8 değilse ona düşülür.
function decode(buffer) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder('windows-1254').decode(buffer);
  }
  return text.replace(/^\uFEFF/, '');
}

// Türkçe Excel noktalı virgül, birçok santral virgül kullanır; başlık satırında en çok geçen ayraç seçilir.
function detectDelimiter(headerLine) {
  const candidates = [';', ',', '\t'];
  const counts = candidates.map((c) => headerLine.split(c).length - 1);
  const best = Math.max(...counts);
  return best === 0 ? ',' : candidates[counts.indexOf(best)];
}

/**
 * CSV dosyasını başlık ve veri satırlarına ayırır. Her satır, dosyadaki satır numarasıyla döner.
 * @returns {{ header: string[], rows: { line: number, values: string[] }[] }}
 */
function readCsv(buffer) {
  const text = decode(buffer);
  if (!text.trim()) throw badRequest('Dosya boş');
  const delimiter = detectDelimiter(text.split(/\r?\n/, 1)[0]);

  let records;
  try {
    records = parse(text, {
      delimiter,
      info: true,
      relax_column_count: true,
      relax_quotes: true,
      skip_empty_lines: true,
      skip_records_with_empty_values: true,
    });
  } catch (err) {
    throw badRequest(`CSV dosyası okunamadı: ${err.message}`);
  }

  const [first, ...rest] = records;
  if (!first) throw badRequest('Dosya boş');
  if (rest.length > MAX_ROWS) throw badRequest(`Dosya en fazla ${MAX_ROWS} satır içerebilir; daha küçük parçalara bölün`);

  return {
    header: first.record.map((h) => h.trim()),
    rows: rest.map(({ record, info }) => ({ line: info.lines, values: record })),
  };
}

module.exports = { readCsv, decode, detectDelimiter, MAX_ROWS };
