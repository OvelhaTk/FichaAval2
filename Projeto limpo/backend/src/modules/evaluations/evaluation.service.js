// ============================================
// SERVICO DE AVALIACOES
// Arquivo: backend/src/modules/evaluations/evaluation.service.js
//
// O CORACAO DO SISTEMA.
//
// Fluxo de uma avaliacao:
// 1. Supplies cria o registro (status: NEW)
// 2. Supplies avalia (status: EVALUATED_SUPPLIES)
// 3. Purchasing avalia (status: EVALUATED_PURCHASING)
// 4. Finance avalia e classifica (status: EVALUATED_FINANCE -> COMPLETED)
// 5. Registro e travado (read-only)
//
// Regras de negocio implementadas:
// - Cada estagio so pode ser preenchido pelo papel correto
// - Estagio anterior deve estar completo
// - Nota baixa exige justificativa
// - Registro travado apos Finance completar
// - Finance pode deletar em ate 24h
// - Duplicidade CNPJ + NF e verificada
// - Hash de integridade em cada registro
// - Schema do formulario e "congelado" na criacao
// ============================================

const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const {
  paginate,
  paginatedResponse,
  buildSearchFilter,
  buildDateFilter,
  isValidUUID,
  generateIntegrityHash,
  formatCNPJ,
  cleanCNPJ,
} = require("../../utils/helpers");

// ============================================
// 1. LISTAR REGISTROS DE AVALIACAO
// ============================================

/**
 * Lista registros com paginacao e filtros
 * Cada role ve apenas o que e relevante:
 * - SUPPLIES: todos os registros (cria e avalia)
 * - PURCHASING: registros com status >= EVALUATED_SUPPLIES
 * - FINANCE: registros com status >= EVALUATED_PURCHASING
 * - ADMIN: todos
 */
async function listEvaluations(tenantId, query, userRole) {
  try {
    const { page, limit, skip } = paginate(query);

    const where = {
      tenantId,
      deletedAt: null,
    };

    // Filtro por role (cada um ve seus pendentes)
    if (query.view === "pending") {
      switch (userRole) {
        case "SUPPLIES":
          where.status = { in: ["NEW"] };
          break;
        case "PURCHASING":
          where.status = { in: ["EVALUATED_SUPPLIES"] };
          break;
        case "FINANCE":
          where.status = { in: ["EVALUATED_PURCHASING"] };
          break;
        // ADMIN ve tudo
      }
    }

    if (query.view === "completed") {
      where.status = { in: ["COMPLETED", "EVALUATED_FINANCE"] };
    }

    // Filtro por status especifico
    if (query.status) {
      where.status = query.status.toUpperCase();
    }

    // Filtro por fornecedor
    if (query.supplierId) {
      where.supplierId = query.supplierId;
    }

    // Filtro por classificacao final
    if (query.classification) {
      where.finalClassification = query.classification.toUpperCase();
    }

    // Filtro por busca de texto
    if (query.search) {
      where.OR = [
        { invoiceNumber: { contains: query.search, mode: "insensitive" } },
        { purchaseOrder: { contains: query.search, mode: "insensitive" } },
        {
          supplier: {
            OR: [
              { legalName: { contains: query.search, mode: "insensitive" } },
              { tradeName: { contains: query.search, mode: "insensitive" } },
              { cnpj: { contains: cleanCNPJ(query.search) } },
            ],
          },
        },
      ];
    }

    // Filtro por data
    if (query.dateFrom || query.dateTo) {
      const dateFilter = buildDateFilter(
        query.dateFrom,
        query.dateTo,
        "createdAt"
      );
      Object.assign(where, dateFilter);
    }

    // Ordenacao
    let orderBy = { createdAt: "desc" };
    if (query.sortBy) {
      const direction = query.sortDir === "asc" ? "asc" : "desc";
      orderBy = { [query.sortBy]: direction };
    }

    const [records, total] = await Promise.all([
      prisma.evaluationRecord.findMany({
        where,
        include: {
          supplier: {
            select: {
              id: true,
              cnpj: true,
              legalName: true,
              tradeName: true,
              city: true,
              state: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              fullName: true,
              role: true,
            },
          },
          stageEvaluations: {
            where: { deletedAt: null },
            select: {
              id: true,
              stage: true,
              isComplete: true,
              averageScore: true,
              completedAt: true,
            },
          },
          _count: {
            select: {
              attachments: true,
              comments: true,
              incidents: true,
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.evaluationRecord.count({ where }),
    ]);

    // Formatar dados para o frontend
    const formatted = records.map((r) => ({
      id: r.id,
      invoiceNumber: r.invoiceNumber,
      deliveryDate: r.deliveryDate,
      purchaseOrder: r.purchaseOrder,
      contractReference: r.contractReference,
      status: r.status,
      finalClassification: r.finalClassification,
      isLocked: r.isLocked,
      createdAt: r.createdAt,
      supplier: {
        ...r.supplier,
        cnpjFormatted: formatCNPJ(r.supplier.cnpj),
      },
      createdBy: r.createdBy,
      stages: {
        supplies: r.stageEvaluations.find((s) => s.stage === "SUPPLIES") || null,
        purchasing: r.stageEvaluations.find((s) => s.stage === "PURCHASING") || null,
        finance: r.stageEvaluations.find((s) => s.stage === "FINANCE") || null,
      },
      counts: {
        attachments: r._count.attachments,
        comments: r._count.comments,
        incidents: r._count.incidents,
      },
    }));

    return paginatedResponse(formatted, total, page, limit);
  } catch (error) {
    logger.error("Erro ao listar avaliacoes", { error: error.message });
    throw error;
  }
}

// ============================================
// 2. BUSCAR REGISTRO POR ID (Detalhamento)
// ============================================

/**
 * Retorna registro completo com todas as avaliacoes de estagio
 */
async function getEvaluationById(tenantId, recordId, userRole) {
  try {
    if (!isValidUUID(recordId)) {
      return { success: false, message: "ID de registro invalido." };
    }

    const record = await prisma.evaluationRecord.findFirst({
      where: {
        id: recordId,
        tenantId,
        deletedAt: null,
      },
      include: {
        supplier: true,
        createdBy: {
          select: {
            id: true,
            fullName: true,
            username: true,
            role: true,
          },
        },
        formSchema: {
          select: {
            id: true,
            name: true,
            version: true,
          },
        },
        stageEvaluations: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
        },
        attachments: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                role: true,
              },
            },
          },
        },
        incidents: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!record) {
      return { success: false, message: "Registro nao encontrado." };
    }

    return {
      success: true,
      data: {
        ...record,
        supplier: {
          ...record.supplier,
          cnpjFormatted: formatCNPJ(record.supplier.cnpj),
        },
      },
    };
  } catch (error) {
    logger.error("Erro ao buscar avaliacao", { error: error.message });
    throw error;
  }
}

// ============================================
// 3. CRIAR REGISTRO DE AVALIACAO
// ============================================

/**
 * Cria um novo registro de avaliacao
 * Congela o schema do formulario no momento da criacao
 *
 * @param {string} tenantId - ID da empresa
 * @param {object} data - Dados do registro
 * @param {string} userId - ID de quem esta criando
 */
async function createEvaluation(tenantId, data, userId) {
  try {
    const {
      supplierId,
      invoiceNumber,
      deliveryDate,
      purchaseOrder,
      contractReference,
    } = data;

    // Validar campos obrigatorios
    if (!supplierId || !invoiceNumber || !deliveryDate) {
      return {
        success: false,
        message: "Campos obrigatorios: supplierId, invoiceNumber, deliveryDate.",
      };
    }

    if (!isValidUUID(supplierId)) {
      return { success: false, message: "ID de fornecedor invalido." };
    }

    // Verificar se o fornecedor existe e esta ativo
    const supplier = await prisma.supplier.findFirst({
      where: {
        id: supplierId,
        tenantId,
        isActive: true,
        deletedAt: null,
      },
    });

    if (!supplier) {
      return {
        success: false,
        message: "Fornecedor nao encontrado ou inativo.",
      };
    }

    // Verificar duplicidade (CNPJ + NF)
    const duplicate = await prisma.evaluationRecord.findFirst({
      where: {
        tenantId,
        supplierId,
        invoiceNumber: invoiceNumber.trim(),
        deletedAt: null,
      },
    });

    if (duplicate) {
      // Permitir duplicata se tiver justificativa no contractReference [DUPLICADA]
      if (contractReference && contractReference.indexOf("[DUPLICADA]") !== -1) {
        // Permitir - vai criar com marcacao de duplicata
        logger.info("Criando registro duplicado (justificado)", {
          supplierId,
          invoiceNumber: invoiceNumber.trim(),
          justification: contractReference,
        });
      } else {
        return {
          success: false,
          message: "Ja existe um registro com este fornecedor e numero de NF.",
          data: {
            existingId: duplicate.id,
            existingDate: duplicate.createdAt,
            existingStatus: duplicate.status,
          },
        };
      }
    }

    // Buscar formulario ativo (ou padrao)
    const formSchema = await prisma.formSchema.findFirst({
      where: {
        tenantId,
        isActive: true,
        deletedAt: null,
      },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      include: {
        formSections: {
          orderBy: { sortOrder: "asc" },
        },
        formFields: {
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    // Se nao tem formulario, criar um basico
    let schemaId;
    let frozenSchema;

    if (formSchema) {
      schemaId = formSchema.id;
      // Congelar o schema completo (snapshot)
      frozenSchema = {
        id: formSchema.id,
        name: formSchema.name,
        version: formSchema.version,
        sections: formSchema.formSections,
        fields: formSchema.formFields,
        frozenAt: new Date().toISOString(),
      };
    } else {
      // Criar formulario padrao basico
      const defaultSchema = await prisma.formSchema.create({
        data: {
          tenantId,
          name: "Formulario Padrao",
          description: "Formulario basico de avaliacao",
          version: 1,
          schema: {
            type: "default",
            stages: ["SUPPLIES", "PURCHASING", "FINANCE"],
          },
          isActive: true,
          isDefault: true,
        },
      });
      schemaId = defaultSchema.id;
      frozenSchema = {
        id: defaultSchema.id,
        name: defaultSchema.name,
        version: 1,
        sections: [],
        fields: [],
        frozenAt: new Date().toISOString(),
      };
    }

    // Criar o registro
    const record = await prisma.evaluationRecord.create({
      data: {
        tenantId,
        supplierId,
        createdById: userId,
        invoiceNumber: invoiceNumber.trim(),
        deliveryDate: new Date(deliveryDate),
        purchaseOrder: purchaseOrder ? purchaseOrder.trim() : null,
        contractReference: contractReference
          ? contractReference.trim()
          : null,
        status: "NEW",
        formSchemaId: schemaId,
        frozenFormSchema: frozenSchema,
      },
      include: {
        supplier: {
          select: {
            legalName: true,
            cnpj: true,
          },
        },
      },
    });

    // Gerar hash de integridade
    const hash = generateIntegrityHash({
      id: record.id,
      supplierId: record.supplierId,
      invoiceNumber: record.invoiceNumber,
      createdAt: record.createdAt.toISOString(),
    });

    await prisma.evaluationRecord.update({
      where: { id: record.id },
      data: { integrityHash: hash },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: "EVALUATION_CREATED",
        entity: "EvaluationRecord",
        entityId: record.id,
        newData: {
          supplierId,
          supplierName: record.supplier.legalName,
          invoiceNumber: record.invoiceNumber,
        },
      },
    });

    logger.audit(userId, "EVALUATION_CREATED", "EvaluationRecord", record.id, {
      invoiceNumber: record.invoiceNumber,
    });

    return {
      success: true,
      data: record,
      message: "Registro de avaliacao criado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao criar avaliacao", { error: error.message });
    throw error;
  }
}

// ============================================
// 4. AVALIAR ESTAGIO (Supplies/Purchasing/Finance)
// ============================================

/**
 * Registra ou atualiza a avaliacao de um estagio
 *
 * Regras:
 * - Supplies: registro deve estar NEW
 * - Purchasing: registro deve estar EVALUATED_SUPPLIES
 * - Finance: registro deve estar EVALUATED_PURCHASING
 * - Nota baixa (< 3) exige justificativa
 *
 * @param {string} recordId - ID do registro
 * @param {string} stage - SUPPLIES, PURCHASING ou FINANCE
 * @param {object} evaluationData - Respostas e observacoes
 * @param {string} userId - ID do avaliador
 * @param {string} tenantId - ID da empresa
 */
async function evaluateStage(recordId, stage, evaluationData, userId, tenantId) {
  try {
    if (!isValidUUID(recordId)) {
      return { success: false, message: "ID de registro invalido." };
    }

    const validStages = ["SUPPLIES", "PURCHASING", "FINANCE"];
    if (!validStages.includes(stage)) {
      return { success: false, message: "Estagio invalido." };
    }

    // Buscar registro
    const record = await prisma.evaluationRecord.findFirst({
      where: {
        id: recordId,
        tenantId,
        deletedAt: null,
      },
    });

    if (!record) {
      return { success: false, message: "Registro nao encontrado." };
    }

    // Verificar se o registro esta travado
    if (record.isLocked) {
      return {
        success: false,
        message: "Registro esta travado e nao pode ser alterado.",
      };
    }

    // Verificar pre-requisito de status para cada estagio
    const stageRequirements = {
      SUPPLIES: ["NEW"],
      PURCHASING: ["EVALUATED_SUPPLIES"],
      FINANCE: ["EVALUATED_PURCHASING"],
    };

    if (!stageRequirements[stage].includes(record.status)) {
      return {
        success: false,
        message: `Para avaliar o estagio ${stage}, o registro deve estar com status: ${stageRequirements[stage].join(" ou ")}. Status atual: ${record.status}`,
      };
    }

    const { responses, observations, averageScore } = evaluationData;

    // Validar nota baixa com justificativa
    if (averageScore && averageScore < 3) {
      if (!observations || observations.trim().length < 10) {
        return {
          success: false,
          message: "Nota abaixo de 3 exige justificativa com pelo menos 10 caracteres.",
        };
      }
    }

    // Criar ou atualizar avaliacao do estagio
    const existingStage = await prisma.stageEvaluation.findFirst({
      where: {
        evaluationRecordId: recordId,
        stage,
        deletedAt: null,
      },
    });

    let stageEval;

    if (existingStage) {
      // Atualizar avaliacao existente (se ainda nao completou)
      if (existingStage.isComplete) {
        return {
          success: false,
          message: "Este estagio ja foi completado e nao pode ser alterado.",
        };
      }

      stageEval = await prisma.stageEvaluation.update({
        where: { id: existingStage.id },
        data: {
          responses: responses || {},
          observations: observations || null,
          averageScore: averageScore || null,
          isComplete: true,
          completedAt: new Date(),
        },
      });
    } else {
      stageEval = await prisma.stageEvaluation.create({
        data: {
          evaluationRecordId: recordId,
          stage,
          evaluatorId: userId,
          responses: responses || {},
          observations: observations || null,
          averageScore: averageScore || null,
          isComplete: true,
          completedAt: new Date(),
        },
      });
    }

    // Atualizar status do registro
    const newStatusMap = {
      SUPPLIES: "EVALUATED_SUPPLIES",
      PURCHASING: "EVALUATED_PURCHASING",
      FINANCE: "EVALUATED_FINANCE",
    };

    const updateData = {
      status: newStatusMap[stage],
    };

    // Se for Finance, pode incluir classificacao final
    if (stage === "FINANCE" && evaluationData.finalClassification) {
      const validClassifications = [
        "CONFORMING",
        "CONFORMING_WITH_RESERVATIONS",
        "NON_CONFORMING",
      ];

      if (
        !validClassifications.includes(
          evaluationData.finalClassification.toUpperCase()
        )
      ) {
        return {
          success: false,
          message: "Classificacao final invalida. Use: " + validClassifications.join(", "),
        };
      }

      updateData.finalClassification =
        evaluationData.finalClassification.toUpperCase();
      updateData.status = "COMPLETED";
      updateData.isLocked = true;
      updateData.lockedAt = new Date();
    }

    await prisma.evaluationRecord.update({
      where: { id: recordId },
      data: updateData,
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: `STAGE_EVALUATED_${stage}`,
        entity: "StageEvaluation",
        entityId: stageEval.id,
        newData: {
          recordId,
          stage,
          averageScore: averageScore,
          isComplete: true,
          finalClassification: evaluationData.finalClassification || null,
        },
      },
    });

    logger.audit(userId, `STAGE_EVALUATED_${stage}`, "EvaluationRecord", recordId, {
      stage,
      averageScore,
    });

    return {
      success: true,
      data: stageEval,
      message: `Estagio ${stage} avaliado com sucesso.`,
    };
  } catch (error) {
    logger.error("Erro ao avaliar estagio", { error: error.message });
    throw error;
  }
}

// ============================================
// 5. ADICIONAR COMENTARIO
// ============================================

/**
 * Adiciona comentario entre estagios
 * Visivel nos estagios seguintes
 */
async function addComment(recordId, userId, stage, content, tenantId) {
  try {
    if (!isValidUUID(recordId)) {
      return { success: false, message: "ID de registro invalido." };
    }

    if (!content || content.trim().length < 3) {
      return {
        success: false,
        message: "Comentario deve ter pelo menos 3 caracteres.",
      };
    }

    const record = await prisma.evaluationRecord.findFirst({
      where: { id: recordId, tenantId, deletedAt: null },
    });

    if (!record) {
      return { success: false, message: "Registro nao encontrado." };
    }

    const comment = await prisma.recordComment.create({
      data: {
        evaluationRecordId: recordId,
        userId,
        stage,
        content: content.trim(),
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    logger.audit(userId, "COMMENT_ADDED", "RecordComment", comment.id, {
      recordId,
      stage,
    });

    return {
      success: true,
      data: comment,
      message: "Comentario adicionado.",
    };
  } catch (error) {
    logger.error("Erro ao adicionar comentario", { error: error.message });
    throw error;
  }
}

// ============================================
// 6. REGISTRAR INCIDENTE/OCORRENCIA
// ============================================

/**
 * Registra um incidente no registro de avaliacao
 */
async function addIncident(recordId, userId, incidentData, tenantId) {
  try {
    if (!isValidUUID(recordId)) {
      return { success: false, message: "ID de registro invalido." };
    }

    const { stage, type, severity, description } = incidentData;

    if (!type || !description) {
      return {
        success: false,
        message: "Tipo e descricao do incidente sao obrigatorios.",
      };
    }

    const record = await prisma.evaluationRecord.findFirst({
      where: { id: recordId, tenantId, deletedAt: null },
    });

    if (!record) {
      return { success: false, message: "Registro nao encontrado." };
    }

    const incident = await prisma.incident.create({
      data: {
        evaluationRecordId: recordId,
        stage: stage || "SUPPLIES",
        type: type.trim(),
        severity: severity || "LOW",
        description: description.trim(),
        reportedById: userId,
      },
    });

    logger.audit(userId, "INCIDENT_REPORTED", "Incident", incident.id, {
      recordId,
      type,
      severity,
    });

    return {
      success: true,
      data: incident,
      message: "Incidente registrado.",
    };
  } catch (error) {
    logger.error("Erro ao registrar incidente", { error: error.message });
    throw error;
  }
}

// ============================================
// 7. DELETAR AVALIACAO DE ESTAGIO
// ============================================

/**
 * Deleta avaliacao de um estagio especifico
 * Regras:
 * - So pode deletar o proprio estagio
 * - Proximo estagio NAO pode ter sido avaliado
 * - Finance pode deletar em ate 24h apos conclusao
 */
async function deleteStageEvaluation(recordId, stage, userId, tenantId, reason) {
  try {
    if (!isValidUUID(recordId)) {
      return { success: false, message: "ID de registro invalido." };
    }

    const record = await prisma.evaluationRecord.findFirst({
      where: { id: recordId, tenantId, deletedAt: null },
      include: {
        stageEvaluations: {
          where: { deletedAt: null },
        },
      },
    });

    if (!record) {
      return { success: false, message: "Registro nao encontrado." };
    }

    const stageEval = record.stageEvaluations.find(
      (s) => s.stage === stage
    );

    if (!stageEval) {
      return {
        success: false,
        message: "Avaliacao deste estagio nao encontrada.",
      };
    }

    // Verificar se o proximo estagio ja foi avaliado
    const stageOrder = ["SUPPLIES", "PURCHASING", "FINANCE"];
    const currentIndex = stageOrder.indexOf(stage);
    const nextStage = stageOrder[currentIndex + 1];

    if (nextStage) {
      const nextEval = record.stageEvaluations.find(
        (s) => s.stage === nextStage && s.isComplete
      );
      if (nextEval) {
        return {
          success: false,
          message: `Nao pode deletar: estagio ${nextStage} ja foi avaliado.`,
        };
      }
    }

    // Finance: verificar limite de 24h
    if (stage === "FINANCE" && record.status === "COMPLETED") {
      const hoursLimit = 24;
      const completedAt = stageEval.completedAt;
      if (completedAt) {
        const hoursSince =
          (new Date() - new Date(completedAt)) / (1000 * 60 * 60);
        if (hoursSince > hoursLimit) {
          return {
            success: false,
            message: `Prazo de ${hoursLimit}h para exclusao expirou. Contate o Admin.`,
          };
        }
      }
    }

    // Salvar dados originais antes de deletar
    await prisma.deletedRecord.create({
      data: {
        evaluationRecordId: recordId,
        deletedById: userId,
        stage,
        reason: reason || null,
        originalData: stageEval,
      },
    });

    // Soft delete da avaliacao
    await prisma.stageEvaluation.update({
      where: { id: stageEval.id },
      data: { deletedAt: new Date() },
    });

    // Reverter status do registro
    const previousStatusMap = {
      SUPPLIES: "NEW",
      PURCHASING: "EVALUATED_SUPPLIES",
      FINANCE: "EVALUATED_PURCHASING",
    };

    await prisma.evaluationRecord.update({
      where: { id: recordId },
      data: {
        status: previousStatusMap[stage],
        isLocked: false,
        lockedAt: null,
        finalClassification: stage === "FINANCE" ? null : undefined,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: `STAGE_DELETED_${stage}`,
        entity: "StageEvaluation",
        entityId: stageEval.id,
        oldData: stageEval,
        newData: { reason, deletedAt: new Date() },
      },
    });

    logger.audit(userId, `STAGE_DELETED_${stage}`, "EvaluationRecord", recordId, {
      stage,
      reason,
    });

    return {
      success: true,
      message: `Avaliacao do estagio ${stage} removida. Registro voltou para status ${previousStatusMap[stage]}.`,
    };
  } catch (error) {
    logger.error("Erro ao deletar avaliacao de estagio", {
      error: error.message,
    });
    throw error;
  }
}

// ============================================
// 8. CANCELAR REGISTRO COMPLETO
// ============================================

/**
 * Cancela um registro de avaliacao (apenas Admin)
 */
async function cancelEvaluation(recordId, userId, tenantId, reason) {
  try {
    if (!isValidUUID(recordId)) {
      return { success: false, message: "ID de registro invalido." };
    }

    const record = await prisma.evaluationRecord.findFirst({
      where: { id: recordId, tenantId, deletedAt: null },
    });

    if (!record) {
      return { success: false, message: "Registro nao encontrado." };
    }

    await prisma.evaluationRecord.update({
      where: { id: recordId },
      data: {
        status: "CANCELLED",
        isLocked: true,
        lockedAt: new Date(),
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: "EVALUATION_CANCELLED",
        entity: "EvaluationRecord",
        entityId: recordId,
        oldData: { status: record.status },
        newData: { status: "CANCELLED", reason },
      },
    });

    logger.audit(userId, "EVALUATION_CANCELLED", "EvaluationRecord", recordId, {
      reason,
    });

    return {
      success: true,
      message: "Registro cancelado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao cancelar avaliacao", { error: error.message });
    throw error;
  }
}

module.exports = {
  listEvaluations,
  getEvaluationById,
  createEvaluation,
  evaluateStage,
  addComment,
  addIncident,
  deleteStageEvaluation,
  cancelEvaluation,
};