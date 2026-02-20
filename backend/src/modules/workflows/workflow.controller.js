const { PrismaClient } = require('@prisma/client');
const logger = require('../../utils/logger'); // Mantendo seu padrão de log

const prisma = new PrismaClient();

const WorkflowController = {
  /**
   * Cria um novo Workflow e seus passos de forma atómica
   */
  async create(req, res) {
    const { name, description, formSchemaId, steps } = req.body;
    const { tenantId, id: userId } = req.user; // Extraído do nosso novo middleware

    try {
      // Iniciamos uma transação para garantir que tudo seja criado ou nada seja criado
      const result = await prisma.$transaction(async (tx) => {
        const workflow = await tx.workflow.create({
          data: {
            name,
            description,
            formSchemaId,
            tenantId,
            steps: {
              create: steps.map((step, index) => ({
                name: step.name,
                order: index + 1, // Define a ordem automaticamente se não enviada
                departmentId: step.departmentId,
                isFinal: step.isFinal || false,
                requireSign: step.requireSign || false,
              })),
            },
          },
          include: { steps: true },
        });

        // Auditoria: Registra quem criou o workflow (baseado no seu AuditLog)
        await tx.auditLog.create({
          data: {
            userId,
            action: 'CREATE_WORKFLOW',
            entity: 'Workflow',
            entityId: workflow.id,
            newData: workflow,
            ipAddress: req.auditData?.ip,
            userAgent: req.auditData?.userAgent,
          },
        });

        return workflow;
      });

      return res.status(201).json(result);
    } catch (error) {
      logger.error(`Erro ao criar workflow: ${error.message}`); //
      return res.status(500).json({ error: 'Falha interna ao criar workflow dinâmico.' });
    }
  },

  /**
   * Lista todos os workflows do Tenant (Empresa) atual
   */
  async list(req, res) {
    try {
      const workflows = await prisma.workflow.findMany({
        where: { 
          tenantId: req.tenantId, 
          isActive: true 
        },
        include: {
          steps: {
            orderBy: { order: 'asc' },
            include: { department: true }
          },
          formSchema: {
            select: { name: true, version: true }
          }
        }
      });

      return res.json(workflows);
    } catch (error) {
      logger.error(`Erro ao listar workflows: ${error.message}`);
      return res.status(500).json({ error: 'Erro ao recuperar fluxos de trabalho.' });
    }
  },

  /**
   * Lógica de Transição: Aprova um passo e move o Record para o próximo
   */
  async approveStep(req, res) {
    const { recordId, comments } = req.body;
    const { tenantId, id: userId, departmentId } = req.user;

    try {
      const result = await prisma.$transaction(async (tx) => {
        // 1. Busca o registro atual e valida se o usuário pertence ao departamento responsável
        const record = await tx.record.findFirst({
          where: { id: recordId, tenantId },
          include: { currentStep: true, workflow: { include: { steps: true } } }
        });

        if (!record || record.currentStep.departmentId !== departmentId) {
          throw new Error('Usuário não tem permissão para aprovar este passo.');
        }

        // 2. Identifica o próximo passo baseado na ordem (order)
        const nextStep = record.workflow.steps.find(s => s.order === record.currentStep.order + 1);

        // 3. Atualiza o registro
        const updatedRecord = await tx.record.update({
          where: { id: recordId },
          data: {
            currentStepId: nextStep ? nextStep.id : record.currentStepId,
            status: nextStep ? 'IN_PROGRESS' : 'APPROVED'
          }
        });

        // 4. Registra no Histórico BPM (Nova tabela de auditoria processual)
        await tx.recordHistory.create({
          data: {
            recordId,
            stepId: record.currentStepId,
            userId,
            action: 'APPROVED',
            comments,
            snapshotData: record.formData
          }
        });

        return updatedRecord;
      });

      return res.json(result);
    } catch (error) {
      logger.error(`Erro na aprovação de etapa: ${error.message}`);
      return res.status(400).json({ error: error.message });
    }
  }
};

module.exports = WorkflowController;