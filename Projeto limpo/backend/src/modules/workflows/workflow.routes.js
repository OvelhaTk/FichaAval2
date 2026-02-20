const express = require('express');
const router = express.Router();
const WorkflowController = require('./workflow.controller');
const authMiddleware = require('../../middlewares/auth');

/**
 * Todas as rotas abaixo são protegidas pelo authMiddleware.
 * Isso garante que o 'req.tenantId' esteja sempre presente.
 */

// Rota para criar um novo workflow dinâmico
// POST /api/workflows
router.post('/', authMiddleware, WorkflowController.create);

// Rota para listar todos os workflows da empresa (Tenant)
// GET /api/workflows
router.get('/', authMiddleware, WorkflowController.list);

// Rota para aprovar uma etapa do workflow (Movimentação do BPM)
// POST /api/workflows/approve
router.post('/approve', authMiddleware, WorkflowController.approveStep);

// Rota para deletar um workflow
// DELETE /api/workflows/:id
router.delete('/:id', authMiddleware, WorkflowController.delete);

module.exports = router;