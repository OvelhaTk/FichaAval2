// ============================================
// CONTROLLER DE USUARIOS
// Arquivo: backend/src/modules/users/user.controller.js
//
// Recebe requisicoes HTTP e chama o user.service.
// Apenas ADMIN pode acessar estas rotas.
//
//   GET    /api/users            -> listar
//   GET    /api/users/:id        -> buscar por ID
//   POST   /api/users            -> criar
//   PUT    /api/users/:id        -> editar
//   DELETE /api/users/:id        -> desativar
//   POST   /api/users/:id/reset  -> resetar senha
//   POST   /api/users/:id/unlock -> desbloquear conta
// ============================================

const userService = require("./user.service");
const { successResponse, errorResponse } = require("../../utils/helpers");
const logger = require("../../utils/logger");

// ============================================
// 1. LISTAR USUARIOS
// GET /api/users?page=1&limit=20&role=ADMIN&search=joao
// ============================================
async function listUsers(req, res) {
  try {
    const result = await userService.listUsers(
      req.user.tenantId,
      req.query
    );

    return res.status(200).json(
      successResponse("Lista de usuarios.", result)
    );
  } catch (error) {
    logger.error("Erro ao listar usuarios", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao listar usuarios.")
    );
  }
}

// ============================================
// 2. BUSCAR USUARIO POR ID
// GET /api/users/:id
// ============================================
async function getUserById(req, res) {
  try {
    const result = await userService.getUserById(
      req.user.tenantId,
      req.params.id
    );

    if (!result.success) {
      return res.status(404).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse("Usuario encontrado.", result.data)
    );
  } catch (error) {
    logger.error("Erro ao buscar usuario", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao buscar usuario.")
    );
  }
}

// ============================================
// 3. CRIAR USUARIO
// POST /api/users
// Body: { username, password, fullName, email, role }
// ============================================
async function createUser(req, res) {
  try {
    const result = await userService.createUser(
      req.user.tenantId,
      req.body,
      req.user.id
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(201).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro ao criar usuario", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao criar usuario.")
    );
  }
}

// ============================================
// 4. EDITAR USUARIO
// PUT /api/users/:id
// Body: { fullName, email, role, isActive, username }
// ============================================
async function updateUser(req, res) {
  try {
    const result = await userService.updateUser(
      req.user.tenantId,
      req.params.id,
      req.body,
      req.user.id
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro ao editar usuario", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao editar usuario.")
    );
  }
}

// ============================================
// 5. DESATIVAR USUARIO (Soft Delete)
// DELETE /api/users/:id
// ============================================
async function deleteUser(req, res) {
  try {
    const result = await userService.deleteUser(
      req.user.tenantId,
      req.params.id,
      req.user.id
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message)
    );
  } catch (error) {
    logger.error("Erro ao desativar usuario", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao desativar usuario.")
    );
  }
}

// ============================================
// 6. RESETAR SENHA
// POST /api/users/:id/reset
// Body: { newPassword }
// ============================================
async function resetPassword(req, res) {
  try {
    const { newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json(
        errorResponse("Informe a nova senha.")
      );
    }

    const result = await userService.resetPassword(
      req.user.tenantId,
      req.params.id,
      newPassword,
      req.user.id
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message)
    );
  } catch (error) {
    logger.error("Erro ao resetar senha", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao resetar senha.")
    );
  }
}

// ============================================
// 7. DESBLOQUEAR CONTA
// POST /api/users/:id/unlock
// ============================================
async function unlockUser(req, res) {
  try {
    const result = await userService.unlockUser(
      req.user.tenantId,
      req.params.id,
      req.user.id
    );

    if (!result.success) {
      return res.status(400).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message)
    );
  } catch (error) {
    logger.error("Erro ao desbloquear usuario", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao desbloquear usuario.")
    );
  }
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  resetPassword,
  unlockUser,
};