const express = require('express');
const { requireAuth } = require('../../middleware/auth');
const notifications = require('./notifications.service');

const router = express.Router();
router.use(requireAuth);

// Bildirimler kişiseldir: her kullanıcı yalnızca kendi takiplerini, kendisine
// atanmış biletleri ve kendi tekliflerini görür. Rol ayrımı bu yüzden gerekmez.
router.get('/', async (req, res) => {
  res.json(await notifications.getNotifications(req.user.id));
});

// Üst bardaki zil için yalnızca sayılar; her sayfa geçişinde çağrılır.
router.get('/count', async (req, res) => {
  res.json({ data: await notifications.getCounts(req.user.id) });
});

module.exports = router;
