// Tüm tabloları temizler; yalnızca geliştirme ve test ortamı içindir.
const bcrypt = require('bcrypt');

const DEV_PASSWORD = 'Parola123!';

exports.DEV_PASSWORD = DEV_PASSWORD;

exports.seed = async function seed(knex) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed üretim ortamında çalıştırılamaz.');
  }

  await knex.raw(`
    TRUNCATE audit_logs, calls, import_errors, import_jobs, attachments, ticket_messages,
             tickets, offers, interactions, customers, users
    RESTART IDENTITY CASCADE
  `);
  await knex.raw('ALTER SEQUENCE ticket_no_seq RESTART WITH 1');

  const hash = await bcrypt.hash(DEV_PASSWORD, 10);
  await knex('users').insert([
    { full_name: 'Yönetici Demo', email: 'yonetim@pracrm.test', password_hash: hash, role: 'yonetim', extension: '100' },
    { full_name: 'Satış Demo 1', email: 'satis1@pracrm.test', password_hash: hash, role: 'satis', extension: '101' },
    { full_name: 'Satış Demo 2', email: 'satis2@pracrm.test', password_hash: hash, role: 'satis', extension: '102' },
    { full_name: 'Teknik Demo', email: 'teknik@pracrm.test', password_hash: hash, role: 'teknik', extension: '201' },
  ]);
};
