// ============================================
// ROTAS DO PAINEL ADMINISTRATIVO v2
// Arquivo: backend/src/modules/admin/admin.routes.js
// Apenas ADMIN pode acessar.
// ============================================

const express = require("express");
const router = express.Router();
const adminController = require("./admin.controller");
const pdfConfigService = require("./pdf-config.service");
const { authenticate, authorize } = require("../../middlewares/auth");
const { successResponse, errorResponse } = require("../../utils/helpers");

router.use(authenticate);
router.use(authorize("ADMIN"));

// Audit logs
router.get("/audit-logs", adminController.getAuditLogs);

// Registros deletados
router.get("/deleted-records", adminController.getDeletedRecords);
router.post("/deleted-records/:id/restore", adminController.restoreRecord);

// Configuracoes gerais
router.get("/settings", adminController.getSettings);
router.put("/settings", adminController.updateSetting);

// Tenant (empresa)
router.get("/tenant", adminController.getTenant);
router.put("/tenant", adminController.updateTenant);

// Estatisticas do sistema
router.get("/stats", adminController.getSystemStats);

// Limpeza de sessoes
router.post("/clean-sessions", adminController.cleanSessions);

// --- CONFIGURACAO DE LAYOUT DO PDF ---

// Obter configuracao atual do PDF
router.get("/pdf-config", async (req, res) => {
  try {
    const result = await pdfConfigService.getPdfConfig(req.user.tenantId);
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    return res.status(500).json(errorResponse("Erro ao carregar config PDF."));
  }
});

// Atualizar configuracao do PDF
router.put("/pdf-config", async (req, res) => {
  try {
    const result = await pdfConfigService.updatePdfConfig(req.user.tenantId, req.body, req.user.id);
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    return res.status(500).json(errorResponse("Erro ao atualizar config PDF."));
  }
});

// Resetar configuracao do PDF para padrao
router.post("/pdf-config/reset", async (req, res) => {
  try {
    const result = await pdfConfigService.resetPdfConfig(req.user.tenantId, req.user.id);
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    return res.status(500).json(errorResponse("Erro ao resetar config PDF."));
  }
});

// Preview (dados para o frontend montar preview visual)
router.get("/pdf-config/preview", async (req, res) => {
  try {
    const result = await pdfConfigService.getPdfPreviewConfig(req.user.tenantId);
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    return res.status(500).json(errorResponse("Erro ao carregar preview."));
  }
});

module.exports = router;