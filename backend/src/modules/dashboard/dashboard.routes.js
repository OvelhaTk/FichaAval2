// ============================================
// ROTAS DO DASHBOARD EXECUTIVO
// Arquivo: backend/src/modules/dashboard/dashboard.routes.js
// Todos os logados podem acessar.
// ============================================

const express = require("express");
const router = express.Router();
const dashController = require("./dashboard.controller");
const { authenticate } = require("../../middlewares/auth");

router.use(authenticate);

router.get("/overview", dashController.getOverview);
router.get("/top-suppliers", dashController.getTopSuppliers);
router.get("/ranking", dashController.getSupplierRanking);
router.get("/score-evolution", dashController.getScoreEvolution);
router.get("/incidents-by-type", dashController.getIncidentsByType);
router.get("/classifications", dashController.getClassificationSummary);
router.get("/risk-alerts", dashController.getRiskAlerts);
router.get("/cnpj-registry-stats", dashController.getCnpjRegistryStats);

module.exports = router;