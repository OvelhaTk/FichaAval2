const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const logger = require('../utils/logger'); // Mantém o seu sistema de logs original

const prisma = new PrismaClient();

/**
 * Middleware de Autenticação Robusto - Versão SaaS BPM Completa
 * 1. Verifica JWT
 * 2. Valida Tenant (Multi-Tenant)
 * 3. Carrega Escopo de Departamentos (Permissões Dinâmicas)
 * 4. Registra Auditoria e Atividade
 */
const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  // Verifica se o cabeçalho de autorização existe
  if (!authHeader) {
    logger.warn('Tentativa de acesso negada: Token não fornecido');
    return res.status(401).json({ error: 'Token não fornecido' });
  }

  // O padrão do cabeçalho é "Bearer TOKEN_AQUI"
  const [, token] = authHeader.split(' ');

  try {
    // 1. Validação do Token JWT usando a secret do seu .env
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 2. Busca o Usuário no banco com todas as relações de segurança necessárias
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: {
        tenant: true,             // Garante o isolamento da empresa
        department: true,         // Departamento principal do usuário
        // NOVO: Busca os departamentos extras que este usuário pode gerenciar
        managedDepartments: {
          select: { departmentId: true }
        },
        // Legado: Verifica se a sessão específica ainda é válida
        sessions: {
          where: { token: token, isActive: true },
          take: 1
        }
      }
    });

    // 3. Validações de Segurança do Usuário
    if (!user) {
      return res.status(401).json({ error: 'Usuário não encontrado no sistema' });
    }

    if (!user.isActive) {
      return res.status(401).json({ error: 'Conta de usuário desativada. Contacte o administrador.' });
    }

    // Valida se a sessão no banco de dados está ativa (Prevenção de roubo de token)
    if (user.sessions.length === 0) {
      return res.status(401).json({ error: 'Sessão inválida, expirada ou encerrada' });
    }

    // 4. CONSTRUÇÃO DO ESCOPO DE ACESSO (O "Pulo do Gato" para o Gerente ADM)
    // Criamos uma lista simples de IDs: [Departamento_Principal, Depto_Extra_1, Depto_Extra_2...]
    const allowedDepartments = [
      user.departmentId,
      ...user.managedDepartments.map(d => d.departmentId)
    ].filter(id => id !== null); // Remove valores nulos caso o usuário não tenha depto principal

    // 5. INJEÇÃO DE CONTEXTO NAS REQUISIÇÕES
    // A partir daqui, qualquer Controller poderá acessar estes dados sem nova consulta ao DB
    req.user = {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      systemRole: user.systemRole,
      tenantId: user.tenantId,
      departmentId: user.departmentId, // Departamento principal
      allowedDepartments: allowedDepartments // Lista completa de permissão de visualização/ação
    };
    
    // Facilitador para queries Prisma (Sempre usar req.tenantId no WHERE)
    req.tenantId = user.tenantId; 

    // 6. ATUALIZAÇÃO DE AUDITORIA (Legado)
    // Registra que o usuário está ativo neste exato momento
    await prisma.user.update({
      where: { id: user.id },
      data: { lastActivityAt: new Date() }
    });

    // Armazena dados de rede para logs de auditoria posteriores
    req.auditData = {
      ip: req.ip || req.headers['x-forwarded-for'] || req.connection.remoteAddress,
      userAgent: req.headers['user-agent']
    };

    return next(); // Prossegue para a rota solicitada

  } catch (err) {
    // Tratamento específico para tokens expirados (Ajuda o Frontend a deslogar o user)
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Sua sessão expirou. Por favor, faça login novamente.' });
    }
    
    logger.error(`Erro crítico de autenticação: ${err.message}`);
    return res.status(401).json({ error: 'Token inválido ou corrompido' });
  }
};

module.exports = authMiddleware;