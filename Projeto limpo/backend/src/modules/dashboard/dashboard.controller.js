const { PrismaClient } = require('@prisma/client');
const logger = require('../../utils/logger');

const prisma = new PrismaClient();

const DashboardController = {
  /**
   * Obtém métricas consolidadas baseadas no escopo de departamentos do usuário
   */
  async getMetrics(req, res) {
    const { tenantId, allowedDepartments } = req.user;

    try {
      // Executamos múltiplas consultas em paralelo para performance
      const [
        totalPending,
        totalApproved,
        totalRejected,
        recentHistory
      ] = await Promise.all([
        // 1. Contagem de processos pendentes no escopo do usuário
        prisma.record.count({
          where: {
            tenantId,
            status: 'IN_PROGRESS',
            currentStep: { departmentId: { in: allowedDepartments } }
          }
        }),

        // 2. Total de processos finalizados com sucesso
        prisma.record.count({
          where: {
            tenantId,
            status: 'APPROVED',
            // Para aprovados, verificamos se o usuário teve participação via histórico
            history: { some: { userId: req.user.id } }
          }
        }),

        // 3. Total de processos rejeitados
        prisma.record.count({
          where: {
            tenantId,
            status: 'REJECTED',
            history: { some: { userId: req.user.id } }
          }
        }),

        // 4. Últimas 5 atividades no histórico do escopo
        prisma.recordHistory.findMany({
          where: {
            record: {
              tenantId,
              currentStep: { departmentId: { in: allowedDepartments } }
            }
          },
          include: {
            record: { include: { supplier: true } },
            user: { select: { fullName: true } },
            step: true
          },
          orderBy: { createdAt: 'desc' },
          take: 5
        })
      ]);

      return res.json({
        stats: {
          pending: totalPending,
          approved: totalApproved,
          rejected: totalRejected
        },
        recentActivities: recentHistory
      });
    } catch (error) {
      logger.error(`Erro ao buscar métricas da dashboard: ${error.message}`);
      return res.status(500).json({ error: 'Erro ao processar dados da dashboard.' });
    }
  },

  /**
   * Retorna dados para o gráfico de volume por departamento
   */
  async getVolumeByDepartment(req, res) {
    const { tenantId, allowedDepartments } = req.user;

    try {
      const volume = await prisma.workflowStep.findMany({
        where: {
          departmentId: { in: allowedDepartments },
          workflow: { tenantId }
        },
        select: {
          name: true,
          _count: {
            select: { recordsAtStep: true }
          }
        }
      });

      // Formata os dados para o gráfico do frontend
      const chartData = volume.map(item => ({
        label: item.name,
        value: item._count.recordsAtStep
      }));

      return res.json(chartData);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao gerar dados do gráfico.' });
    }
  }
};

module.exports = DashboardController;