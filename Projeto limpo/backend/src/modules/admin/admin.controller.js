// ============================================
// CONTROLLER DO PAINEL ADMINISTRATIVO
// Arquivo: backend/src/modules/admin/admin.controller.js
// ============================================

const adminService = require("./admin.service");
const { successResponse, errorResponse } = require("../../utils/helpers");
const logger = require("../../utils/logger");

async function getAuditLogs(req, res) {
  try {
    const result = await adminService.getAuditLogs(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Audit logs.", result));
  } catch (error) {
    logger.error("Erro audit logs", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getDeletedRecords(req, res) {
  try {
    const result = await adminService.getDeletedRecords(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Registros deletados.", result));
  } catch (error) {
    logger.error("Erro deleted records", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function restoreRecord(req, res) {
  try {
    const result = await adminService.restoreDeletedRecord(req.params.id, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message));
  } catch (error) {
    logger.error("Erro restore", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getSettings(req, res) {
  try {
    const result = await adminService.getSettings(req.user.tenantId);
    return res.status(200).json(successResponse("Configuracoes.", result));
  } catch (error) {
    logger.error("Erro settings", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function updateSetting(req, res) {
  try {
    const { key, value } = req.body;
    if (!key) return res.status(400).json(errorResponse("Informe a chave."));
    const result = await adminService.updateSetting(req.user.tenantId, key, value, req.user.id);
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro update setting", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getTenant(req, res) {
  try {
    const result = await adminService.getTenant(req.user.tenantId);
    return res.status(200).json(successResponse("Dados da empresa.", result));
  } catch (error) {
    logger.error("Erro get tenant", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function updateTenant(req, res) {
  try {
    const result = await adminService.updateTenant(req.user.tenantId, req.body, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro update tenant", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getSystemStats(req, res) {
  try {
    const result = await adminService.getSystemStats(req.user.tenantId);
    return res.status(200).json(successResponse("Estatisticas do sistema.", result));
  } catch (error) {
    logger.error("Erro stats", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function cleanSessions(req, res) {
  try {
    const result = await adminService.cleanExpiredSessions(req.user.id);
    return res.status(200).json(successResponse(result.message, { count: result.count }));
  } catch (error) {
    logger.error("Erro clean sessions", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

module.exports = {
  getAuditLogs, getDeletedRecords, restoreRecord,
  getSettings, updateSetting,
  getTenant, updateTenant,
  getSystemStats, cleanSessions,
};