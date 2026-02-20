// ============================================
// ROTAS DE RELATORIOS
// Arquivo: backend/src/modules/reports/report.routes.js
//
//   GET /api/reports/excel          -> Relatorio Excel completo
//   GET /api/reports/pdf/:id        -> PDF de um registro
//   GET /api/reports/supplier/:id   -> PDF resumo de fornecedor
// ============================================

const express = require("express");
const router = express.Router();
const reportController = require("./report.controller");
const { authenticate, authorize } = require("../../middlewares/auth");

router.use(authenticate);

// Excel completo (apenas ADMIN)
router.get("/excel", authorize("ADMIN"), reportController.generateExcel);

// PDF de um registro (todos logados)
router.get("/pdf/:id", reportController.generateRecordPDF);

// PDF resumo de fornecedor (todos logados)
router.get("/supplier/:id", reportController.generateSupplierPDF);

module.exports = router;