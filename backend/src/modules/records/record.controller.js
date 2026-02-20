const { PrismaClient } = require('@prisma/client');
const logger = require('../../utils/logger');
const EmailService = require('../../services/email.service');

const prisma = new PrismaClient();

const RecordController = {
  /**
   * 1. INÍCIO: Cria o Record e o coloca no primeiro passo do Workflow
   */
  async create(req, res) {
    const { supplierId, formSchemaId, workflowId, formData } = req.body;
    const { tenantId, id: userId } = req.user;

    try {
      const result = await prisma.$transaction(async (tx) => {
        const workflow = await tx.workflow.findFirst({
          where: { id: workflowId, tenantId },
          include: { steps: { orderBy: { order: 'asc' }, take: 1 } }
        });

        if (!workflow || workflow.steps.length === 0) throw new Error('Workflow sem passos.');

        const firstStep = workflow.steps[0];

        const record = await tx.record.create({
          data: {
            tenantId, supplierId, formSchemaId, workflowId,
            currentStepId: firstStep.id,
            createdById: userId,
            formData,
            status: 'IN_PROGRESS'
          }
        });

        await tx.recordHistory.create({
          data: {
            recordId: record.id,
            stepId: firstStep.id,
            userId,
            action: 'SUBMITTED',
            comments: 'Processo iniciado.',
            snapshotData: formData
          }
        });

        return record;
      });

      return res.status(201).json(result);
    } catch (error) {
      logger.error(`Erro ao criar record: ${error.message}`);
      return res.status(400).json({ error: error.message });
    }
  },

  /**
   * 2. MOVIMENTAÇÃO: Aprova/Reprova e Notifica o próximo da fila
   */
  async processAction(req, res) {
    const { recordId, action, comments, nextFormData } = req.body;
    const { id: userId, tenantId, allowedDepartments } = req.user;

    try {
      const result = await prisma.$transaction(async (tx) => {
        const record = await tx.record.findFirst({
          where: { id: recordId, tenantId },
          include: { 
            currentStep: true,
            workflow: { include: { steps: { orderBy: { order: 'asc' } } } }
          }
        });

        if (!record || !allowedDepartments.includes(record.currentStep.departmentId)) {
          throw new Error('Sem permissão para atuar neste departamento.');
        }

        let nextStep = null;
        let newStatus = record.status;

        if (action === 'APPROVE') {
          const currentIndex = record.workflow.steps.findIndex(s => s.id === record.currentStepId);
          nextStep = record.workflow.steps[currentIndex + 1];
          newStatus = nextStep ? 'IN_PROGRESS' : 'APPROVED';
        } else {
          newStatus = 'REJECTED';
        }

        const updatedRecord = await tx.record.update({
          where: { id: recordId },
          data: {
            currentStepId: nextStep ? nextStep.id : null,
            status: newStatus,
            formData: nextFormData || record.formData,
            updatedAt: new Date()
          }
        });

        await tx.recordHistory.create({
          data: {
            recordId,
            stepId: record.currentStepId,
            userId,
            action: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
            comments,
            snapshotData: record.formData
          }
        });

        // NOTIFICAÇÃO: Busca e-mails do próximo departamento
        if (action === 'APPROVE' && nextStep) {
          const targetUsers = await tx.user.findMany({
            where: { tenantId, departmentId: nextStep.departmentId, isActive: true },
            select: { email: true, fullName: true }
          });

          targetUsers.forEach(u => {
            if (u.email) EmailService.sendStepNotification(u.email, u.fullName, recordId, nextStep.name);
          });
        }

        return updatedRecord;
      });

      return res.json(result);
    } catch (error) {
      logger.error(`Erro no processamento BPM: ${error.message}`);
      return res.status(400).json({ error: error.message });
    }
  },

  /**
   * 3. LISTAGEM: Filtra pelo Escopo Dinâmico (Allowed Departments)
   */
  async list(req, res) {
    const { tenantId, allowedDepartments } = req.user;
    try {
      const records = await prisma.record.findMany({
        where: { 
          tenantId,
          currentStep: { departmentId: { in: allowedDepartments } } 
        },
        include: {
          supplier: { select: { legalName: true, cnpj: true } },
          workflow: { select: { name: true } },
          currentStep: { select: { name: true } },
          history: { include: { user: { select: { fullName: true } } } }
        },
        orderBy: { createdAt: 'desc' }
      });
      return res.json(records);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao listar registros.' });
    }
  }
};

module.exports = RecordController;