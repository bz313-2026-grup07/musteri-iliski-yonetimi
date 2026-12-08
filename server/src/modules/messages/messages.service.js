const fs = require('fs/promises');
const path = require('path');
const db = require('../../db');
const { uploadRoot } = require('../../middleware/upload');
const { notFound, badRequest } = require('../../utils/httpError');

const ATTACHMENT_COLUMNS = [
  'a.id', 'a.ticket_id', 'a.message_id', 'a.original_name', 'a.mime_type', 'a.size_bytes',
  'a.uploaded_by', 'u.full_name as uploaded_by_name', 'a.created_at',
];

function attachmentQuery() {
  return db('attachments as a')
    .leftJoin('users as u', 'u.id', 'a.uploaded_by')
    .select(ATTACHMENT_COLUMNS);
}

function listAttachments(ticketId) {
  return attachmentQuery().where('a.ticket_id', ticketId).orderBy('a.created_at').orderBy('a.id');
}

// Bir biletteki yazışma birkaç düzine mesajı geçmediği ve ekranda bütün olarak okunduğu için sayfalanmıyor.
async function listMessages(ticketId) {
  const [messages, attachments] = await Promise.all([
    db('ticket_messages as m')
      .leftJoin('users as u', 'u.id', 'm.user_id')
      .select('m.id', 'm.ticket_id', 'm.user_id', 'u.full_name as user_name', 'u.role as user_role', 'm.body', 'm.created_at')
      .where('m.ticket_id', ticketId)
      .orderBy('m.created_at')
      .orderBy('m.id'),
    listAttachments(ticketId).whereNotNull('a.message_id'),
  ]);

  const byMessage = new Map(messages.map((m) => [m.id, { ...m, attachments: [] }]));
  for (const file of attachments) byMessage.get(file.message_id)?.attachments.push(file);
  return [...byMessage.values()];
}

async function createMessage(ticketId, body, currentUserId) {
  const messageId = await db.transaction(async (trx) => {
    const [{ id }] = await trx('ticket_messages')
      .insert({ ticket_id: ticketId, user_id: currentUserId, body })
      .returning('id');
    // Listede "son güncelleme" sütunu yeni yanıtı da yansıtsın.
    await trx('tickets').where({ id: ticketId }).update({ updated_at: trx.fn.now() });
    return id;
  });

  const [message] = (await listMessages(ticketId)).filter((m) => m.id === messageId);
  return message;
}

async function removeStoredFiles(files) {
  await Promise.all(files.map((f) => fs.rm(f.path, { force: true })));
}

async function saveAttachments(ticketId, files, messageId, currentUserId) {
  if (!files?.length) throw badRequest('En az bir dosya seçin (alan adı: files)');

  try {
    if (messageId) {
      const message = await db('ticket_messages').where({ id: messageId, ticket_id: ticketId }).first('id');
      if (!message) throw badRequest('Mesaj bu bilete ait değil');
    }

    const rows = files.map((f) => ({
      ticket_id: ticketId,
      message_id: messageId ?? null,
      // Tarayıcılar UTF-8 dosya adlarını latin1 olarak gönderir; Türkçe karakterler bozulmasın.
      original_name: Buffer.from(f.originalname, 'latin1').toString('utf8').slice(0, 255),
      stored_name: f.filename,
      mime_type: f.mimetype,
      size_bytes: f.size,
      uploaded_by: currentUserId,
    }));

    const ids = await db.transaction(async (trx) => {
      const inserted = await trx('attachments').insert(rows).returning('id');
      await trx('tickets').where({ id: ticketId }).update({ updated_at: trx.fn.now() });
      return inserted.map((r) => r.id);
    });
    return attachmentQuery().whereIn('a.id', ids).orderBy('a.id');
  } catch (err) {
    // Kayda bağlanamayan dosya diskte sahipsiz kalmasın.
    await removeStoredFiles(files);
    throw err;
  }
}

async function getAttachmentFile(id) {
  const row = await db('attachments').where({ id }).first();
  if (!row) throw notFound('Ek bulunamadı');

  // stored_name bizim ürettiğimiz bir ad olsa da yükleme klasörünün dışına çıkılamasın.
  const filePath = path.join(uploadRoot, path.basename(row.stored_name));
  try {
    await fs.access(filePath);
  } catch {
    throw notFound('Dosya sunucuda bulunamadı');
  }
  return { ...row, filePath };
}

module.exports = {
  listMessages, createMessage, listAttachments, saveAttachments, getAttachmentFile, removeStoredFiles,
};
