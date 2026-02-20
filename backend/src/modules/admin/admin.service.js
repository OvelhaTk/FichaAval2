// ============================================
// SERVICO DO PAINEL ADMINISTRATIVO
// Arquivo: backend/src/modules/admin/admin.service.js
//
// Conforme Secao 11 da especificacao:
// - Gerenciar configuracoes do sistema
// - Visualizar audit logs
// - Restaurar registros deletados
// - Gerenciar tenant (empresa)
// - Limpeza de sessoes expiradas
// - Estatisticas do sistema
// ============================================

const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const {
  paginate,
  paginatedResponse,
  isValidUUID,
  formatDateTimeBR,
} = require("../../utils/helpers");

// ============================================
// 1. AUDIT LOGS
// ============================================

async function getAuditLogs(tenantId, query) {
  try {
    const { page, limit, skip } = paginate(query);

    const where = {};

    // Filtro por usuario
    if (query.userId) where.userId = query.userId;

    // Filtro por acao
    if (query.action) where.action = { contains: query.action, mode: "insensitive" };

    // Filtro por entidade
    if (query.entity) where.entity = { contains: query.entity, mode: "insensitive" };

    // Filtro por data
    if (query.dateFrom || query.dateTo) {
      where.createdAt = {};
      if (query.dateFrom) where.createdAt.gte = new Date(query.dateFrom);
      if (query.dateTo) {
        const end = new Date(query.dateTo);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: { fullName: true, username: true, role: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return paginatedResponse(logs, total, page, limit);
  } catch (error) {
    logger.error("Erro ao buscar audit logs", { error: error.message });
    throw error;
  }
}

// ============================================
// 2. REGISTROS DELETADOS (Repositorio)
// ============================================

async function getDeletedRecords(tenantId, query) {
  try {
    const { page, limit, skip } = paginate(query);

    const [records, total] = await Promise.all([
      prisma.deletedRecord.findMany({
        include: {
          evaluationRecord: {
            select: {
              id: true,
              invoiceNumber: true,
              supplier: { select: { legalName: true, cnpj: true } },
            },
          },
          deletedBy: {
            select: { fullName: true, username: true },
          },
        },
        orderBy: { deletedAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.deletedRecord.count(),
    ]);

    return paginatedResponse(records, total, page, limit);
  } catch (error) {
    logger.error("Erro ao buscar deletados", { error: error.message });
    throw error;
  }
}

// ============================================
// 3. RESTAURAR REGISTRO DELETADO
// ============================================

async function restoreDeletedRecord(deletedRecordId, userId) {
  try {
    if (!isValidUUID(deletedRecordId)) {
      return { success: false, message: "ID invalido." };
    }

    const deletedRecord = await prisma.deletedRecord.findUnique({
      where: { id: deletedRecordId },
    });

    if (!deletedRecord) {
      return { success: false, message: "Registro deletado nao encontrado." };
    }

    // Recriar a avaliacao do estagio
    if (deletedRecord.originalData && deletedRecord.stage) {
      const original = typeof deletedRecord.originalData === 'string'
        ? JSON.parse(deletedRecord.originalData)
        : deletedRecord.originalData;

      await prisma.stageEvaluation.create({
        data: {
          evaluationRecordId: deletedRecord.evaluationRecordId,
          stage: deletedRecord.stage,
          evaluatorId: original.evaluatorId || userId,
          responses: original.responses || {},
          observations: original.observations || null,
          averageScore: original.averageScore || null,
          isComplete: true,
          completedAt: original.completedAt ? new Date(original.completedAt) : new Date(),
        },
      });

      // Atualizar status do registro principal
      const statusMap = {
        SUPPLIES: "EVALUATED_SUPPLIES",
        PURCHASING: "EVALUATED_PURCHASING",
        FINANCE: "COMPLETED",
      };

      const updateData = {
        status: statusMap[deletedRecord.stage] || "NEW",
      };

      if (deletedRecord.stage === "FINANCE") {
        updateData.isLocked = true;
        updateData.lockedAt = new Date();
      }

      await prisma.evaluationRecord.update({
        where: { id: deletedRecord.evaluationRecordId },
        data: updateData,
      });
    }

    // Remover do repositorio de deletados
    await prisma.deletedRecord.delete({
      where: { id: deletedRecordId },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: "RECORD_RESTORED",
        entity: "DeletedRecord",
        entityId: deletedRecordId,
        newData: {
          evaluationRecordId: deletedRecord.evaluationRecordId,
          stage: deletedRecord.stage,
          restoredBy: userId,
        },
      },
    });

    logger.audit(userId, "RECORD_RESTORED", "DeletedRecord", deletedRecordId);

    return {
      success: true,
      message: "Registro restaurado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao restaurar registro", { error: error.message });
    throw error;
  }
}

// ============================================
// 4. CONFIGURACOES DO SISTEMA
// ============================================

async function getSettings(tenantId) {
  try {
    const settings = await prisma.systemSetting.findMany({
      where: { tenantId },
      orderBy: [{ group: "asc" }, { key: "asc" }],
    });
    return settings;
  } catch (error) {
    logger.error("Erro ao buscar configuracoes", { error: error.message });
    throw error;
  }
}

async function updateSetting(tenantId, key, value, userId) {
  try {
    const setting = await prisma.systemSetting.upsert({
      where: { tenantId_key: { tenantId, key } },
      update: { value },
      create: { tenantId, key, value, group: "custom" },
    });

    await prisma.auditLog.create({
      data: {
        userId,
        action: "SETTING_UPDATED",
        entity: "SystemSetting",
        entityId: setting.id,
        newData: { key, value },
      },
    });

    return {
      success: true,
      data: setting,
      message: "Configuracao atualizada.",
    };
  } catch (error) {
    logger.error("Erro ao atualizar configuracao", { error: error.message });
    throw error;
  }
}

// ============================================
// 5. GERENCIAR TENANT (Empresa)
// ============================================

async function getTenant(tenantId) {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    return tenant;
  } catch (error) {
    logger.error("Erro ao buscar tenant", { error: error.message });
    throw error;
  }
}

async function updateTenant(tenantId, data, userId) {
  try {
    const updateData = {};

    if (data.name) updateData.name = data.name.trim();
    if (data.tradeName !== undefined) updateData.tradeName = data.tradeName;
    if (data.cnpj) updateData.cnpj = data.cnpj.replace(/\D/g, "");
    if (data.email) updateData.email = data.email;
    if (data.phone) updateData.phone = data.phone;
    if (data.address) updateData.address = data.address;
    if (data.logo !== undefined) updateData.logo = data.logo;
    if (data.primaryColor) updateData.primaryColor = data.primaryColor;
    if (data.secondaryColor) updateData.secondaryColor = data.secondaryColor;

    const updated = await prisma.tenant.update({
      where: { id: tenantId },
      data: updateData,
    });

    await prisma.auditLog.create({
      data: {
        userId,
        action: "TENANT_UPDATED",
        entity: "Tenant",
        entityId: tenantId,
        newData: updateData,
      },
    });

    return { success: true, data: updated, message: "Dados da empresa atualizados." };
  } catch (error) {
    logger.error("Erro ao atualizar tenant", { error: error.message });
    throw error;
  }
}

// ============================================
// 6. ESTATISTICAS DO SISTEMA
// ============================================

async function getSystemStats(tenantId) {
  try {
    const [
      totalUsers,
      activeUsers,
      totalSuppliers,
      totalRecords,
      totalSessions,
      activeSessions,
      totalAuditLogs,
      totalDeletedRecords,
      cnpjRegistryTotal,
    ] = await Promise.all([
      prisma.user.count({ where: { tenantId, deletedAt: null } }),
      prisma.user.count({ where: { tenantId, deletedAt: null, isActive: true } }),
      prisma.supplier.count({ where: { tenantId, deletedAt: null } }),
      prisma.evaluationRecord.count({ where: { tenantId, deletedAt: null } }),
      prisma.userSession.count({ where: { userId: { not: undefined } } }),
      prisma.userSession.count({ where: { isActive: true } }),
      prisma.auditLog.count(),
      prisma.deletedRecord.count(),
      prisma.cnpjRegistry.count(),
    ]);

    return {
      users: { total: totalUsers, active: activeUsers },
      suppliers: { total: totalSuppliers },
      evaluations: { total: totalRecords },
      sessions: { total: totalSessions, active: activeSessions },
      auditLogs: { total: totalAuditLogs },
      deletedRecords: { total: totalDeletedRecords },
      cnpjRegistry: { total: cnpjRegistryTotal },
      serverTime: new Date().toISOString(),
    };
  } catch (error) {
    logger.error("Erro nas stats do sistema", { error: error.message });
    throw error;
  }
}

// ============================================
// 7. LIMPEZA DE SESSOES EXPIRADAS
// ============================================

async function cleanExpiredSessions(userId) {
  try {
    const result = await prisma.userSession.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date() } },
          { isActive: false },
        ],
      },
    });

    if (result.count > 0) {
      await prisma.auditLog.create({
        data: {
          userId,
          action: "SESSIONS_CLEANED",
          entity: "UserSession",
          newData: { removedCount: result.count },
        },
      });
    }

    return {
      success: true,
      message: result.count + " sessao(oes) removida(s).",
      count: result.count,
    };
  } catch (error) {
    logger.error("Erro ao limpar sessoes", { error: error.message });
    throw error;
  }
}

module.exports = {
  getAuditLogs,
  getDeletedRecords,
  restoreDeletedRecord,
  getSettings,
  updateSetting,
  getTenant,
  updateTenant,
  getSystemStats,
  cleanExpiredSessions,
};