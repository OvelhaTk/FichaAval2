// ============================================
// CONTROLLER DE AVALIACOES
// Arquivo: backend/src/modules/evaluations/evaluation.controller.js
//
// Recebe requisicoes HTTP e chama o evaluation.service.
//
//   GET    /api/evaluations                -> listar
//   GET    /api/evaluations/:id            -> buscar por ID
//   POST   /api/evaluations                -> criar registro
//   POST   /api/evaluations/:id/evaluate   -> avaliar estagio
//   POST   /api/evaluations/:id/comment    -> adicionar comentario
//   POST   /api/evaluations/:id/incident   -> registrar incidente
//   DELETE /api/evaluations/:id/stage/:stage -> deletar estagio
//   POST   /api/evaluations/:id/cancel     -> cancelar registro
// ============================================

const evaluationService = require("./evaluation.service");
const { successResponse, errorResponse } = require("../../utils/helpers");
const logger = require("../../utils/logger");

// ============================================
// 1. LISTAR REGISTROS DE AVALIACAO
// GET /api/evaluations?page=1&limit=20&status=NEW&view=pending
// ============================================
async function listEvaluations(req, res) {
  try {
    const result = await evaluationService.listEvaluations(
      req.user.tenantId,
      req.query,
      req.user.role
    );

    return res.status(200).json(
      successResponse("Lista de avaliacoes.", result)
    );
  } catch (error) {
    logger.error("Erro ao listar avaliacoes", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao listar avaliacoes.")
    );
  }
}

// ============================================
// 2. BUSCAR REGISTRO POR ID
// GET /api/evaluations/:id
// ============================================
async function getEvaluationById(req, res) {
  try {
    const result = await evaluationService.getEvaluationById(
      req.user.tenantId,
      req.params.id,
      req.user.role
    );

    if (!result.success) {
      return res.status(404).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse("Registro encontrado.", result.data)
    );
  } catch (error) {
    logger.error("Erro ao buscar avaliacao", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao buscar avaliacao.")
    );
  }
}

// ============================================
// 3. CRIAR REGISTRO DE AVALIACAO
// POST /api/evaluations
// Body: {
//   supplierId: "uuid",
//   invoiceNumber: "NF-001",
//   deliveryDate: "2026-02-11",
//   purchaseOrder: "PO-123",       (opcional)
//   contractReference: "CT-456"    (opcional)
// }
// ============================================
async function createEvaluation(req, res) {
  try {
    const result = await evaluationService.createEvaluation(
      req.user.tenantId,
      req.body,
      req.user.id
    );

    if (!result.success) {
      return res.status(400).json(
        errorResponse(result.message, result.data || null)
      );
    }

    return res.status(201).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro ao criar avaliacao", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao criar avaliacao.")
    );
  }
}

// ============================================
// 4. AVALIAR ESTAGIO
// POST /api/evaluations/:id/evaluate
// Body: {
//   stage: "SUPPLIES",
//   responses: { "q1": 4, "q2": 5, "q3": 3 },
//   averageScore: 4.0,
//   observations: "Entrega no prazo",
//   finalClassification: "CONFORMING"   (apenas Finance)
// }
// ============================================
async function evaluateStage(req, res) {
  try {
    const { stage } = req.body;

    if (!stage) {
      return res.status(400).json(
        errorResponse("Informe o estagio (stage).")
      );
    }

    // Verificar se o usuario pode avaliar este estagio
    const roleStageMap = {
      SUPPLIES: "SUPPLIES",
      PURCHASING: "PURCHASING",
      FINANCE: "FINANCE",
      ADMIN: stage, // Admin pode avaliar qualquer estagio
    };

    const allowedStage = roleStageMap[req.user.role];
    if (allowedStage !== stage) {
      return res.status(403).json(
        errorResponse(
          `Seu papel (${req.user.role}) nao pode avaliar o estagio ${stage}.`
        )
      );
    }

    const result = await evaluationService.evaluateStage(
      req.params.id,
      stage.toUpperCase(),
      req.body,
      req.user.id,
      req.user.tenantId
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro ao avaliar estagio", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao avaliar estagio.")
    );
  }
}

// ============================================
// 5. ADICIONAR COMENTARIO
// POST /api/evaluations/:id/comment
// Body: {
//   stage: "SUPPLIES",
//   content: "Texto do comentario"
// }
// ============================================
async function addComment(req, res) {
  try {
    const { stage, content } = req.body;

    if (!content) {
      return res.status(400).json(
        errorResponse("Informe o conteudo do comentario.")
      );
    }

    // Determinar estagio baseado no role se nao informado
    const effectiveStage = stage || req.user.role;
    const validStages = ["SUPPLIES", "PURCHASING", "FINANCE"];
    const finalStage = validStages.includes(effectiveStage)
      ? effectiveStage
      : "SUPPLIES";

    const result = await evaluationService.addComment(
      req.params.id,
      req.user.id,
      finalStage,
      content,
      req.user.tenantId
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(201).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro ao adicionar comentario", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao adicionar comentario.")
    );
  }
}

// ============================================
// 6. REGISTRAR INCIDENTE
// POST /api/evaluations/:id/incident
// Body: {
//   stage: "SUPPLIES",
//   type: "Avaria",
//   severity: "HIGH",
//   description: "Produto chegou danificado"
// }
// ============================================
async function addIncident(req, res) {
  try {
    const result = await evaluationService.addIncident(
      req.params.id,
      req.user.id,
      req.body,
      req.user.tenantId
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(201).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro ao registrar incidente", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao registrar incidente.")
    );
  }
}

// ============================================
// 7. DELETAR AVALIACAO DE ESTAGIO
// DELETE /api/evaluations/:id/stage/:stage
// Body: { reason: "Motivo da exclusao" }
// ============================================
async function deleteStageEvaluation(req, res) {
  try {
    const { stage } = req.params;
    const { reason } = req.body;

    if (!stage) {
      return res.status(400).json(
        errorResponse("Informe o estagio.")
      );
    }

    // Verificar permissao de estagio
    const roleStageMap = {
      SUPPLIES: "SUPPLIES",
      PURCHASING: "PURCHASING",
      FINANCE: "FINANCE",
      ADMIN: stage.toUpperCase(),
    };

    const allowedStage = roleStageMap[req.user.role];
    if (allowedStage !== stage.toUpperCase()) {
      return res.status(403).json(
        errorResponse(
          `Seu papel (${req.user.role}) nao pode deletar o estagio ${stage}.`
        )
      );
    }

    const result = await evaluationService.deleteStageEvaluation(
      req.params.id,
      stage.toUpperCase(),
      req.user.id,
      req.user.tenantId,
      reason
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message)
    );
  } catch (error) {
    logger.error("Erro ao deletar estagio", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao deletar estagio.")
    );
  }
}

// ============================================
// 8. CANCELAR REGISTRO
// POST /api/evaluations/:id/cancel
// Body: { reason: "Motivo do cancelamento" }
// ============================================
async function cancelEvaluation(req, res) {
  try {
    const { reason } = req.body;

    const result = await evaluationService.cancelEvaluation(
      req.params.id,
      req.user.id,
      req.user.tenantId,
      reason
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message)
    );
  } catch (error) {
    logger.error("Erro ao cancelar avaliacao", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao cancelar avaliacao.")
    );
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