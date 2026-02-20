const { PrismaClient } = require('@prisma/client');
const logger = require('../../utils/logger'); // Mantém o padrão de logs do legado

const prisma = new PrismaClient();

const FormController = {
  /**
   * Cria um novo FormSchema com Seções e Campos (Transação Atómica)
   */
  async create(req, res) {
    const { name, description, schema, styles, sections } = req.body;
    const { tenantId } = req.user;

    try {
      const result = await prisma.$transaction(async (tx) => {
        // 1. Cria a base do Formulário
        const formSchema = await tx.formSchema.create({
          data: {
            name,
            description,
            schema, // JSON bruto do FormBuilder
            styles,
            tenantId,
            // Se houver seções e campos estruturados no body, cria-os aqui
            sections: {
              create: sections?.map(section => ({
                name: section.name,
                description: section.description,
                sortOrder: section.sortOrder,
                fields: {
                  create: section.fields?.map(field => ({
                    fieldKey: field.fieldKey,
                    label: field.label,
                    fieldType: field.fieldType,
                    isRequired: field.isRequired,
                    sortOrder: field.sortOrder,
                    config: field.config
                  }))
                }
              }))
            }
          },
          include: {
            sections: { include: { fields: true } }
          }
        });

        // 2. Auditoria (Padrão legado)
        await tx.auditLog.create({
          data: {
            userId: req.user.id,
            action: 'CREATE_FORM_SCHEMA',
            entity: 'FormSchema',
            entityId: formSchema.id,
            newData: formSchema,
            ipAddress: req.auditData?.ip,
            userAgent: req.auditData?.userAgent
          }
        });

        return formSchema;
      });

      return res.status(201).json(result);
    } catch (error) {
      logger.error(`Erro ao criar esquema de formulário: ${error.message}`);
      return res.status(400).json({ error: 'Erro ao processar criação do formulário.' });
    }
  },

  /**
   * Lista apenas os formulários da empresa (Tenant) logada
   */
  async list(req, res) {
    try {
      const forms = await prisma.formSchema.findMany({
        where: { 
          tenantId: req.tenantId,
          isActive: true 
        },
        orderBy: { updatedAt: 'desc' }
      });
      return res.json(forms);
    } catch (error) {
      logger.error(`Erro ao listar formulários: ${error.message}`);
      return res.status(500).json({ error: 'Erro ao procurar formulários.' });
    }
  },

  /**
   * Obtém os detalhes de um formulário específico com todos os campos
   */
  async getById(req, res) {
    const { id } = req.params;
    try {
      const form = await prisma.formSchema.findFirst({
        where: { 
          id, 
          tenantId: req.tenantId // Trava de segurança Multi-Tenant
        },
        include: {
          sections: {
            orderBy: { sortOrder: 'asc' },
            include: {
              fields: { orderBy: { sortOrder: 'asc' } }
            }
          }
        }
      });

      if (!form) return res.status(404).json({ error: 'Formulário não encontrado.' });
      
      return res.json(form);
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao carregar detalhes do formulário.' });
    }
  },

  /**
   * Desativa um formulário (Soft Delete)
   */
  async delete(req, res) {
    const { id } = req.params;
    try {
      await prisma.formSchema.updateMany({
        where: { id, tenantId: req.tenantId },
        data: { isActive: false }
      });
      return res.status(204).send();
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao desativar formulário.' });
    }
  }
};

module.exports = FormController;