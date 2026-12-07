const os = require('os');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
// Testlerde yüklenen dosyalar repodaki uploads/ klasörüne düşmesin.
process.env.UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(os.tmpdir(), 'pracrm-test-uploads');
require('dotenv').config({ quiet: true });
