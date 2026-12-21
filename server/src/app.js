const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config');
const db = require('./db');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { pathWithoutQuery } = require('./utils/logger');

const app = express();

app.use(helmet());
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '1mb' }));
// İstek kaydı adresi sorgu dizesi olmadan yazar: arama metni (müşteri adı, telefon) kayda düşmez.
morgan.token('path', (req) => pathWithoutQuery(req.originalUrl));
if (config.env === 'development') app.use(morgan(':method :path :status :response-time ms'));

app.get('/api/health', async (_req, res) => {
  await db.raw('SELECT 1');
  res.json({ status: 'ok' });
});

app.use('/api/auth', require('./modules/auth/auth.routes'));
app.use('/api/users', require('./modules/users/users.routes'));
app.use('/api/customers', require('./modules/customers/customers.routes'));
app.use('/api/tickets', require('./modules/tickets/tickets.routes'));
app.use('/api/interactions', require('./modules/interactions/interactions.routes'));
app.use('/api/offers', require('./modules/offers/offers.routes'));
app.use('/api/notifications', require('./modules/notifications/notifications.routes'));
app.use('/api/internal-tickets', require('./modules/internal-tickets/internalTickets.routes'));
app.use('/api/hosting', require('./modules/hosting/hosting.routes'));
app.use('/api/surveys', require('./modules/surveys/surveys.routes'));
app.use('/api/invoices', require('./modules/invoices/invoices.routes'));
app.use('/api/lifecycle', require('./modules/lifecycle/lifecycle.routes'));
const { ticketRouter: ticketMessages, attachmentRouter } = require('./modules/messages/messages.routes');
app.use('/api/tickets', ticketMessages);
app.use('/api/attachments', attachmentRouter);
app.use('/api/integrations', require('./modules/integrations/integrations.routes'));
app.use('/api/imports', require('./modules/imports/imports.routes'));
app.use('/api/dashboard', require('./modules/dashboard/dashboard.routes'));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
