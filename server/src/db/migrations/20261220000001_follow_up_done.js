// Takip hatırlatmasının kapatıldığı an. Boşsa takip hâlâ bekliyor demektir.
// Bildirimler sayfası "bekleyen takiplerim"i bu indeksle okur.
exports.up = async (knex) => {
  await knex.schema.alterTable('interactions', (t) => {
    t.timestamp('follow_up_done_at', { useTz: true });
  });
  await knex.raw(`
    CREATE INDEX interactions_open_follow_up_idx
      ON interactions (user_id, follow_up_at)
      WHERE follow_up_at IS NOT NULL AND follow_up_done_at IS NULL
  `);
};

exports.down = async (knex) => {
  await knex.raw('DROP INDEX IF EXISTS interactions_open_follow_up_idx');
  await knex.schema.alterTable('interactions', (t) => {
    t.dropColumn('follow_up_done_at');
  });
};
