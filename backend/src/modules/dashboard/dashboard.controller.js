// ============================================
// CONTROLLER DO DASHBOARD EXECUTIVO
// Arquivo: backend/src/modules/dashboard/dashboard.controller.js
// ============================================

const dashboardService = require("./dashboard.service");
const { successResponse, errorResponse } = require("../../utils/helpers");
const logger = require("../../utils/logger");

async function getOverview(req, res) {
  try {
    const result = await dashboardService.getOverview(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Resumo geral.", result));
  } catch (error) {
    logger.error("Erro no overview", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getTopSuppliers(req, res) {
  try {
    const result = await dashboardService.getTopSuppliers(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Fornecedores mais avaliados.", result));
  } catch (error) {
    logger.error("Erro no top suppliers", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getSupplierRanking(req, res) {
  try {
    const result = await dashboardService.getSupplierRanking(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Ranking de fornecedores.", result));
  } catch (error) {
    logger.error("Erro no ranking", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getScoreEvolution(req, res) {
  try {
    const result = await dashboardService.getScoreEvolution(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Evolucao de notas.", result));
  } catch (error) {
    logger.error("Erro na evolucao", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getIncidentsByType(req, res) {
  try {
    const result = await dashboardService.getIncidentsByType(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Incidentes por tipo.", result));
  } catch (error) {
    logger.error("Erro nos incidentes", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getClassificationSummary(req, res) {
  try {
    const result = await dashboardService.getClassificationSummary(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Resumo de classificacoes.", result));
  } catch (error) {
    logger.error("Erro nas classificacoes", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getRiskAlerts(req, res) {
  try {
    const result = await dashboardService.getRiskAlerts(req.user.tenantId);
    return res.status(200).json(successResponse("Alertas de risco.", result));
  } catch (error) {
    logger.error("Erro nos alertas", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getCnpjRegistryStats(req, res) {
  try {
    const result = await dashboardService.getCnpjRegistryStats();
    return res.status(200).json(successResponse("Estatisticas da base global de CNPJ.", result));
  } catch (error) {
    logger.error("Erro nas stats CNPJ", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

module.exports = {
  getOverview, getTopSuppliers, getSupplierRanking, getScoreEvolution,
  getIncidentsByType, getClassificationSummary, getRiskAlerts, getCnpjRegistryStats,
};