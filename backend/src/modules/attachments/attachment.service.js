// ============================================
// SERVIÇO DE ANEXOS
// Arquivo: backend/src/modules/attachments/attachment.service.js
// ============================================

const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const { isValidUUID } = require("../../utils/helpers");

/**
 * Serviço para operações relacionadas a anexos
 */
const AttachmentService = {
  /**
   * Obter anexos de um registro
   */
  async getAttachmentsForRecord(recordId, tenantId) {
    try {
      if (!isValidUUID(recordId) || !isValidUUID(tenantId)) {
        throw new Error("IDs inválidos fornecidos.");
      }

      const attachments = await prisma.attachment.findMany({
        where: {
          recordId,
          deletedAt: null,
          record: {
            tenantId,
          },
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

      return attachments;
    } catch (error) {
      logger.error("Erro ao obter anexos do registro", {
        error: error.message,
        recordId,
        tenantId,
      });
      throw error;
    }
  },

  /**
   * Validar tamanho e tipo de arquivo
   */
  validateFile(file) {
    if (!file) {
      throw new Error("Nenhum arquivo fornecido.");
    }

    // Verificar tamanho (10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB em bytes
    if (file.size > maxSize) {
      throw new Error(`Arquivo muito grande. Tamanho máximo: 10MB.`);
    }

    // Tipos de arquivos permitidos
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/gif",
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/plain",
      "application/zip",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      throw new Error(`Tipo de arquivo não permitido: ${file.mimetype}`);
    }

    return true;
  },

  /**
   * Obter detalhes de um anexo específico
   */
  async getAttachmentById(attachmentId, tenantId) {
    try {
      if (!isValidUUID(attachmentId) || !isValidUUID(tenantId)) {
        throw new Error("IDs inválidos fornecidos.");
      }

      const attachment = await prisma.attachment.findFirst({
        where: {
          id: attachmentId,
          deletedAt: null,
          record: {
            tenantId,
          },
        },
        include: {
          uploadedBy: {
            select: {
              id: true,
              fullName: true,
              username: true,
            },
          },
          record: {
            select: {
              id: true,
              supplier: {
                select: {
                  legalName: true,
                },
              },
            },
          },
        },
      });

      return attachment;
    } catch (error) {
      logger.error("Erro ao obter anexo por ID", {
        error: error.message,
        attachmentId,
        tenantId,
      });
      throw error;
    }
  },

  /**
   * Verificar se o usuário pode acessar o anexo
   */
  async canAccessAttachment(attachmentId, userId, tenantId) {
    try {
      if (!isValidUUID(attachmentId) || !isValidUUID(userId) || !isValidUUID(tenantId)) {
        return false;
      }

      const attachment = await prisma.attachment.findFirst({
        where: {
          id: attachmentId,
          deletedAt: null,
          record: {
            tenantId,
          },
        },
      });

      return !!attachment;
    } catch (error) {
      logger.error("Erro ao verificar acesso ao anexo", {
        error: error.message,
        attachmentId,
        userId,
        tenantId,
      });
      return false;
    }
  },

  /**
   * Contar anexos de um registro
   */
  async countAttachmentsForRecord(recordId, tenantId) {
    try {
      if (!isValidUUID(recordId) || !isValidUUID(tenantId)) {
        throw new Error("IDs inválidos fornecidos.");
      }

      const count = await prisma.attachment.count({
        where: {
          recordId,
          deletedAt: null,
          record: {
            tenantId,
          },
        },
      });

      return count;
    } catch (error) {
      logger.error("Erro ao contar anexos do registro", {
        error: error.message,
        recordId,
        tenantId,
      });
      throw error;
    }
  },
};

module.exports = AttachmentService;