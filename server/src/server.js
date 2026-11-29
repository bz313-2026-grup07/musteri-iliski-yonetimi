const app = require('./app');
const config = require('./config');

app.listen(config.port, (error) => {
  if (error) {
    console.error(`API başlatılamadı: ${error.message}`);
    if (error.code === 'EADDRINUSE') {
      console.error(`${config.port} portu kullanımda. API başka bir pencerede zaten çalışıyor olabilir.`);
    }
    process.exit(1);
  }
  console.log(`PRACRM API http://localhost:${config.port} (${config.env})`);
});
