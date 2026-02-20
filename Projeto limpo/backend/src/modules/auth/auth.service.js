// ============================================
// SERVICO DE AUTENTICACAO
// Arquivo: backend/src/modules/auth/auth.service.js
//
// Responsavel por:
// - Login (com controle de tentativas e bloqueio)
// - Geracao de tokens JWT (access + refresh)
// - Refresh token (renovar sessao)
// - Logout (invalidar sessao)
// - Verificar sessao ativa
//
// Regras de seguranca implementadas:
// - Maximo de tentativas de login (padrao: 5)
// - Bloqueio temporario apos exceder tentativas (padrao: 15 min)
// - Token de acesso expira em 8 horas
// - Refresh token expira em 7 dias
// - Sessao expira por inatividade (padrao: 30 min)
// - Registro de todas as tentativas no audit log
// ============================================

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const { generateUUID } = require("../../utils/helpers");

// ============================================
// 1. LOGIN
// ============================================

/**
 * Realiza login do usuario
 * @param {string} username - Nome de usuario
 * @param {string} password - Senha
 * @param {string} ipAddress - IP do cliente
 * @param {string} userAgent - Navegador do cliente
 * @returns {object} { success, data, message }
 */
async function login(username, password, ipAddress, userAgent) {
  try {
    // --- Buscar usuario pelo username ---
    const user = await prisma.user.findFirst({
      where: {
        username: username.toLowerCase().trim(),
        deletedAt: null,
      },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            tradeName: true,
            logo: true,
            primaryColor: true,
            secondaryColor: true,
          },
        },
      },
    });

    // Usuario nao existe
    if (!user) {
      logger.loginAttempt(username, false, ipAddress);
      return {
        success: false,
        message: "Usuario ou senha incorretos.",
      };
    }

    // --- Verificar se a conta esta bloqueada ---
    if (user.lockedUntil && new Date() < new Date(user.lockedUntil)) {
      const remainingMinutes = Math.ceil(
        (new Date(user.lockedUntil) - new Date()) / 60000
      );
      logger.security("Tentativa de login em conta bloqueada", {
        userId: user.id,
        username: user.username,
        ip: ipAddress,
        lockedUntil: user.lockedUntil,
      });
      return {
        success: false,
        message: `Conta bloqueada. Tente novamente em ${remainingMinutes} minuto(s).`,
        code: "ACCOUNT_LOCKED",
      };
    }

    // --- Verificar se o usuario esta ativo ---
    if (!user.isActive) {
      logger.security("Tentativa de login em conta desativada", {
        userId: user.id,
        username: user.username,
        ip: ipAddress,
      });
      return {
        success: false,
        message: "Conta desativada. Contate o administrador.",
        code: "ACCOUNT_DISABLED",
      };
    }

    // --- Verificar senha ---
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      // Incrementar tentativas de login
      const newAttempts = user.loginAttempts + 1;
      const maxAttempts = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
      const lockMinutes = parseInt(process.env.LOCK_TIME_MINUTES) || 15;

      const updateData = {
        loginAttempts: newAttempts,
      };

      // Se excedeu o limite, bloquear conta
      if (newAttempts >= maxAttempts) {
        updateData.lockedUntil = new Date(
          Date.now() + lockMinutes * 60 * 1000
        );
        logger.security(
          `Conta bloqueada apos ${newAttempts} tentativas falhas`,
          {
            userId: user.id,
            username: user.username,
            ip: ipAddress,
            lockMinutes: lockMinutes,
          }
        );
      }

      await prisma.user.update({
        where: { id: user.id },
        data: updateData,
      });

      logger.loginAttempt(username, false, ipAddress);

      // Registrar no audit log
      await createAuditLog(
        user.id,
        "LOGIN_FAILED",
        "User",
        user.id,
        null,
        { attempt: newAttempts, ip: ipAddress },
        ipAddress,
        userAgent
      );

      const remaining = maxAttempts - newAttempts;
      if (remaining > 0) {
        return {
          success: false,
          message: `Usuario ou senha incorretos. ${remaining} tentativa(s) restante(s).`,
        };
      } else {
        return {
          success: false,
          message: `Conta bloqueada por ${lockMinutes} minutos apos ${maxAttempts} tentativas.`,
          code: "ACCOUNT_LOCKED",
        };
      }
    }

    // --- Login bem-sucedido ---

    // Resetar tentativas de login
    await prisma.user.update({
      where: { id: user.id },
      data: {
        loginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        lastActivityAt: new Date(),
      },
    });

    // Gerar tokens JWT
    const tokens = generateTokens(user);

    // Criar sessao no banco
    const session = await prisma.userSession.create({
      data: {
        userId: user.id,
        token: tokens.accessToken,
        ipAddress: ipAddress,
        userAgent: userAgent,
        isActive: true,
        expiresAt: new Date(
          Date.now() +
            parseJwtExpiration(process.env.JWT_EXPIRES_IN || "8h")
        ),
        lastActivity: new Date(),
      },
    });

    logger.loginAttempt(username, true, ipAddress);

    // Registrar no audit log
    await createAuditLog(
      user.id,
      "LOGIN_SUCCESS",
      "User",
      user.id,
      null,
      { ip: ipAddress, sessionId: session.id },
      ipAddress,
      userAgent
    );

    return {
      success: true,
      data: {
        user: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          mustChangePassword: user.mustChangePassword,
        },
        tenant: user.tenant,
        tokens: {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresIn: process.env.JWT_EXPIRES_IN || "8h",
        },
        sessionId: session.id,
      },
      message: "Login realizado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro no servico de login", { error: error.message });
    throw error;
  }
}

// ============================================
// 2. REFRESH TOKEN
// ============================================

/**
 * Renova o token de acesso usando o refresh token
 * @param {string} refreshToken - Refresh token JWT
 * @returns {object} { success, data, message }
 */
async function refreshAccessToken(refreshToken) {
  try {
    // Verificar refresh token
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch (jwtError) {
      return {
        success: false,
        message: "Refresh token invalido ou expirado.",
        code: "REFRESH_INVALID",
      };
    }

    // Buscar usuario
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            tradeName: true,
          },
        },
      },
    });

    if (!user || !user.isActive || user.deletedAt) {
      return {
        success: false,
        message: "Usuario nao encontrado ou desativado.",
      };
    }

    // Gerar novos tokens
    const tokens = generateTokens(user);

    // Atualizar sessao existente
    await prisma.userSession.updateMany({
      where: {
        userId: user.id,
        isActive: true,
      },
      data: {
        token: tokens.accessToken,
        lastActivity: new Date(),
        expiresAt: new Date(
          Date.now() +
            parseJwtExpiration(process.env.JWT_EXPIRES_IN || "8h")
        ),
      },
    });

    return {
      success: true,
      data: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresIn: process.env.JWT_EXPIRES_IN || "8h",
      },
      message: "Token renovado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao renovar token", { error: error.message });
    throw error;
  }
}

// ============================================
// 3. LOGOUT
// ============================================

/**
 * Encerra a sessao do usuario
 * @param {string} userId - ID do usuario
 * @param {string} ipAddress - IP do cliente
 * @param {string} userAgent - Navegador
 */
async function logout(userId, ipAddress, userAgent) {
  try {
    // Desativar todas as sessoes do usuario
    await prisma.userSession.updateMany({
      where: {
        userId: userId,
        isActive: true,
      },
      data: {
        isActive: false,
      },
    });

    // Registrar no audit log
    await createAuditLog(
      userId,
      "LOGOUT",
      "User",
      userId,
      null,
      { ip: ipAddress },
      ipAddress,
      userAgent
    );

    logger.info(`Logout realizado: user ${userId}`);

    return {
      success: true,
      message: "Logout realizado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro no logout", { error: error.message });
    throw error;
  }
}

// ============================================
// 4. VERIFICAR SESSAO (Inatividade)
// ============================================

/**
 * Verifica se a sessao do usuario ainda esta valida
 * Considera timeout por inatividade
 * @param {string} userId - ID do usuario
 */
async function checkSession(userId) {
  try {
    const session = await prisma.userSession.findFirst({
      where: {
        userId: userId,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (!session) {
      return {
        success: false,
        message: "Sessao nao encontrada.",
        code: "NO_SESSION",
      };
    }

    // Verificar se expirou
    if (new Date() > new Date(session.expiresAt)) {
      await prisma.userSession.update({
        where: { id: session.id },
        data: { isActive: false },
      });
      return {
        success: false,
        message: "Sessao expirada.",
        code: "SESSION_EXPIRED",
      };
    }

    // Verificar inatividade
    const timeoutMinutes =
      parseInt(process.env.SESSION_TIMEOUT_MINUTES) || 30;
    const lastActivity = new Date(session.lastActivity);
    const minutesSinceActivity =
      (new Date() - lastActivity) / 60000;

    if (minutesSinceActivity > timeoutMinutes) {
      await prisma.userSession.update({
        where: { id: session.id },
        data: { isActive: false },
      });
      return {
        success: false,
        message: `Sessao encerrada por inatividade (${timeoutMinutes} min).`,
        code: "SESSION_TIMEOUT",
      };
    }

    // Atualizar ultima atividade
    await prisma.userSession.update({
      where: { id: session.id },
      data: { lastActivity: new Date() },
    });

    return {
      success: true,
      message: "Sessao ativa.",
      data: {
        sessionId: session.id,
        lastActivity: new Date(),
      },
    };
  } catch (error) {
    logger.error("Erro ao verificar sessao", { error: error.message });
    throw error;
  }
}

// ============================================
// 5. TROCAR SENHA
// ============================================

/**
 * Troca a senha do usuario
 * @param {string} userId - ID do usuario
 * @param {string} currentPassword - Senha atual
 * @param {string} newPassword - Nova senha
 */
async function changePassword(userId, currentPassword, newPassword) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return {
        success: false,
        message: "Usuario nao encontrado.",
      };
    }

    // Verificar senha atual
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) {
      return {
        success: false,
        message: "Senha atual incorreta.",
      };
    }

    // Validar nova senha (minimo 8 caracteres)
    if (newPassword.length < 8) {
      return {
        success: false,
        message: "Nova senha deve ter pelo menos 8 caracteres.",
      };
    }

    // Hash da nova senha
    const salt = await bcrypt.genSalt(12);
    const hash = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: hash,
        passwordChangedAt: new Date(),
        mustChangePassword: false,
      },
    });

    logger.audit(userId, "PASSWORD_CHANGED", "User", userId);

    return {
      success: true,
      message: "Senha alterada com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao trocar senha", { error: error.message });
    throw error;
  }
}

// ============================================
// FUNCOES AUXILIARES (internas)
// ============================================

/**
 * Gera par de tokens JWT (access + refresh)
 */
function generateTokens(user) {
  const payload = {
    userId: user.id,
    tenantId: user.tenantId,
    role: user.role,
  };

  const accessToken = jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
  });

  const refreshToken = jwt.sign(
    { userId: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d" }
  );

  return { accessToken, refreshToken };
}

/**
 * Converte string de expiracao JWT para milissegundos
 * "8h" -> 28800000, "7d" -> 604800000
 */
function parseJwtExpiration(expStr) {
  const match = expStr.match(/^(\d+)([smhd])$/);
  if (!match) return 28800000; // padrao 8h

  const value = parseInt(match[1]);
  const unit = match[2];

  switch (unit) {
    case "s":
      return value * 1000;
    case "m":
      return value * 60 * 1000;
    case "h":
      return value * 60 * 60 * 1000;
    case "d":
      return value * 24 * 60 * 60 * 1000;
    default:
      return 28800000;
  }
}

/**
 * Cria registro no audit log
 */
async function createAuditLog(
  userId,
  action,
  entity,
  entityId,
  oldData,
  newData,
  ipAddress,
  userAgent
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entity,
        entityId,
        oldData,
        newData,
        ipAddress,
        userAgent,
      },
    });
  } catch (error) {
    // Log de auditoria nunca deve impedir a operacao principal
    logger.error("Erro ao criar audit log", { error: error.message });
  }
}

module.exports = {
  login,
  refreshAccessToken,
  logout,
  checkSession,
  changePassword,
};