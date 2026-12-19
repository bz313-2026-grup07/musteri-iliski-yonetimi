// Yapay demo verisi. Hacim için SEED_CUSTOMERS ve SEED_CALLS ortam değişkenlerine bakın.
// Binlerce satırı hızlı üretmek için generate_series ve hashint4 kullanılıyor.
exports.seed = async function seed(knex) {
  if (process.env.NODE_ENV === 'test') return;

  const nCustomers = Number(process.env.SEED_CUSTOMERS) || 2000;
  const nCalls = Number(process.env.SEED_CALLS) || 10000;

  const firstNames = ['Ahmet', 'Mehmet', 'Ayşe', 'Fatma', 'Ali', 'Zeynep', 'Mustafa', 'Elif', 'Emre', 'Selin', 'Burak', 'Derya', 'Can', 'Merve', 'Hakan'];
  const lastNames = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Koç', 'Kurt', 'Özdemir'];
  const companies = ['Ticaret', 'E-Ticaret', 'Tekstil', 'Gıda', 'Elektronik', 'Mobilya', 'Kozmetik', 'Oto Yedek Parça', 'Kırtasiye', 'Spor'];
  const cities = ['Kayseri', 'İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Konya', 'Antalya', 'Adana', 'Gaziantep', 'Eskişehir'];

  const arr = (a) => `ARRAY[${a.map((s) => `'${s}'`).join(',')}]`;

  // Müşteriler (hashint4: deterministik ama dağınık sahte değerler)
  await knex.raw(`
    INSERT INTO customers (source_id, name, company, email, phone, city, owner_id, created_at)
    SELECT
      'ESKI-' || g,
      (${arr(firstNames)})[1 + h.a % ${firstNames.length}] || ' ' || (${arr(lastNames)})[1 + h.b % ${lastNames.length}],
      (${arr(lastNames)})[1 + (h.a / 7) % ${lastNames.length}] || ' ' || (${arr(companies)})[1 + h.d % ${companies.length}] || ' Ltd. Şti.',
      'musteri' || g || '@ornek.test',
      '05' || lpad((h.a % 1000000000)::text, 9, '0'),
      (${arr(cities)})[1 + h.e % ${cities.length}],
      2 + h.b % 2,
      now() - ((h.c % 720) || ' days')::interval - ((h.d % 86400) || ' seconds')::interval
    FROM generate_series(1, ?) AS g,
    LATERAL (SELECT abs(hashint4(g)) a, abs(hashint4(g + 1000003)) b, abs(hashint4(g + 2000003)) c,
                    abs(hashint4(g + 3000017)) d, abs(hashint4(g + 4000037)) e) h
  `, [nCustomers]);

  // Görüşmeler: ilk 1/4 müşteriye 1-3 görüşme
  await knex.raw(`
    INSERT INTO interactions (customer_id, user_id, occurred_at, channel, direction, duration_sec, note, outcome)
    SELECT c.id,
           CASE WHEN k % 2 = 0 THEN 2 ELSE 3 END,
           now() - ((c.id % 90) || ' days')::interval - (k || ' hours')::interval,
           (ARRAY['telefon','eposta','toplanti'])[1 + (k % 3)],
           (ARRAY['gelen','giden'])[1 + ((c.id + k) % 2)],
           60 + (c.id * k) % 900,
           'Demo görüşme notu #' || k,
           (ARRAY['Bilgi verildi','Teklif istendi','Tekrar aranacak','Olumsuz'])[1 + ((c.id + k) % 4)]
    FROM customers c, generate_series(1, 3) AS k
    WHERE c.id <= ? AND k <= 1 + (c.id % 3)
  `, [Math.ceil(nCustomers / 4)]);

  // Bildirimler sayfası için takip hatırlatmaları: her temsilcinin "Tekrar aranacak" sonucuyla
  // biten ilk 12 görüşmesine bugünden 3 gün önce ile 4 gün sonrası arasında takip tarihi verilir.
  // Böylece her temsilcide gecikmiş, bugün ve yaklaşan takip olur; ikisi tamamlanmış görünür.
  await knex.raw(`
    UPDATE interactions i
       SET follow_up_at = date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul'
                          + ((s.rn % 8) - 3 || ' days')::interval + ((9 + s.rn % 8) || ' hours')::interval,
           follow_up_done_at = CASE WHEN s.rn % 6 = 0 THEN now() END
      FROM (SELECT id, row_number() OVER (PARTITION BY user_id ORDER BY id) AS rn
              FROM interactions
             WHERE outcome = 'Tekrar aranacak' AND occurred_at < now() - interval '4 days') s
     WHERE i.id = s.id AND s.rn <= 12
  `);

  // Teklifler
  await knex.raw(`
    INSERT INTO offers (customer_id, user_id, title, scope, amount, offer_date, status)
    SELECT c.id, CASE WHEN c.id % 2 = 0 THEN 2 ELSE 3 END,
           (ARRAY['Pazaryeri entegrasyon paketi','E-ticaret altyapı teklifi','Bakım-destek sözleşmesi'])[1 + (c.id % 3)],
           'Demo kapsam açıklaması',
           (5000 + (c.id * 137) % 45000)::numeric,
           (now() - ((c.id % 60) || ' days')::interval)::date,
           (ARRAY['hazirlandi','sunuldu','onaylandi','reddedildi'])[1 + ((c.id / 20) % 4)]
    FROM customers c WHERE c.id % 20 = 0
  `);

  // Biletler + ilk mesaj
  await knex.raw(`
    INSERT INTO tickets (customer_id, created_by, assigned_to, subject, category, status, created_at)
    SELECT c.id, 4, 4,
           (ARRAY['Entegrasyon hatası','Sipariş aktarılmıyor','Yeni modül talebi','Fatura sorusu'])[1 + (c.id % 4)],
           (ARRAY['teknik_destek','talep','proje'])[1 + (c.id % 3)],
           (ARRAY['acik','cevap_bekleniyor','tamamlandi'])[1 + (c.id % 3)],
           now() - ((c.id % 30) || ' days')::interval
    FROM customers c WHERE c.id % 40 = 0
  `);
  await knex.raw(`
    UPDATE tickets SET closed_at = created_at + interval '2 days', updated_at = created_at + interval '2 days'
     WHERE status = 'tamamlandi'
  `);
  await knex.raw(`
    INSERT INTO ticket_messages (ticket_id, user_id, body, created_at)
    SELECT t.id, 4, 'Müşteri talebi alındı, inceleniyor.', t.created_at FROM tickets t
  `);

  // Çağrılar: son 180 güne yayılır, İstanbul saatiyle 08-18 arası, öğlene doğru yoğunlaşır.
  // Gelecekteki saatler atlanır (bugünün grafiği "şu ana kadar" görünür).
  await knex.raw(`
    INSERT INTO calls (call_at, direction, duration_sec, agent_id, customer_id)
    SELECT ts, dir, dur, agent, cust FROM (
      SELECT
        ((date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') - ((h.a % 180) || ' days')::interval
          + interval '8 hours' + (((h.b % 600 + h.c % 600) / 2) || ' minutes')::interval
          + ((h.d % 60) || ' seconds')::interval) AT TIME ZONE 'Europe/Istanbul') AS ts,
        CASE WHEN h.e % 100 < 62 THEN 'gelen' ELSE 'giden' END AS dir,
        15 + (h.b % 420) + CASE WHEN h.c % 10 = 0 THEN h.d % 900 ELSE 0 END AS dur,
        (ARRAY[2, 3, 4])[1 + h.c % 3] AS agent,
        1 + h.d % ? AS cust
      FROM generate_series(1, ?) AS g,
      LATERAL (SELECT abs(hashint4(g + 5000011)) a, abs(hashint4(g + 6000011)) b, abs(hashint4(g + 7000003)) c,
                      abs(hashint4(g + 8000009)) d, abs(hashint4(g + 9000011)) e) h
    ) x
    WHERE ts <= now()
  `, [nCustomers, nCalls]);
};
