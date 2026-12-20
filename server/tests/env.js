const os = require('os');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
// Testlerde yüklenen dosyalar repodaki uploads/ klasörüne düşmesin.
process.env.UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(os.tmpdir(), 'pracrm-test-uploads');
process.env.INTEGRATION_API_KEY = 'test-entegrasyon-anahtari';
require('dotenv').config({ quiet: true });
// Testler çok sayıda bilinçli 401/403 üretir; kayıtlar yalnızca bunu sınayan testlerde yakalanır.
process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'silent';
