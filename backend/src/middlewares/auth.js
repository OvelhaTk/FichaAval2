// ============================================
// MIDDLEWARE DE AUTENTICACAO E AUTORIZACAO
// Arquivo: backend/src/middlewares/auth.js
//
// Este middleware faz 3 coisas:
// 1. Verifica se o usuario enviou um token JWT valido
// 2. Carrega os dados do usuario no req.user
// 3. Verifica se o usuario tem permissao (role)
//
// Uso nas rotas:
//   const { authenticate, authorize } = require('../middlewares/auth');
//
//   // Qualquer usuario logado pode acessar:
//   router.get('/dados', authenticate, controller.listar);
//
//   // Apenas ADMIN pode acessar:
//   router.post('/users', authenticate, authorize('ADMIN'), controller.criar);
//
//   // SUPPLIES e ADMIN podem acessar:
//   router.get('/avaliar', authenticate, authorize('SUPPLIES', 'ADMIN'), controller.avaliar);
// ============================================

const jwt = require('jsonwebtoken');
const { prisma } = require('../config/database');
const logger = require('../utils/logger');

// ============================================
// 1. MIDDLEWARE: authenticate
// Verifica se o token JWT e valido
// ============================================
const authenticate = async (req, res, next) => {
  try {
    // --- Pegar o token do header Authorization ---
    // Formato esperado: "Bearer eyJhbGciOiJIUzI1NiIs..."
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'Acesso negado. Token nao fornecido.',
      });
    }

    // Separar "Bearer" do token
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return res.status(401).json({
        success: false,
        message: 'Formato de token invalido. Use: Bearer <token>',
      });
    }

    const token = parts[1];

    // --- Verificar e decodificar o token ---
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (jwtError) {
      if (jwtError.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Token expirado. Faca login novamente.',
          code: 'TOKEN_EXPIRED',
        });
      }
      if (jwtError.name === 'JsonWebTokenError') {
        logger.security('Token JWT invalido detectado', {
          ip: req.ip,
          userAgent: req.headers['user-agent'],
        });
        return res.status(401).json({
          success: false,
          message: 'Token invalido.',
          code: 'TOKEN_INVALID',
        });
      }
      throw jwtError;
    }

    // --- Buscar usuario no banco ---
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        tenantId: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        deletedAt: true,
      },
    });

    // Usuario nao existe ou foi desativado
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Usuario nao encontrado.',
      });
    }

    if (!user.isActive || user.deletedAt) {
      logger.security('Tentativa de acesso com usuario desativado', {
        userId: user.id,
        username: user.username,
        ip: req.ip,
      });
      return res.status(403).json({
        success: false,
        message: 'Conta desativada. Contate o administrador.',
      });
    }

    // --- Atualizar ultima atividade do usuario ---
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActivityAt: new Date() },
    });

    // --- Disponibilizar dados do usuario para as rotas ---
    req.user = {
      id: user.id,
      tenantId: user.tenantId,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
    };

    // Continuar para a proxima funcao (rota)
    next();

  } catch (error) {
    logger.error('Erro no middleware de autenticacao', { error: error.message });
    return res.status(500).json({
      success: false,
      message: 'Erro interno de autenticacao.',
    });
  }
};

// ============================================
// 2. MIDDLEWARE: authorize (verificar papel/role)
// Verifica se o usuario tem o papel necessario
//
// Uso: authorize('ADMIN', 'SUPPLIES')
// Permite acesso se o usuario for ADMIN OU SUPPLIES
// ============================================
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    // O middleware authenticate ja deve ter rodado antes
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autenticacao necessaria.',
      });
    }

    // ADMIN sempre tem acesso a tudo
    if (req.user.role === 'ADMIN') {
      return next();
    }

    // Verificar se o papel do usuario esta na lista permitida
    if (!allowedRoles.includes(req.user.role)) {
      logger.security('Tentativa de acesso nao autorizado', {
        userId: req.user.id,
        username: req.user.username,
        role: req.user.role,
        requiredRoles: allowedRoles,
        route: req.originalUrl,
        method: req.method,
        ip: req.ip,
      });
      return res.status(403).json({
        success: false,
        message: 'Voce nao tem permissao para acessar este recurso.',
        required: allowedRoles,
        current: req.user.role,
      });
    }

    next();
  };
};

// ============================================
// 3. MIDDLEWARE: authorizeStage
// Verifica se o usuario pode avaliar naquele estagio
// Supplies so avalia estagio SUPPLIES, etc.
// ============================================
const authorizeStage = (stage) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Autenticacao necessaria.',
      });
    }

    // ADMIN pode avaliar qualquer estagio
    if (req.user.role === 'ADMIN') {
      return next();
    }

    // Mapeamento: role -> estagio permitido
    const roleStageMap = {
      SUPPLIES: 'SUPPLIES',
      PURCHASING: 'PURCHASING',
      FINANCE: 'FINANCE',
    };

    const allowedStage = roleStageMap[req.user.role];

    if (allowedStage !== stage) {
      logger.security('Tentativa de avaliar estagio nao autorizado', {
        userId: req.user.id,
        role: req.user.role,
        attemptedStage: stage,
        allowedStage: allowedStage,
      });
      return res.status(403).json({
        success: false,
        message: `Seu papel (${req.user.role}) nao pode avaliar o estagio ${stage}.`,
      });
    }

    next();
  };
};

// ============================================
// 4. MIDDLEWARE: optionalAuth
// Tenta autenticar mas nao bloqueia se nao tiver token
// Util para rotas publicas que mostram mais dados se logado
// ============================================
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      req.user = null;
      return next();
    }

    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(parts[1], process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        tenantId: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    req.user = user && user.isActive ? user : null;
    next();
  } catch {
    req.user = null;
    next();
  }
};

module.exports = {
  authenticate,
  authorize,
  authorizeStage,
  optionalAuth,
};