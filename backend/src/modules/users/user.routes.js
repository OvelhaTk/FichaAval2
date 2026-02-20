// ============================================
// ROTAS DE USUARIOS
// Arquivo: backend/src/modules/users/user.routes.js
//
// TODAS as rotas exigem autenticacao + role ADMIN.
//
//   GET    /api/users            -> Listar usuarios
//   GET    /api/users/:id        -> Buscar por ID
//   POST   /api/users            -> Criar usuario
//   PUT    /api/users/:id        -> Editar usuario
//   DELETE /api/users/:id        -> Desativar usuario
//   POST   /api/users/:id/reset  -> Resetar senha
//   POST   /api/users/:id/unlock -> Desbloquear conta
// ============================================

const express = require("express");
const router = express.Router();
const userController = require("./user.controller");
const { authenticate, authorize } = require("../../middlewares/auth");

// Todas as rotas exigem login + ser ADMIN
router.use(authenticate);
router.use(authorize("ADMIN"));

// Listar usuarios
router.get("/", userController.listUsers);

// Buscar por ID
router.get("/:id", userController.getUserById);

// Criar usuario
router.post("/", userController.createUser);

// Editar usuario
router.put("/:id", userController.updateUser);

// Desativar usuario
router.delete("/:id", userController.deleteUser);

// Resetar senha
router.post("/:id/reset", userController.resetPassword);

// Desbloquear conta
router.post("/:id/unlock", userController.unlockUser);

module.exports = router;