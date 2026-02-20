// ============================================
// SERVICO DO DASHBOARD EXECUTIVO
// Arquivo: backend/src/modules/dashboard/dashboard.service.js
//
// Conforme Secao 7 da especificacao:
// - Fornecedores mais avaliados
// - Melhores e piores por periodo
// - Evolucao de notas no tempo
// - Volume de NFs por departamento
// - Tipos de incidentes mais comuns
// - Alertas de risco operacional
// ============================================

const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const { formatCNPJ } = require("../../utils/helpers");

// ============================================
// 1. RESUMO GERAL (Cards do topo)
// ============================================

async function getOverview(tenantId, query) {
  try {
    const { dateFrom, dateTo } = query;

    const dateFilter = {};
    if (dateFrom) dateFilter.gte = new Date(dateFrom);
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      dateFilter.lte = end;
    }

    const createdAtFilter = Object.keys(dateFilter).length > 0
      ? { createdAt: dateFilter }
      : {};

    const [
      totalSuppliers,
      activeSuppliers,
      totalRecords,
      recordsByStatus,
      totalIncidents,
    ] = await Promise.all([
      prisma.supplier.count({
        where: { tenantId, deletedAt: null },
      }),
      prisma.supplier.count({
        where: { tenantId, deletedAt: null, isActive: true },
      }),
      prisma.evaluationRecord.count({
        where: { tenantId, deletedAt: null, ...createdAtFilter },
      }),
      prisma.evaluationRecord.groupBy({
        by: ["status"],
        where: { tenantId, deletedAt: null, ...createdAtFilter },
        _count: { id: true },
      }),
      prisma.incident.count({
        where: {
          evaluationRecord: { tenantId, deletedAt: null },
          ...createdAtFilter,
        },
      }),
    ]);

    const statusCounts = {};
    recordsByStatus.forEach((r) => {
      statusCounts[r.status] = r._count.id;
    });

    const pendingTotal =
      (statusCounts.NEW || 0) +
      (statusCounts.EVALUATED_SUPPLIES || 0) +
      (statusCounts.EVALUATED_PURCHASING || 0);

    return {
      totalSuppliers,
      activeSuppliers,
      totalRecords,
      completedRecords: statusCounts.COMPLETED || 0,
      pendingRecords: pendingTotal,
      cancelledRecords: statusCounts.CANCELLED || 0,
      totalIncidents,
      statusBreakdown: statusCounts,
    };
  } catch (error) {
    logger.error("Erro no overview do dashboard", { error: error.message });
    throw error;
  }
}

// ============================================
// 2. FORNECEDORES MAIS AVALIADOS
// ============================================

async function getTopSuppliers(tenantId, query) {
  try {
    const limit = parseInt(query.limit) || 10;

    const suppliers = await prisma.evaluationRecord.groupBy({
      by: ["supplierId"],
      where: { tenantId, deletedAt: null, status: "COMPLETED" },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: limit,
    });

    const detailed = await Promise.all(
      suppliers.map(async (s) => {
        const supplier = await prisma.supplier.findUnique({
          where: { id: s.supplierId },
          select: { legalName: true, tradeName: true, cnpj: true, city: true, state: true },
        });

        const avgScore = await prisma.stageEvaluation.aggregate({
          _avg: { averageScore: true },
          where: {
            evaluationRecord: { supplierId: s.supplierId, tenantId, deletedAt: null },
            isComplete: true,
            deletedAt: null,
          },
        });

        return {
          supplierId: s.supplierId,
          legalName: supplier ? supplier.legalName : "N/A",
          tradeName: supplier ? supplier.tradeName : null,
          cnpjFormatted: supplier ? formatCNPJ(supplier.cnpj) : "N/A",
          city: supplier ? supplier.city : null,
          state: supplier ? supplier.state : null,
          evaluationCount: s._count.id,
          averageScore: avgScore._avg.averageScore
            ? parseFloat(avgScore._avg.averageScore.toFixed(2))
            : null,
        };
      })
    );

    return detailed;
  } catch (error) {
    logger.error("Erro ao buscar top fornecedores", { error: error.message });
    throw error;
  }
}

// ============================================
// 3. MELHORES E PIORES FORNECEDORES
// ============================================

async function getSupplierRanking(tenantId, query) {
  try {
    const limit = parseInt(query.limit) || 10;
    const order = query.order === "worst" ? "asc" : "desc";

    const stages = await prisma.stageEvaluation.groupBy({
      by: ["evaluationRecordId"],
      where: {
        evaluationRecord: { tenantId, deletedAt: null, status: "COMPLETED" },
        isComplete: true,
        deletedAt: null,
      },
      _avg: { averageScore: true },
    });

    // Mapear para fornecedores
    const supplierScores = {};

    for (const stage of stages) {
      const record = await prisma.evaluationRecord.findUnique({
        where: { id: stage.evaluationRecordId },
        select: { supplierId: true },
      });

      if (record) {
        if (!supplierScores[record.supplierId]) {
          supplierScores[record.supplierId] = { total: 0, count: 0 };
        }
        if (stage._avg.averageScore) {
          supplierScores[record.supplierId].total += stage._avg.averageScore;
          supplierScores[record.supplierId].count += 1;
        }
      }
    }

    // Calcular media e ordenar
    const ranking = Object.entries(supplierScores)
      .map(([supplierId, data]) => ({
        supplierId,
        averageScore: parseFloat((data.total / data.count).toFixed(2)),
        evaluationCount: data.count,
      }))
      .sort((a, b) =>
        order === "desc"
          ? b.averageScore - a.averageScore
          : a.averageScore - b.averageScore
      )
      .slice(0, limit);

    // Buscar dados do fornecedor
    const detailed = await Promise.all(
      ranking.map(async (r) => {
        const supplier = await prisma.supplier.findUnique({
          where: { id: r.supplierId },
          select: { legalName: true, tradeName: true, cnpj: true },
        });
        return {
          ...r,
          legalName: supplier ? supplier.legalName : "N/A",
          tradeName: supplier ? supplier.tradeName : null,
          cnpjFormatted: supplier ? formatCNPJ(supplier.cnpj) : "N/A",
        };
      })
    );

    return detailed;
  } catch (error) {
    logger.error("Erro no ranking de fornecedores", { error: error.message });
    throw error;
  }
}

// ============================================
// 4. EVOLUCAO DE NOTAS NO TEMPO
// ============================================

async function getScoreEvolution(tenantId, query) {
  try {
    const months = parseInt(query.months) || 6;
    const supplierId = query.supplierId || null;

    const results = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);

      const where = {
        evaluationRecord: {
          tenantId,
          deletedAt: null,
          createdAt: { gte: start, lte: end },
        },
        isComplete: true,
        deletedAt: null,
      };

      if (supplierId) {
        where.evaluationRecord.supplierId = supplierId;
      }

      const avg = await prisma.stageEvaluation.aggregate({
        _avg: { averageScore: true },
        _count: { id: true },
        where,
      });

      results.push({
        period: `${String(start.getMonth() + 1).padStart(2, "0")}/${start.getFullYear()}`,
        month: start.getMonth() + 1,
        year: start.getFullYear(),
        averageScore: avg._avg.averageScore
          ? parseFloat(avg._avg.averageScore.toFixed(2))
          : null,
        evaluationCount: avg._count.id,
      });
    }

    return results;
  } catch (error) {
    logger.error("Erro na evolucao de notas", { error: error.message });
    throw error;
  }
}

// ============================================
// 5. INCIDENTES POR TIPO
// ============================================

async function getIncidentsByType(tenantId, query) {
  try {
    const incidents = await prisma.incident.groupBy({
      by: ["type", "severity"],
      where: {
        evaluationRecord: { tenantId, deletedAt: null },
      },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
    });

    return incidents.map((i) => ({
      type: i.type,
      severity: i.severity,
      count: i._count.id,
    }));
  } catch (error) {
    logger.error("Erro nos incidentes por tipo", { error: error.message });
    throw error;
  }
}

// ============================================
// 6. CLASSIFICACOES FINAIS
// ============================================

async function getClassificationSummary(tenantId, query) {
  try {
    const classifications = await prisma.evaluationRecord.groupBy({
      by: ["finalClassification"],
      where: {
        tenantId,
        deletedAt: null,
        status: "COMPLETED",
        finalClassification: { not: null },
      },
      _count: { id: true },
    });

    const total = classifications.reduce((sum, c) => sum + c._count.id, 0);

    return classifications.map((c) => ({
      classification: c.finalClassification,
      count: c._count.id,
      percentage: total > 0 ? parseFloat(((c._count.id / total) * 100).toFixed(1)) : 0,
    }));
  } catch (error) {
    logger.error("Erro no resumo de classificacoes", { error: error.message });
    throw error;
  }
}

// ============================================
// 7. ALERTAS DE RISCO
// ============================================

async function getRiskAlerts(tenantId) {
  try {
    const alerts = [];

    // Fornecedores com media abaixo de 2.5
    const lowScoreSuppliers = await prisma.stageEvaluation.groupBy({
      by: ["evaluationRecordId"],
      where: {
        evaluationRecord: { tenantId, deletedAt: null, status: "COMPLETED" },
        isComplete: true,
        deletedAt: null,
        averageScore: { lt: 2.5 },
      },
      _count: { id: true },
    });

    if (lowScoreSuppliers.length > 0) {
      alerts.push({
        type: "LOW_SCORE",
        severity: "HIGH",
        message: `${lowScoreSuppliers.length} avaliacao(oes) com nota abaixo de 2.5`,
        count: lowScoreSuppliers.length,
      });
    }

    // Incidentes criticos recentes (ultimos 30 dias)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const criticalIncidents = await prisma.incident.count({
      where: {
        evaluationRecord: { tenantId, deletedAt: null },
        severity: "CRITICAL",
        createdAt: { gte: thirtyDaysAgo },
      },
    });

    if (criticalIncidents > 0) {
      alerts.push({
        type: "CRITICAL_INCIDENTS",
        severity: "CRITICAL",
        message: `${criticalIncidents} incidente(s) critico(s) nos ultimos 30 dias`,
        count: criticalIncidents,
      });
    }

    // Registros pendentes ha mais de 7 dias
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const stalePending = await prisma.evaluationRecord.count({
      where: {
        tenantId,
        deletedAt: null,
        status: { in: ["NEW", "EVALUATED_SUPPLIES", "EVALUATED_PURCHASING"] },
        createdAt: { lt: sevenDaysAgo },
      },
    });

    if (stalePending > 0) {
      alerts.push({
        type: "STALE_RECORDS",
        severity: "MEDIUM",
        message: `${stalePending} registro(s) pendente(s) ha mais de 7 dias`,
        count: stalePending,
      });
    }

    // Fornecedores nao-conformes recorrentes
    const nonConforming = await prisma.evaluationRecord.groupBy({
      by: ["supplierId"],
      where: {
        tenantId,
        deletedAt: null,
        finalClassification: "NON_CONFORMING",
      },
      _count: { id: true },
      having: { id: { _count: { gte: 3 } } },
    });

    if (nonConforming.length > 0) {
      alerts.push({
        type: "RECURRENT_NON_CONFORMING",
        severity: "HIGH",
        message: `${nonConforming.length} fornecedor(es) com 3+ avaliacoes nao-conformes`,
        count: nonConforming.length,
      });
    }

    return alerts;
  } catch (error) {
    logger.error("Erro nos alertas de risco", { error: error.message });
    throw error;
  }
}

// ============================================
// 8. ESTATISTICAS DA BASE GLOBAL DE CNPJ
// ============================================

async function getCnpjRegistryStats() {
  try {
    const total = await prisma.cnpjRegistry.count();
    const topHits = await prisma.cnpjRegistry.findMany({
      orderBy: { hitCount: "desc" },
      take: 10,
      select: {
        cnpj: true,
        legalName: true,
        hitCount: true,
        apiSource: true,
        city: true,
        state: true,
      },
    });

    const bySource = await prisma.cnpjRegistry.groupBy({
      by: ["apiSource"],
      _count: { id: true },
    });

    return {
      totalRegistros: total,
      topConsultados: topHits.map((t) => ({
        ...t,
        cnpjFormatted: formatCNPJ(t.cnpj),
      })),
      porFonte: bySource.map((s) => ({
        fonte: s.apiSource,
        quantidade: s._count.id,
      })),
    };
  } catch (error) {
    logger.error("Erro nas stats do CNPJ registry", { error: error.message });
    throw error;
  }
}

module.exports = {
  getOverview,
  getTopSuppliers,
  getSupplierRanking,
  getScoreEvolution,
  getIncidentsByType,
  getClassificationSummary,
  getRiskAlerts,
  getCnpjRegistryStats,
};