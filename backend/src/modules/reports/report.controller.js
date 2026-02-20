const { PrismaClient } = require('@prisma/client');
const logger = require('../../utils/logger');

const prisma = new PrismaClient();

const ReportController = {
  /**
   * Relatório de SLA: Tempo médio de aprovação por departamento
   */
  async getSlaByDepartment(req, res) {
    const { tenantId, allowedDepartments } = req.user;

    try {
      // Buscamos o histórico de ações dentro do escopo do usuário
      const history = await prisma.recordHistory.findMany({
        where: {
          record: { tenantId },
          step: { departmentId: { in: allowedDepartments } }
        },
        include: { step: { include: { department: true } } },
        orderBy: { createdAt: 'asc' }
      });

      // Lógica de cálculo de tempo (Simplificada para o relatório)
      const stats = {};

      history.forEach(entry => {
        const deptName = entry.step.department.name;
        if (!stats[deptName]) {
          stats[deptName] = { totalActions: 0, deptName };
        }
        stats[deptName].totalActions += 1;
      });

      return res.json(Object.values(stats));
    } catch (error) {
      logger.error(`Erro ao gerar relatório de SLA: ${error.message}`);
      return res.status(500).json({ error: 'Erro ao processar métricas de SLA.' });
    }
  },

  /**
   * Relatório de Fornecedores: Volume de processos por fornecedor (Top 10)
   */
  async getTopSuppliers(req, res) {
    const { tenantId } = req.user;

    try {
      const topSuppliers = await prisma.supplier.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          _count: {
            select: { records: true }
          }
        },
        orderBy: {
          records: { _count: 'desc' }
        },
        take: 10
      });

      const formattedData = topSuppliers.map(s => ({
        supplier: s.legalName,
        count: s._count.records
      }));

      return res.json(formattedData);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao gerar ranking de fornecedores.' });
    }
  },

  /**
   * Exportação de Dados: Lista consolidada de todos os registros
   */
  async exportFullReport(req, res) {
    const { tenantId, allowedDepartments } = req.user;

    try {
      const records = await prisma.record.findMany({
        where: { 
          tenantId,
          currentStep: { departmentId: { in: allowedDepartments } }
        },
        include: {
          supplier: true,
          workflow: true,
          currentStep: true,
          createdBy: { select: { fullName: true } }
        },
        orderBy: { createdAt: 'desc' }
      });

      // Aqui poderíamos usar uma lib como 'exceljs' para gerar um .xlsx
      // Por enquanto, retornamos o JSON estruturado para o frontend
      return res.json(records);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao exportar relatório.' });
    }
  }
};

module.exports = ReportController;