const express = require('express');
const cors = require('cors');
const logger = require('./utils/logger');

// Importação das Rotas (Novos Módulos BPM/SaaS)
const authRoutes = require('./modules/auth/auth.routes');
const userRoutes = require('./modules/users/user.routes');
const reportRoutes = require('./modules/reports/report.routes');
const workflowRoutes = require('./modules/workflows/workflow.routes');
const recordRoutes = require('./modules/records/record.routes');
const supplierRoutes = require('./modules/suppliers/supplier.routes');
const formRoutes = require('./modules/forms/form.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');

// 👇 NOVAS ROTAS AQUI 👇
const incidentRoutes = require('./modules/incidents/incident.routes');
const exportRoutes = require('./modules/reports/export.routes');
const attachmentRoutes = require('./modules/attachments/attachment.routes');

// Importação do Middleware de Autenticação Global
const authMiddleware = require('./middlewares/auth');

const app = express();

// Middlewares Base
app.use(cors());
app.use(express.json());

// Logger de Requisições (Padrão legado)
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url}`);
  next();
});

/**
 * DEFINIÇÃO DAS ROTAS
 */

// Rotas Públicas (Login / Recuperação de Senha)
app.use('/api/auth', authRoutes);

// --- PROTEÇÃO GLOBAL ---
// A partir daqui, todas as rotas exigem Token e TenantId
app.use('/api', authMiddleware);

// Rotas Privadas e Multi-Tenant
app.use('/api/users', userRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/records', recordRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/forms', formRoutes);
app.use('/api/dashboard', dashboardRoutes);

// 👇 LIGANDO AS NOVAS FUNCIONALIDADES AQUI 👇
app.use('/api/incidents', incidentRoutes);
app.use('/api/exports', exportRoutes);
app.use('/api/attachments', attachmentRoutes);

// Tratamento de Erros Global
app.use((err, req, res, next) => {
  logger.error(`Erro não tratado: ${err.message}`);
  res.status(500).json({ error: 'Erro interno no servidor.' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 SaaS BPM Server rodando na porta ${PORT}`);
});

module.exports = app;