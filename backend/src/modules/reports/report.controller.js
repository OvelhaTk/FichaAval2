// ============================================
// CONTROLLER DE RELATORIOS
// Arquivo: backend/src/modules/reports/report.controller.js
// ============================================

const reportService = require("./report.service");
const { errorResponse } = require("../../utils/helpers");
const logger = require("../../utils/logger");

async function generateExcel(req, res) {
  try {
    const result = await reportService.generateExcelReport(req.user.tenantId, req.query);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    res.setHeader("Content-Type", result.contentType);
    res.setHeader("Content-Disposition", "attachment; filename=" + result.filename);
    return res.send(Buffer.from(result.data));
  } catch (error) {
    logger.error("Erro ao gerar Excel", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno ao gerar relatorio Excel."));
  }
}

async function generateRecordPDF(req, res) {
  try {
    const result = await reportService.generateRecordPDF(req.user.tenantId, req.params.id);
    if (!result.success) return res.status(404).json(errorResponse(result.message));
    res.setHeader("Content-Type", result.contentType);
    res.setHeader("Content-Disposition", "attachment; filename=" + result.filename);
    return res.send(Buffer.from(result.data));
  } catch (error) {
    logger.error("Erro ao gerar PDF", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno ao gerar PDF."));
  }
}

async function generateSupplierPDF(req, res) {
  try {
    const result = await reportService.generateSupplierSummaryPDF(req.user.tenantId, req.params.id);
    if (!result.success) return res.status(404).json(errorResponse(result.message));
    res.setHeader("Content-Type", result.contentType);
    res.setHeader("Content-Disposition", "attachment; filename=" + result.filename);
    return res.send(Buffer.from(result.data));
  } catch (error) {
    logger.error("Erro ao gerar PDF fornecedor", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno ao gerar PDF."));
  }
}

module.exports = { generateExcel, generateRecordPDF, generateSupplierPDF };