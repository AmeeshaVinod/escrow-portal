const express = require('express');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/contracts', require('./routes/contractRoutes'));
app.use('/api/milestones', require('./routes/milestoneRoutes'));
app.use('/api/wallet', require('./routes/walletRoutes'));
app.use('/api/webhooks', require('./routes/webhookRoutes'));
app.use('/api/ledger', require('./routes/ledgerRoutes'));

app.use(errorHandler); // must be LAST

module.exports = app;