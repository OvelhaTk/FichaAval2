// ============================================
// ROTAS DE AUTENTICACAO
// Arquivo: backend/src/modules/auth/auth.routes.js
//
// Conecta as URLs do frontend ao controller.
//
// ROTAS PUBLICAS (sem token):
//   POST /api/auth/login     -> Fazer login
//   POST /api/auth/refresh   -> Renovar token
//
// ROTAS PROTEGIDAS (precisa de token):
//   POST /api/auth/logout    -> Encerrar sessao
//   GET  /api/auth/session   -> Verificar sessao
//   GET  /api/auth/me        -> Dados do usuario logado
//   PUT  /api/auth/password  -> Trocar senha
// ============================================

const express = require("express");
const router = express.Router();
const authController = require("./auth.controller");
const { authenticate } = require("../../middlewares/auth");

// --- ROTAS PUBLICAS (nao precisa estar logado) ---

// Login
// POST /api/auth/login
// Body: { "username": "admin", "password": "12345678" }
router.post("/login", authController.login);

// Refresh token (renovar sessao sem novo login)
// POST /api/auth/refresh
// Body: { "refreshToken": "eyJhbG..." }
router.post("/refresh", authController.refresh);

// --- ROTAS PROTEGIDAS (precisa enviar token no header) ---
// Header: Authorization: Bearer <token>

// Logout
// POST /api/auth/logout
router.post("/logout", authenticate, authController.logout);

// Verificar se a sessao ainda esta ativa
// GET /api/auth/session
router.get("/session", authenticate, authController.checkSession);

// Obter dados do usuario logado
// GET /api/auth/me
router.get("/me", authenticate, authController.getProfile);

// Trocar senha
// PUT /api/auth/password
// Body: { "currentPassword": "antiga", "newPassword": "nova123", "confirmPassword": "nova123" }
router.put("/password", authenticate, authController.changePassword);

module.exports = router;