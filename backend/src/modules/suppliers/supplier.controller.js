// ============================================
// CONTROLLER DE FORNECEDORES
// Arquivo: backend/src/modules/suppliers/supplier.controller.js
//
// Recebe requisicoes HTTP e chama o supplier.service.
//
//   GET    /api/suppliers              -> listar
//   GET    /api/suppliers/:id          -> buscar por ID
//   POST   /api/suppliers              -> criar
//   PUT    /api/suppliers/:id          -> editar
//   DELETE /api/suppliers/:id          -> desativar
//   GET    /api/suppliers/cnpj/:cnpj   -> buscar CNPJ
//   POST   /api/suppliers/cnpj/refresh -> forcar refresh CNPJ
//   POST   /api/suppliers/check-duplicate -> verificar duplicidade
// ============================================

const supplierService = require("./supplier.service");
const { successResponse, errorResponse } = require("../../utils/helpers");
const logger = require("../../utils/logger");

// ============================================
// 1. LISTAR FORNECEDORES
// GET /api/suppliers?page=1&limit=20&search=tech&state=SP
// ============================================
async function listSuppliers(req, res) {
  try {
    const result = await supplierService.listSuppliers(
      req.user.tenantId,
      req.query
    );

    return res.status(200).json(
      successResponse("Lista de fornecedores.", result)
    );
  } catch (error) {
    logger.error("Erro ao listar fornecedores", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao listar fornecedores.")
    );
  }
}

// ============================================
// 2. BUSCAR FORNECEDOR POR ID
// GET /api/suppliers/:id
// ============================================
async function getSupplierById(req, res) {
  try {
    const result = await supplierService.getSupplierById(
      req.user.tenantId,
      req.params.id
    );

    if (!result.success) {
      return res.status(404).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse("Fornecedor encontrado.", result.data)
    );
  } catch (error) {
    logger.error("Erro ao buscar fornecedor", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao buscar fornecedor.")
    );
  }
}

// ============================================
// 3. BUSCAR CNPJ (Base Global + APIs)
// GET /api/suppliers/cnpj/:cnpj
// Retorna dados do CNPJ sem criar fornecedor
// ============================================
async function searchCNPJ(req, res) {
  try {
    const { cnpj } = req.params;

    if (!cnpj) {
      return res.status(400).json(
        errorResponse("Informe o CNPJ.")
      );
    }

    const result = await supplierService.searchCNPJ(cnpj);

    if (!result.success) {
      return res.status(404).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message, {
        source: result.source,
        supplier: result.data,
      })
    );
  } catch (error) {
    logger.error("Erro ao buscar CNPJ", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao buscar CNPJ.")
    );
  }
}

// ============================================
// 4. FORCAR REFRESH DO CNPJ
// POST /api/suppliers/cnpj/refresh
// Body: { cnpj: "12345678000190" }
// ============================================
async function refreshCNPJ(req, res) {
  try {
    const { cnpj } = req.body;

    if (!cnpj) {
      return res.status(400).json(
        errorResponse("Informe o CNPJ.")
      );
    }

    const result = await supplierService.refreshSupplierCNPJ(cnpj);

    if (!result.success) {
      return res.status(404).json(errorResponse(result.message));
    }

    return res.status(200).json(
      successResponse(result.message, {
        source: result.source,
        supplier: result.data,
      })
    );
  } catch (error) {
    logger.error("Erro ao atualizar CNPJ", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao atualizar CNPJ.")
    );
  }
}

// ============================================
// 5. CRIAR FORNECEDOR
// POST /api/suppliers
// Body: { cnpj, legalName, tradeName, address, city, state, ... }
// ============================================
async function createSupplier(req, res) {
  try {
    const result = await supplierService.createSupplier(
      req.user.tenantId,
      req.body,
      req.user.id
    );

    if (!result.success) {
      return res.status(400).json(
        errorResponse(result.message, result.data || null)
      );
    }

    return res.status(201).json(
      successResponse(result.message, result.data)
    );
  } catch (error) {
    logger.error("Erro ao criar fornecedor", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao criar fornecedor.")
    );
  }
}

// ============================================
// 6. EDITAR FORNECEDOR
// PUT /api/suppliers/:id
// Body: { legalName, tradeName, address, city, ... }
// ============================================
async function updateSupplier(req, res) {
  try {
    const result = await supplierService.updateSupplier(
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
    logger.error("Erro ao editar fornecedor", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao editar fornecedor.")
    );
  }
}

// ============================================
// 7. DESATIVAR FORNECEDOR
// DELETE /api/suppliers/:id
// ============================================
async function deleteSupplier(req, res) {
  try {
    const result = await supplierService.deleteSupplier(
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
    logger.error("Erro ao desativar fornecedor", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao desativar fornecedor.")
    );
  }
}

// ============================================
// 8. VERIFICAR DUPLICIDADE (CNPJ + NF)
// POST /api/suppliers/check-duplicate
// Body: { cnpj, invoiceNumber }
// ============================================
async function checkDuplicate(req, res) {
  try {
    const { cnpj, invoiceNumber } = req.body;

    if (!cnpj || !invoiceNumber) {
      return res.status(400).json(
        errorResponse("Informe o CNPJ e o numero da nota fiscal.")
      );
    }

    const result = await supplierService.checkDuplicate(
      req.user.tenantId,
      cnpj,
      invoiceNumber
    );

    return res.status(200).json(
      successResponse(result.message, {
        isDuplicate: result.isDuplicate,
        existingRecord: result.data || null,
      })
    );
  } catch (error) {
    logger.error("Erro ao verificar duplicidade", { error: error.message });
    return res.status(500).json(
      errorResponse("Erro interno ao verificar duplicidade.")
    );
  }
}

module.exports = {
  listSuppliers,
  getSupplierById,
  searchCNPJ,
  refreshCNPJ,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  checkDuplicate,
};