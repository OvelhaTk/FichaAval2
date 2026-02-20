// ============================================
// CONTROLLER DE ANEXOS
// Arquivo: backend/src/modules/attachments/attachment.controller.js
// ============================================

const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const { isValidUUID } = require("../../utils/helpers");

const AttachmentController = {
  /**
   * Upload de anexo para um registro
   */
  async upload(req, res) {
    try {
      // Verificar se o arquivo foi enviado
      if (!req.file) {
        return res.status(400).json({ error: "Nenhum arquivo foi enviado." });
      }

      const { recordId } = req.body;
      const { user } = req;

      // Validar IDs
      if (!isValidUUID(recordId)) {
        return res.status(400).json({ error: "ID de registro inválido." });
      }

      if (!isValidUUID(user.id)) {
        return res.status(400).json({ error: "ID de usuário inválido." });
      }

      // Verificar se o registro existe e pertence ao tenant
      const record = await prisma.record.findFirst({
        where: {
          id: recordId,
          tenantId: user.tenantId,
        },
      });

      if (!record) {
        return res.status(404).json({ error: "Registro não encontrado." });
      }

      // Salvar informações do anexo no banco
      const attachment = await prisma.attachment.create({
        data: {
          recordId,
          fileName: req.file.filename,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          fileSize: req.file.size,
          filePath: req.file.path,
          uploadedById: user.id,
        },
      });

      // Log de auditoria
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "ATTACHMENT_UPLOADED",
          entity: "Attachment",
          entityId: attachment.id,
          newData: {
            fileName: req.file.originalname,
            recordId,
          },
        },
      });

      logger.audit(
        user.id,
        "ATTACHMENT_UPLOADED",
        "Attachment",
        attachment.id,
        { fileName: req.file.originalname }
      );

      return res.status(201).json({
        message: "Anexo salvo com sucesso.",
        data: attachment,
      });
    } catch (error) {
      logger.error("Erro ao fazer upload de anexo", {
        error: error.message,
        stack: error.stack,
      });
      return res
        .status(500)
        .json({ error: "Erro interno ao processar upload." });
    }
  },

  /**
   * Listar anexos de um registro
   */
  async listByRecord(req, res) {
    try {
      const { recordId } = req.params;
      const { user } = req;

      if (!isValidUUID(recordId)) {
        return res.status(400).json({ error: "ID de registro inválido." });
      }

      // Verificar se o registro existe e pertence ao tenant
      const record = await prisma.record.findFirst({
        where: {
          id: recordId,
          tenantId: user.tenantId,
        },
      });

      if (!record) {
        return res.status(404).json({ error: "Registro não encontrado." });
      }

      const attachments = await prisma.attachment.findMany({
        where: {
          recordId,
          deletedAt: null,
        },
        include: {
          uploadedBy: {
            select: {
              id: true,
              fullName: true,
              username: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return res.json(attachments);
    } catch (error) {
      logger.error("Erro ao listar anexos", { error: error.message });
      return res.status(500).json({ error: "Erro ao listar anexos." });
    }
  },

  /**
   * Download de anexo
   */
  async download(req, res) {
    try {
      const { id } = req.params;
      const { user } = req;

      if (!isValidUUID(id)) {
        return res.status(400).json({ error: "ID de anexo inválido." });
      }

      const attachment = await prisma.attachment.findFirst({
        where: {
          id,
          deletedAt: null,
        },
        include: {
          record: {
            select: {
              tenantId: true,
            },
          },
        },
      });

      if (!attachment) {
        return res.status(404).json({ error: "Anexo não encontrado." });
      }

      // Verificar se o anexo pertence ao tenant do usuário
      if (attachment.record.tenantId !== user.tenantId) {
        return res.status(403).json({ error: "Acesso negado." });
      }

      // Caminho físico do arquivo
      const filePath = attachment.filePath;

      // Verificar se o arquivo existe
      const fs = require("fs");
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: "Arquivo físico não encontrado." });
      }

      // Log de auditoria
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "ATTACHMENT_DOWNLOADED",
          entity: "Attachment",
          entityId: id,
          newData: {
            fileName: attachment.originalName,
          },
        },
      });

      // Enviar arquivo
      res.download(filePath, attachment.originalName);
    } catch (error) {
      logger.error("Erro ao baixar anexo", { error: error.message });
      return res.status(500).json({ error: "Erro ao baixar anexo." });
    }
  },

  /**
   * Remover anexo
   */
  async delete(req, res) {
    try {
      const { id } = req.params;
      const { user } = req;

      if (!isValidUUID(id)) {
        return res.status(400).json({ error: "ID de anexo inválido." });
      }

      const attachment = await prisma.attachment.findFirst({
        where: {
          id,
          deletedAt: null,
        },
        include: {
          record: {
            select: {
              tenantId: true,
            },
          },
        },
      });

      if (!attachment) {
        return res.status(404).json({ error: "Anexo não encontrado." });
      }

      // Verificar se o anexo pertence ao tenant do usuário
      if (attachment.record.tenantId !== user.tenantId) {
        return res.status(403).json({ error: "Acesso negado." });
      }

      // Marcar como excluído (soft delete)
      await prisma.attachment.update({
        where: { id },
        data: {
          deletedAt: new Date(),
        },
      });

      // Log de auditoria
      await prisma.auditLog.create({
        data: {
          userId: user.id,
          action: "ATTACHMENT_DELETED",
          entity: "Attachment",
          entityId: id,
          oldData: {
            fileName: attachment.originalName,
            filePath: attachment.filePath,
          },
        },
      });

      logger.audit(
        user.id,
        "ATTACHMENT_DELETED",
        "Attachment",
        id,
        { fileName: attachment.originalName }
      );

      return res.json({ message: "Anexo removido com sucesso." });
    } catch (error) {
      logger.error("Erro ao remover anexo", { error: error.message });
      return res.status(500).json({ error: "Erro ao remover anexo." });
    }
  },
};

module.exports = AttachmentController;