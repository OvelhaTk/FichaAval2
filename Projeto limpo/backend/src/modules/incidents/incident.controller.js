const { PrismaClient } = require('@prisma/client');
const logger = require('../../utils/logger');
const EmailService = require('../../services/email.service'); // O serviço de e-mail que criamos

const prisma = new PrismaClient();

const IncidentController = {
  /**
   * Registra um novo incidente e alerta a diretoria se for grave
   */
  async create(req, res) {
    const { supplierId, recordId, title, description, severity, category } = req.body;
    const { tenantId, id: userId, fullName: reporterName } = req.user;

    try {
      const incident = await prisma.$transaction(async (tx) => {
        // 1. Cria o incidente atrelado ao Tenant e ao Fornecedor
        const newIncident = await tx.incident.create({
          data: {
            tenantId,
            supplierId,
            recordId, // Opcional: liga a um processo específico
            reportedById: userId,
            title,
            description,
            severity, // 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'
            category, // 'QUALITY', 'DELIVERY', 'DOCUMENTATION', etc.
            status: 'OPEN'
          },
          include: { supplier: true }
        });

        // 2. Auditoria do sistema
        await tx.auditLog.create({
          data: {
            userId,
            action: 'CREATE_INCIDENT',
            entity: 'Incident',
            entityId: newIncident.id,
            newData: newIncident
          }
        });

        // 3. Automação: Se for CRÍTICO ou ALTO, avisa os administradores na hora
        if (severity === 'CRITICAL' || severity === 'HIGH') {
          const admins = await tx.user.findMany({
            where: { tenantId, systemRole: 'ADMIN', isActive: true },
            select: { email: true, fullName: true }
          });

          // Dispara os alertas em background
          admins.forEach(admin => {
            if (admin.email) {
              EmailService.sendStepNotification(
                admin.email, 
                admin.fullName, 
                `INC-${newIncident.id}`, 
                `ALERTA DE SEGURANÇA: ${title} (Fornecedor: ${newIncident.supplier.legalName})`
              );
            }
          });
        }

        return newIncident;
      });

      return res.status(201).json(incident);
    } catch (error) {
      logger.error(`Erro ao criar incidente: ${error.message}`);
      return res.status(400).json({ error: 'Erro ao registrar incidente.' });
    }
  },

  /**
   * Lista incidentes com filtros inteligentes para a Dashboard
   */
  async list(req, res) {
    const { tenantId } = req.user;
    const { status, supplierId } = req.query;

    try {
      const incidents = await prisma.incident.findMany({
        where: { 
          tenantId,
          ...(status && { status }),
          ...(supplierId && { supplierId })
        },
        include: {
          supplier: { select: { legalName: true, cnpj: true } },
          reportedBy: { select: { fullName: true } }
        },
        orderBy: { createdAt: 'desc' }
      });

      return res.json(incidents);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao listar incidentes.' });
    }
  },

  /**
   * Atualiza status do incidente (ex: Resolver o problema)
   */
  async updateStatus(req, res) {
    const { id } = req.params;
    const { status, resolutionNotes } = req.body;
    const { tenantId } = req.user;

    try {
      const updated = await prisma.incident.update({
        where: { id, tenantId },
        data: { 
          status, 
          resolutionNotes,
          resolvedAt: status === 'RESOLVED' ? new Date() : null 
        }
      });
      return res.json(updated);
    } catch (error) {
      return res.status(400).json({ error: 'Erro ao atualizar incidente.' });
    }
  }
};

module.exports = IncidentController;