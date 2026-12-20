// Ek modüllerin (şirket içi talep, hosting, anket, fatura) demo verisi. MYD ayrıca veri tutmaz.
exports.seed = async function seed(knex) {
  if (process.env.NODE_ENV === 'test') return;

  // Demo teklifleri tek seferde eklendiği için hepsinin güncellenme zamanı "şimdi" görünüyor;
  // MYD'deki "son hareket" sütunu anlamlı olsun diye teklif tarihine çekilir.
  await knex.raw(`
    UPDATE offers SET created_at = (offer_date + time '10:00') AT TIME ZONE 'Europe/Istanbul',
                      updated_at = (offer_date + time '10:00') AT TIME ZONE 'Europe/Istanbul'
  `);

  // Şirket içi talepler: 1 yönetim, 2-3 satış, 4 teknik
  const tickets = [
    { subject: 'Yazıcı kâğıt sıkıştırıyor', category: 'bilgi_islem', priority: 'normal', status: 'acik', created_by: 2, assigned_to: 4, days: 1 },
    { subject: 'VPN bağlantısı kopuyor', category: 'bilgi_islem', priority: 'yuksek', status: 'islemde', created_by: 3, assigned_to: 4, days: 2 },
    { subject: 'Yeni dizüstü bilgisayar talebi', category: 'bilgi_islem', priority: 'dusuk', status: 'acik', created_by: 3, assigned_to: null, days: 4 },
    { subject: 'Yıllık izin formu onayı', category: 'insan_kaynaklari', priority: 'normal', status: 'acik', created_by: 2, assigned_to: 1, days: 3 },
    { subject: 'Toplantı odası projektörü çalışmıyor', category: 'idari', priority: 'normal', status: 'tamamlandi', created_by: 4, assigned_to: 1, days: 9 },
    { subject: 'CRM eğitimi için takvim', category: 'diger', priority: 'dusuk', status: 'acik', created_by: 1, assigned_to: null, days: 5 },
    { subject: 'E-posta kotası doldu', category: 'bilgi_islem', priority: 'yuksek', status: 'tamamlandi', created_by: 2, assigned_to: 4, days: 12 },
  ];
  for (const t of tickets) {
    const { days, ...row } = t;
    const createdAt = knex.raw(`now() - interval '${days} days'`);
    const [{ id }] = await knex('internal_tickets').insert({
      ...row, created_at: createdAt, updated_at: createdAt,
      closed_at: row.status === 'tamamlandi' ? knex.raw(`now() - interval '${days - 1} days'`) : null,
    }).returning('id');
    if (row.assigned_to) {
      await knex('internal_ticket_comments').insert({
        ticket_id: id, user_id: row.assigned_to, body: 'Talep alındı, ilgileniyorum.', created_at: knex.raw(`now() - interval '${days} days' + interval '2 hours'`),
      });
    }
  }

  // Hosting: her 25. müşteriye bir hizmet; bitiş tarihleri bugünün 30 gün öncesinden 1 yıl sonrasına yayılır.
  await knex.raw(`
    INSERT INTO hosting_services (customer_id, kind, name, provider, start_date, end_date, price, currency, auto_renew)
    SELECT c.id,
           (ARRAY['hosting','alan_adi','ssl','eposta'])[1 + (c.id / 25) % 4],
           lower(split_part(c.company, ' ', 1)) || '.com.tr ' || (ARRAY['hosting','alan adı','SSL','e-posta'])[1 + (c.id / 25) % 4],
           (ARRAY['Natro','Turhost','Güzel Hosting','İsimtescil'])[1 + (c.id / 25) % 4],
           d.end_date - 365, d.end_date,
           (ARRAY[2400, 350, 900, 1800])[1 + (c.id / 25) % 4],
           'TRY', (c.id / 25) % 3 = 0
      FROM customers c,
      LATERAL (SELECT ((now() AT TIME ZONE 'Europe/Istanbul')::date - 30 + (abs(hashint4(c.id)) % 395))::date AS end_date) d
     WHERE c.id % 25 = 0
  `);

  // Anketler: tamamlanan biletlerden sonra teknik ekip, görüşmelerden sonra satış ekibi puan alır.
  await knex.raw(`
    INSERT INTO surveys (customer_id, ticket_id, score, comment, channel, collected_by, collected_at)
    SELECT t.customer_id, t.id, s.score,
           (ARRAY[NULL, 'Geç dönüş yapıldı', 'Sorun çözüldü ama uzun sürdü', 'Teşekkürler, sorun çözüldü', 'Çok hızlı ve ilgili'])[s.score],
           'telefon', 4, t.closed_at + interval '1 day'
      FROM tickets t, LATERAL (SELECT 1 + (abs(hashint4(t.id)) % 100 >= 8)::int + (abs(hashint4(t.id)) % 100 >= 20)::int
                                        + (abs(hashint4(t.id)) % 100 >= 40)::int + (abs(hashint4(t.id)) % 100 >= 70)::int AS score) s
     WHERE t.status = 'tamamlandi'
  `);
  await knex.raw(`
    INSERT INTO surveys (customer_id, score, channel, collected_by, collected_at)
    SELECT i.customer_id, 3 + abs(hashint4(i.id)) % 3, i.channel, i.user_id, i.occurred_at + interval '1 day'
      FROM interactions i WHERE i.id % 15 = 0 AND i.occurred_at < now() - interval '1 day'
  `);

  // Faturalar: onaylanan her teklif faturalanır. Üçte ikisi ödenmiş; ödenmeyenlerin vadesi geçmiş, bugün veya ileride.
  await knex.raw(`
    INSERT INTO invoices (invoice_no, customer_id, offer_id, issue_date, due_date, amount, currency, status, paid_at, payment_ref, source)
    SELECT 'PRA2026' || lpad(o.id::text, 9, '0'), o.customer_id, o.id, d.issue, d.issue + 30, o.amount, o.currency,
           CASE WHEN d.pending THEN 'bekliyor' ELSE 'odendi' END,
           CASE WHEN d.pending THEN NULL ELSE LEAST(d.issue + 17, d.today) END,
           CASE WHEN d.pending THEN NULL ELSE 'DK-' || (50000 + o.id) END,
           CASE WHEN (o.id / 4) % 2 = 0 THEN 'aktarim' ELSE 'elle' END
      FROM offers o,
      LATERAL (SELECT o.id % 3 = 0 AS pending, (now() AT TIME ZONE 'Europe/Istanbul')::date AS today) p,
      LATERAL (SELECT p.pending, p.today,
                      CASE WHEN p.pending THEN p.today - 42 + ((o.id / 3) % 3) * 12 ELSE o.offer_date + 3 END AS issue) d
     WHERE o.status = 'onaylandi'
  `);
};
