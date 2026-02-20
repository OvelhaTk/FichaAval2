// ============================================
// ROTAS DE AVALIACOES
// Arquivo: backend/src/modules/evaluations/evaluation.routes.js
//
// Todas as rotas exigem autenticacao.
// Permissoes variam por operacao.
//
//   GET    /api/evaluations                  -> Listar (todos)
//   GET    /api/evaluations/:id              -> Detalhe (todos)
//   POST   /api/evaluations                  -> Criar (SUPPLIES, ADMIN)
//   POST   /api/evaluations/:id/evaluate     -> Avaliar estagio (role do estagio)
//   POST   /api/evaluations/:id/comment      -> Comentar (todos)
//   POST   /api/evaluations/:id/incident     -> Incidente (todos)
//   DELETE /api/evaluations/:id/stage/:stage  -> Deletar estagio (role do estagio)
//   POST   /api/evaluations/:id/cancel       -> Cancelar (ADMIN)
// ============================================

const express = require("express");
const router = express.Router();
const evalController = require("./evaluation.controller");
const { authenticate, authorize } = require("../../middlewares/auth");

// Todas as rotas exigem autenticacao
router.use(authenticate);

// --- LISTAR E BUSCAR ---

// Listar registros (todos os logados, filtrado por role)
// GET /api/evaluations?page=1&view=pending&status=NEW
router.get("/", evalController.listEvaluations);

// Detalhe de um registro (todos os logados)
// GET /api/evaluations/uuid-aqui
router.get("/:id", evalController.getEvaluationById);

// --- CRIAR ---

// Criar novo registro (SUPPLIES e ADMIN)
// POST /api/evaluations
router.post(
  "/",
  authorize("SUPPLIES", "ADMIN"),
  evalController.createEvaluation
);

// --- AVALIAR ---

// Avaliar estagio (verificacao de role dentro do controller)
// POST /api/evaluations/uuid-aqui/evaluate
router.post("/:id/evaluate", evalController.evaluateStage);

// --- COMENTARIOS E INCIDENTES ---

// Adicionar comentario (todos os logados)
// POST /api/evaluations/uuid-aqui/comment
router.post("/:id/comment", evalController.addComment);

// Registrar incidente (todos os logados)
// POST /api/evaluations/uuid-aqui/incident
router.post("/:id/incident", evalController.addIncident);

// --- DELETAR ESTAGIO ---

// Deletar avaliacao de estagio (verificacao de role dentro do controller)
// DELETE /api/evaluations/uuid-aqui/stage/SUPPLIES
router.delete("/:id/stage/:stage", evalController.deleteStageEvaluation);

// --- CANCELAR ---

// Cancelar registro (apenas ADMIN)
// POST /api/evaluations/uuid-aqui/cancel
router.post(
  "/:id/cancel",
  authorize("ADMIN"),
  evalController.cancelEvaluation
);

module.exports = router;