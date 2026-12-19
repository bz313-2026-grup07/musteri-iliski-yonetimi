exports.up = async function (knex) {
  await knex.raw(`
    CREATE INDEX interactions_follow_up_at_id_idx
    ON interactions (follow_up_at ASC, id DESC)
    WHERE follow_up_at IS NOT NULL
  `);
};

exports.down = async function (knex) {
  await knex.raw(`
    DROP INDEX IF EXISTS interactions_follow_up_at_id_idx
  `);
};