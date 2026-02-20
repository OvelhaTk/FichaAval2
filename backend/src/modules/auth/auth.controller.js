// ============================================
// CONTROLLER DE AUTENTICACAO
// Arquivo: backend/src/modules/auth/auth.controller.js
//
// Recebe requisicoes HTTP do frontend e chama o service.
// Cada funcao aqui corresponde a uma rota:
//
//   POST /api/auth/login       -> login()
//   POST /api/auth/logout      -> logout()
//   POST /api/auth/refresh     -> refresh()
//   GET  /api/auth/session     -> checkSession()
//   GET  /api/auth/me          -> getProfile()
//   PUT  /api/auth/password    -> changePassword()
// ============================================

const authService = require("./auth.service");
const { successResponse, errorResponse } = require("../../utils/helpers");
const logger = require("../../utils/logger");

// ============================================
// 1. LOGIN
// POST /api/auth/login
// Body: { username, password }
// ============================================
async function login(req, res) {
  try {
    const { username, password } = req.body;

    // Validar campos obrigatorios
    if (!username || !password) {
      return res.status(400).json(
        errorResponse("Informe usuario e senha.")
      );
    }

    // Pegar IP e navegador do cliente
    const ipAddress =
      req.headers["x-forwarded-for"] ||
      req.connection.remoteAddress ||
      req.ip ||
      "unknown";
    const userAgent = req.headers["user-agent"] || "unknown";

    // Chamar servico de login
    const result = await authService.login(
      username,
      password,
      ipAddress,
      userAgent
    );

    if (!result.success) {
      // 423 = Locked (conta bloqueada)
      const statusCode = result.code === "ACCOUNT_LOCKED" ? 423 : 401;
      return res.status(statusCode).json(
        errorResponse(result.message)
      );
    }

    return res.status(200).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro no controller de login", {
      error: error.message,
    });
    return res.status(500).json(
      errorResponse("Erro interno ao processar login.")
    );
  }
}

// ============================================
// 2. LOGOUT
// POST /api/auth/logout
// Header: Authorization: Bearer <token>
// ============================================
async function logout(req, res) {
  try {
    const ipAddress =
      req.headers["x-forwarded-for"] ||
      req.connection.remoteAddress ||
      req.ip ||
      "unknown";
    const userAgent = req.headers["user-agent"] || "unknown";

    const result = await authService.logout(
      req.user.id,
      ipAddress,
      userAgent
    );

    return res.status(200).json(
      successResponse(result.message)
    );
  } catch (error) {
    logger.error("Erro no controller de logout", {
      error: error.message,
    });
    return res.status(500).json(
      errorResponse("Erro interno ao processar logout.")
    );
  }
}

// ============================================
// 3. REFRESH TOKEN
// POST /api/auth/refresh
// Body: { refreshToken }
// ============================================
async function refresh(req, res) {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json(
        errorResponse("Refresh token nao fornecido.")
      );
    }

    const result = await authService.refreshAccessToken(refreshToken);

    if (!result.success) {
      return res.status(401).json(
        errorResponse(result.message)
      );
    }

    return res.status(200).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro no controller de refresh", {
      error: error.message,
    });
    return res.status(500).json(
      errorResponse("Erro interno ao renovar token.")
    );
  }
}

// ============================================
// 4. VERIFICAR SESSAO
// GET /api/auth/session
// Header: Authorization: Bearer <token>
// ============================================
async function checkSession(req, res) {
  try {
    const result = await authService.checkSession(req.user.id);

    if (!result.success) {
      return res.status(401).json(
        errorResponse(result.message)
      );
    }

    return res.status(200).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro no controller de sessao", {
      error: error.message,
    });
    return res.status(500).json(
      errorResponse("Erro interno ao verificar sessao.")
    );
  }
}

// ============================================
// 5. OBTER PERFIL DO USUARIO LOGADO
// GET /api/auth/me
// Header: Authorization: Bearer <token>
// ============================================
async function getProfile(req, res) {
  try {
    return res.status(200).json(
      successResponse("Perfil do usuario.", {
        user: {
          id: req.user.id,
          tenantId: req.user.tenantId,
          username: req.user.username,
          fullName: req.user.fullName,
          email: req.user.email,
          role: req.user.role,
        },
      })
    );
  } catch (error) {
    logger.error("Erro no controller de perfil", {
      error: error.message,
    });
    return res.status(500).json(
      errorResponse("Erro interno ao obter perfil.")
    );
  }
}

// ============================================
// 6. TROCAR SENHA
// PUT /api/auth/password
// Header: Authorization: Bearer <token>
// Body: { currentPassword, newPassword, confirmPassword }
// ============================================
async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    // Validar campos
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json(
        errorResponse("Informe a senha atual, nova senha e confirmacao.")
      );
    }

    // Verificar se as senhas conferem
    if (newPassword !== confirmPassword) {
      return res.status(400).json(
        errorResponse("Nova senha e confirmacao nao conferem.")
      );
    }

    // Verificar tamanho minimo
    if (newPassword.length < 8) {
      return res.status(400).json(
        errorResponse("Nova senha deve ter pelo menos 8 caracteres.")
      );
    }

    // Verificar se nao e igual a atual
    if (currentPassword === newPassword) {
      return res.status(400).json(
        errorResponse("Nova senha deve ser diferente da atual.")
      );
    }

    const result = await authService.changePassword(
      req.user.id,
      currentPassword,
      newPassword
    );

    if (!result.success) {
      return res.status(400).json(
        errorResponse(result.message)
      );
    }

    return res.status(200).json(
      successResponse(result.message)
    );
  } catch (error) {
    logger.error("Erro no controller de trocar senha", {
      error: error.message,
    });
    return res.status(500).json(
      errorResponse("Erro interno ao trocar senha.")
    );
  }
}

module.exports = {
  login,
  logout,
  refresh,
  checkSession,
  getProfile,
  changePassword,
};