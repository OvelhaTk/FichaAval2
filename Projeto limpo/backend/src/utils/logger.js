// ============================================
// SISTEMA DE LOGS PROFISSIONAL
// Arquivo: backend/src/utils/logger.js
//
// Grava logs em arquivos dentro da pasta /logs
// Niveis: error, warn, info, debug
//
// Uso em qualquer arquivo:
//   const logger = require('../utils/logger');
//   logger.info('Mensagem aqui');
//   logger.error('Erro aqui', { detalhes: erro });
// ============================================

const winston = require('winston');
const path = require('path');
const fs = require('fs');

// Criar pasta de logs se nao existir
const logDir = path.join(__dirname, '..', '..', 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Formato personalizado para os logs
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'DD/MM/YYYY HH:mm:ss',
  }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    let log = `[${timestamp}] ${level.toUpperCase()}: ${message}`;
    if (stack) {
      log += `\n${stack}`;
    }
    if (Object.keys(meta).length > 0) {
      log += `\n${JSON.stringify(meta, null, 2)}`;
    }
    return log;
  })
);

// Formato colorido para o console (desenvolvimento)
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss',
  }),
  winston.format.printf(({ timestamp, level, message }) => {
    return `[${timestamp}] ${level}: ${message}`;
  })
);

// Criar o logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  transports: [
    // Arquivo de TODOS os logs
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      maxsize: 5242880, // 5MB por arquivo
      maxFiles: 10,     // Manter 10 arquivos (50MB total)
    }),

    // Arquivo SOMENTE de erros
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      maxsize: 5242880,
      maxFiles: 10,
    }),

    // Arquivo de AUDITORIA (acoes de usuarios)
    new winston.transports.File({
      filename: path.join(logDir, 'audit.log'),
      level: 'info',
      maxsize: 10485760, // 10MB
      maxFiles: 20,
    }),
  ],
});

// Em desenvolvimento, mostrar logs no console tambem
if (process.env.NODE_ENV === 'development') {
  logger.add(
    new winston.transports.Console({
      format: consoleFormat,
    })
  );
}

// ============================================
// FUNCOES AUXILIARES PARA AUDITORIA
// ============================================

// Registrar acao de usuario (para audit trail)
logger.audit = (userId, action, entity, entityId, details = {}) => {
  logger.info(`AUDIT: [${action}] ${entity}:${entityId || 'N/A'} by user:${userId}`, {
    audit: true,
    userId,
    action,
    entity,
    entityId,
    details,
    timestamp: new Date().toISOString(),
  });
};

// Registrar tentativa de login
logger.loginAttempt = (username, success, ip) => {
  const level = success ? 'info' : 'warn';
  logger[level](`LOGIN ${success ? 'SUCESSO' : 'FALHA'}: ${username} de ${ip}`);
};

// Registrar erro de seguranca
logger.security = (message, details = {}) => {
  logger.warn(`SECURITY: ${message}`, {
    security: true,
    ...details,
    timestamp: new Date().toISOString(),
  });
};

module.exports = logger;