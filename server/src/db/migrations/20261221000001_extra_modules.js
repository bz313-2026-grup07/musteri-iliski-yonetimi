// Ek modüller: şirket içi ticket, hosting takibi, müşteri anketleri, fatura/dekont.
// Görüşme tutanağının ilk sürüm listesinde yer almadıkları için Prasoft onayı bekleyen
// prototip olarak eklendi (docs/api/ek-moduller.md). MYD ayrı tablo kullanmaz; mevcut
// kayıtlardan hesaplanır.
const check = (table, column, values, nullable = false) => {
  const list = values.map((v) => `'${v}'`).join(',');
  const rule = nullable ? `${column} IS NULL OR ${column} IN (${list})` : `${column} IN (${list})`;
  return `ALTER TABLE ${table} ADD CONSTRAINT ${table}_${column}_chk CHECK (${rule})`;
};

exports.up = async (knex) => {
  // Çalışanların kendi aralarındaki talepler (bilgisayar arızası, izin, malzeme...)
  await knex.schema.createTable('internal_tickets', (t) => {
    t.increments('id');
    t.string('subject', 200).notNullable();
    t.text('description');
    t.string('category', 20).notNullable().defaultTo('bilgi_islem');
    t.string('priority', 10).notNullable().defaultTo('normal');
    t.string('status', 20).notNullable().defaultTo('acik');
    t.integer('created_by').references('users.id').onDelete('SET NULL');
    t.integer('assigned_to').references('users.id').onDelete('SET NULL');
    t.timestamp('closed_at', { useTz: true });
    t.timestamps(true, true);
    t.index(['status']);
    t.index(['assigned_to']);
  });
  await knex.raw(check('internal_tickets', 'category', ['bilgi_islem', 'idari', 'insan_kaynaklari', 'diger']));
  await knex.raw(check('internal_tickets', 'priority', ['dusuk', 'normal', 'yuksek']));
  await knex.raw(check('internal_tickets', 'status', ['acik', 'islemde', 'tamamlandi']));

  await knex.schema.createTable('internal_ticket_comments', (t) => {
    t.increments('id');
    t.integer('ticket_id').notNullable().references('internal_tickets.id').onDelete('CASCADE');
    t.integer('user_id').references('users.id').onDelete('SET NULL');
    t.text('body').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['ticket_id', 'created_at']);
  });

  // Müşteriye sağlanan hosting, alan adı, SSL ve e-posta hizmetleri; yenileme tarihi takip edilir.
  await knex.schema.createTable('hosting_services', (t) => {
    t.increments('id');
    t.integer('customer_id').notNullable().references('customers.id').onDelete('CASCADE');
    t.string('kind', 20).notNullable().defaultTo('hosting');
    t.string('name', 200).notNullable(); // ör. ornek.com.tr veya paket adı
    t.string('provider', 100);
    t.date('start_date');
    t.date('end_date').notNullable();
    t.decimal('price', 14, 2);
    t.string('currency', 3).notNullable().defaultTo('TRY');
    t.boolean('auto_renew').notNullable().defaultTo(false);
    t.text('notes');
    t.timestamps(true, true);
    t.index(['customer_id']);
    t.index(['end_date']);
  });
  await knex.raw(check('hosting_services', 'kind', ['hosting', 'alan_adi', 'ssl', 'eposta']));

  // Müşteri memnuniyeti: görüşmede belirtilen başarı ölçütlerinden biri.
  await knex.schema.createTable('surveys', (t) => {
    t.increments('id');
    t.integer('customer_id').notNullable().references('customers.id').onDelete('CASCADE');
    t.integer('ticket_id').references('tickets.id').onDelete('SET NULL');
    t.smallint('score').notNullable();
    t.text('comment');
    t.string('channel', 20).notNullable().defaultTo('telefon');
    t.integer('collected_by').references('users.id').onDelete('SET NULL');
    t.timestamp('collected_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['customer_id']);
    t.index(['collected_at']);
  });
  await knex.raw('ALTER TABLE surveys ADD CONSTRAINT surveys_score_chk CHECK (score BETWEEN 1 AND 5)');
  await knex.raw(check('surveys', 'channel', ['telefon', 'eposta', 'toplanti', 'diger']));

  // e-Fatura platformundan aktarılan veya elle girilen faturalar; ödeme dekontu numarasıyla kapanır.
  await knex.schema.createTable('invoices', (t) => {
    t.increments('id');
    t.string('invoice_no', 40).notNullable().unique();
    t.integer('customer_id').notNullable().references('customers.id').onDelete('CASCADE');
    t.integer('offer_id').references('offers.id').onDelete('SET NULL');
    t.date('issue_date').notNullable();
    t.date('due_date');
    t.decimal('amount', 14, 2).notNullable();
    t.string('currency', 3).notNullable().defaultTo('TRY');
    t.string('status', 20).notNullable().defaultTo('bekliyor');
    t.date('paid_at');
    t.string('payment_ref', 60); // dekont numarası
    t.text('notes');
    t.string('source', 10).notNullable().defaultTo('elle');
    t.timestamps(true, true);
    t.index(['customer_id']);
    t.index(['status', 'due_date']);
  });
  await knex.raw(check('invoices', 'status', ['bekliyor', 'odendi', 'iptal']));
  await knex.raw(check('invoices', 'source', ['elle', 'aktarim']));
  await knex.raw('ALTER TABLE invoices ADD CONSTRAINT invoices_amount_chk CHECK (amount >= 0)');

  // Fatura dosyaları da Veri Aktarımı sayfasından yüklenir.
  await knex.raw('ALTER TABLE import_jobs DROP CONSTRAINT import_jobs_type_chk');
  await knex.raw(`ALTER TABLE import_jobs ADD CONSTRAINT import_jobs_type_chk CHECK (type IN ('customers','calls','invoices'))`);
};

exports.down = async (knex) => {
  await knex('import_jobs').where({ type: 'invoices' }).del();
  await knex.raw('ALTER TABLE import_jobs DROP CONSTRAINT import_jobs_type_chk');
  await knex.raw(`ALTER TABLE import_jobs ADD CONSTRAINT import_jobs_type_chk CHECK (type IN ('customers','calls'))`);
  await knex.schema.dropTableIfExists('invoices');
  await knex.schema.dropTableIfExists('surveys');
  await knex.schema.dropTableIfExists('hosting_services');
  await knex.schema.dropTableIfExists('internal_ticket_comments');
  await knex.schema.dropTableIfExists('internal_tickets');
};
