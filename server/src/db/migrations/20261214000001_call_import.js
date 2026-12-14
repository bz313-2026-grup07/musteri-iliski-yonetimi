// Çağrı aktarımı (#21): temsilciyi santral dosyasındaki dahili numarayla eşleştirmek ve
// aktarım sonucunu (eşleşmeyen, mükerrer satırlar) saklamak için gereken alanlar.
exports.up = async function up(knex) {
  await knex.schema.alterTable('users', (t) => {
    t.string('extension', 10).unique(); // santral dahili numarası; boş olabilir
  });
  await knex.schema.alterTable('import_jobs', (t) => {
    t.jsonb('summary'); // ör. { duplicates, unmatchedAgents, unmatchedCustomers }
  });
};

exports.down = async function down(knex) {
  await knex.schema.alterTable('import_jobs', (t) => {
    t.dropColumn('summary');
  });
  await knex.schema.alterTable('users', (t) => {
    t.dropColumn('extension');
  });
};
