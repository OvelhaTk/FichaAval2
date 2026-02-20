// ============================================
// FUNCOES AUXILIARES DO SISTEMA
// Arquivo: backend/src/utils/helpers.js
//
// Funcoes reutilizaveis em todo o sistema.
// Importar onde precisar:
//   const helpers = require("../utils/helpers");
//   const { formatCNPJ, paginate } = require("../utils/helpers");
// ============================================

const crypto = require("crypto");
const { v4: uuidv4 } = require("uuid");

// ============================================
// 1. CNPJ - Validacao e Formatacao
// ============================================

/**
 * Remove tudo que nao e numero do CNPJ
 * Entrada: "12.345.678/0001-90" -> "12345678000190"
 */
function cleanCNPJ(cnpj) {
  if (!cnpj) return "";
  return cnpj.replace(/[^\d]/g, "");
}

/**
 * Formata CNPJ para exibicao
 * Entrada: "12345678000190" -> "12.345.678/0001-90"
 */
function formatCNPJ(cnpj) {
  const clean = cleanCNPJ(cnpj);
  if (clean.length !== 14) return cnpj;
  return clean.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    "$1.$2.$3/$4-$5"
  );
}

/**
 * Valida se o CNPJ e matematicamente valido
 * Retorna true/false
 */
function validateCNPJ(cnpj) {
  const clean = cleanCNPJ(cnpj);
  if (clean.length !== 14) return false;

  // Rejeitar CNPJs com todos os digitos iguais
  if (/^(\d)\1+$/.test(clean)) return false;

  // Calcular primeiro digito verificador
  let sum = 0;
  let weight = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  for (let i = 0; i < 12; i++) {
    sum += parseInt(clean[i]) * weight[i];
  }
  let remainder = sum % 11;
  let digit1 = remainder < 2 ? 0 : 11 - remainder;

  if (parseInt(clean[12]) !== digit1) return false;

  // Calcular segundo digito verificador
  sum = 0;
  weight = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  for (let i = 0; i < 13; i++) {
    sum += parseInt(clean[i]) * weight[i];
  }
  remainder = sum % 11;
  let digit2 = remainder < 2 ? 0 : 11 - remainder;

  if (parseInt(clean[13]) !== digit2) return false;

  return true;
}

// ============================================
// 2. HASH DE INTEGRIDADE (Auditoria)
// Gera um hash SHA-256 do registro para detectar adulteracao
// ============================================

/**
 * Gera hash de integridade de um registro
 * Usado para detectar se alguem alterou o banco direto
 */
function generateIntegrityHash(data) {
  const secret = process.env.CRYPTO_SECRET || "default-secret-key";
  const content = JSON.stringify(data, Object.keys(data).sort());
  return crypto.createHmac("sha256", secret).update(content).digest("hex");
}

/**
 * Verifica se o hash de um registro ainda e valido
 */
function verifyIntegrityHash(data, expectedHash) {
  const currentHash = generateIntegrityHash(data);
  return currentHash === expectedHash;
}

// ============================================
// 3. PAGINACAO
// Padroniza paginacao em todas as listagens
// ============================================

/**
 * Extrai e valida parametros de paginacao da query string
 * Uso: const { page, limit, skip } = paginate(req.query);
 */
function paginate(query) {
  let page = parseInt(query.page) || 1;
  let limit = parseInt(query.limit) || 20;

  // Limites de seguranca
  if (page < 1) page = 1;
  if (limit < 1) limit = 1;
  if (limit > 100) limit = 100;

  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

/**
 * Formata resposta paginada padrao
 */
function paginatedResponse(data, total, page, limit) {
  const totalPages = Math.ceil(total / limit);
  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

// ============================================
// 4. RESPOSTAS PADRONIZADAS DA API
// Garante que todas as respostas sigam o mesmo formato
// ============================================

/**
 * Resposta de sucesso
 * Uso: res.json(successResponse("Usuario criado", { user }));
 */
function successResponse(message, data = null) {
  const response = {
    success: true,
    message,
  };
  if (data !== null) {
    response.data = data;
  }
  return response;
}

/**
 * Resposta de erro
 * Uso: res.status(400).json(errorResponse("CNPJ invalido"));
 */
function errorResponse(message, errors = null) {
  const response = {
    success: false,
    message,
  };
  if (errors !== null) {
    response.errors = errors;
  }
  return response;
}

// ============================================
// 5. UUID
// ============================================

/**
 * Gera um novo UUID v4
 */
function generateUUID() {
  return uuidv4();
}

/**
 * Valida se uma string e um UUID valido
 */
function isValidUUID(str) {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

// ============================================
// 6. DATAS
// ============================================

/**
 * Formata data para exibicao brasileira
 * Entrada: Date object -> "11/02/2026"
 */
function formatDateBR(date) {
  if (!date) return "";
  const d = new Date(date);
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Formata data e hora para exibicao brasileira
 * Entrada: Date object -> "11/02/2026 14:30:00"
 */
function formatDateTimeBR(date) {
  if (!date) return "";
  const d = new Date(date);
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Retorna inicio e fim de um periodo
 * Tipo: "weekly", "monthly", "quarterly"
 */
function getPeriodRange(type, referenceDate = new Date()) {
  const date = new Date(referenceDate);
  let start, end;

  switch (type) {
    case "weekly":
      const dayOfWeek = date.getDay();
      start = new Date(date);
      start.setDate(date.getDate() - dayOfWeek);
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      break;

    case "monthly":
      start = new Date(date.getFullYear(), date.getMonth(), 1);
      end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
      break;

    case "quarterly":
      const quarter = Math.floor(date.getMonth() / 3);
      start = new Date(date.getFullYear(), quarter * 3, 1);
      end = new Date(date.getFullYear(), quarter * 3 + 3, 0, 23, 59, 59, 999);
      break;

    default:
      start = new Date(date.getFullYear(), date.getMonth(), 1);
      end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
  }

  return { start, end };
}

// ============================================
// 7. STRINGS
// ============================================

/**
 * Capitaliza primeira letra de cada palavra
 * "joao da silva" -> "Joao Da Silva"
 */
function capitalizeWords(str) {
  if (!str) return "";
  return str.replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Remove acentos de uma string (para buscas)
 * "avaliação" -> "avaliacao"
 */
function removeAccents(str) {
  if (!str) return "";
  return str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Gera slug a partir de texto
 * "Avaliação de Fornecedores" -> "avaliacao-de-fornecedores"
 */
function slugify(str) {
  if (!str) return "";
  return removeAccents(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ============================================
// 8. FILTROS DE BUSCA
// Monta filtros para Prisma baseado na query string
// ============================================

/**
 * Monta filtro de busca por texto em multiplos campos
 * Suporta multiplos termos separados por espaco
 *
 * Uso: const where = buildSearchFilter(req.query.search, ["legalName", "tradeName", "cnpj"]);
 */
function buildSearchFilter(searchTerm, fields) {
  if (!searchTerm || !fields || fields.length === 0) return {};

  const terms = searchTerm.trim().split(/\s+/);

  return {
    AND: terms.map((term) => ({
      OR: fields.map((field) => ({
        [field]: {
          contains: term,
          mode: "insensitive",
        },
      })),
    })),
  };
}

/**
 * Monta filtro de data (de/ate)
 * Uso: const dateFilter = buildDateFilter(req.query.dateFrom, req.query.dateTo, "createdAt");
 */
function buildDateFilter(dateFrom, dateTo, fieldName = "createdAt") {
  const filter = {};

  if (dateFrom || dateTo) {
    filter[fieldName] = {};
    if (dateFrom) {
      filter[fieldName].gte = new Date(dateFrom);
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      filter[fieldName].lte = end;
    }
  }

  return filter;
}

// ============================================
// EXPORTAR TUDO
// ============================================

module.exports = {
  // CNPJ
  cleanCNPJ,
  formatCNPJ,
  validateCNPJ,

  // Integridade
  generateIntegrityHash,
  verifyIntegrityHash,

  // Paginacao
  paginate,
  paginatedResponse,

  // Respostas API
  successResponse,
  errorResponse,

  // UUID
  generateUUID,
  isValidUUID,

  // Datas
  formatDateBR,
  formatDateTimeBR,
  getPeriodRange,

  // Strings
  capitalizeWords,
  removeAccents,
  slugify,

  // Filtros
  buildSearchFilter,
  buildDateFilter,
};