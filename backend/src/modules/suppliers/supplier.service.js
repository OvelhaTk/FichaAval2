// ============================================
// SERVICO DE FORNECEDORES
// Arquivo: backend/src/modules/suppliers/supplier.service.js
//
// Responsavel por:
// - Listar fornecedores (com paginacao e filtros)
// - Buscar fornecedor por ID
// - Criar fornecedor (com busca automatica de CNPJ)
// - Editar fornecedor
// - Desativar fornecedor (soft delete)
// - Buscar CNPJ (consulta base global + APIs)
// - Verificar duplicidade de CNPJ + NF
//
// O CNPJ e buscado primeiro na base global (cnpj_registry).
// Se nao existir, busca nas 5 APIs e salva na base global.
// Isso economiza API para TODAS as empresas do sistema.
// ============================================

const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const { lookupCNPJ, refreshCNPJ } = require("../../utils/cnpj-lookup");
const {
  paginate,
  paginatedResponse,
  buildSearchFilter,
  buildDateFilter,
  cleanCNPJ,
  formatCNPJ,
  validateCNPJ,
  isValidUUID,
} = require("../../utils/helpers");

// ============================================
// 1. LISTAR FORNECEDORES
// ============================================

/**
 * Lista fornecedores com paginacao, filtros e busca
 * @param {string} tenantId - ID da empresa
 * @param {object} query - Filtros da query string
 */
async function listSuppliers(tenantId, query) {
  try {
    const { page, limit, skip } = paginate(query);

    // Montar filtros
    const where = {
      tenantId,
      deletedAt: null,
    };

    // Filtro por status ativo/inativo
    if (query.isActive !== undefined) {
      where.isActive = query.isActive === "true";
    }

    // Filtro por estado (UF)
    if (query.state) {
      where.state = query.state.toUpperCase();
    }

    // Filtro por cidade
    if (query.city) {
      where.city = {
        contains: query.city,
        mode: "insensitive",
      };
    }

    // Filtro por busca de texto (nome, CNPJ, email)
    if (query.search) {
      const searchFilter = buildSearchFilter(query.search, [
        "legalName",
        "tradeName",
        "cnpj",
        "email",
        "contactName",
      ]);
      Object.assign(where, searchFilter);
    }

    // Filtro por data de criacao
    if (query.dateFrom || query.dateTo) {
      const dateFilter = buildDateFilter(
        query.dateFrom,
        query.dateTo,
        "createdAt"
      );
      Object.assign(where, dateFilter);
    }

    // Ordenacao
    let orderBy = { legalName: "asc" };
    if (query.sortBy) {
      const direction = query.sortDir === "desc" ? "desc" : "asc";
      orderBy = { [query.sortBy]: direction };
    }

    // Buscar fornecedores
    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        select: {
          id: true,
          cnpj: true,
          legalName: true,
          tradeName: true,
          city: true,
          state: true,
          phone: true,
          email: true,
          contactName: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          _count: {
            select: {
              evaluationRecords: true,
            },
          },
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.supplier.count({ where }),
    ]);

    // Formatar CNPJ para exibicao
    const formatted = suppliers.map((s) => ({
      ...s,
      cnpjFormatted: formatCNPJ(s.cnpj),
      totalEvaluations: s._count.evaluationRecords,
      _count: undefined,
    }));

    return paginatedResponse(formatted, total, page, limit);
  } catch (error) {
    logger.error("Erro ao listar fornecedores", { error: error.message });
    throw error;
  }
}

// ============================================
// 2. BUSCAR FORNECEDOR POR ID
// ============================================

/**
 * Retorna um fornecedor especifico com historico de avaliacoes
 * @param {string} tenantId - ID da empresa
 * @param {string} supplierId - ID do fornecedor
 */
async function getSupplierById(tenantId, supplierId) {
  try {
    if (!isValidUUID(supplierId)) {
      return { success: false, message: "ID de fornecedor invalido." };
    }

    const supplier = await prisma.supplier.findFirst({
      where: {
        id: supplierId,
        tenantId,
        deletedAt: null,
      },
      include: {
        evaluationRecords: {
          where: { deletedAt: null },
          select: {
            id: true,
            invoiceNumber: true,
            deliveryDate: true,
            status: true,
            finalClassification: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        },
      },
    });

    if (!supplier) {
      return { success: false, message: "Fornecedor nao encontrado." };
    }

    return {
      success: true,
      data: {
        ...supplier,
        cnpjFormatted: formatCNPJ(supplier.cnpj),
      },
    };
  } catch (error) {
    logger.error("Erro ao buscar fornecedor", { error: error.message });
    throw error;
  }
}

// ============================================
// 3. BUSCAR CNPJ (Base Global + APIs)
// ============================================

/**
 * Busca dados de um CNPJ na base global ou APIs
 * Nao cria o fornecedor, apenas retorna os dados.
 * O frontend usa isso para preencher o formulario.
 *
 * @param {string} cnpj - CNPJ com ou sem formatacao
 */
async function searchCNPJ(cnpj) {
  try {
    const cleaned = cleanCNPJ(cnpj);

    // Validar CNPJ matematicamente
    if (!validateCNPJ(cleaned)) {
      return {
        success: false,
        message: "CNPJ invalido. Verifique os digitos.",
      };
    }

    // Buscar na base global (cnpj_registry) + APIs com fallback
    const result = await lookupCNPJ(cleaned);

    return result;
  } catch (error) {
    logger.error("Erro ao buscar CNPJ", { error: error.message });
    throw error;
  }
}

// ============================================
// 4. CRIAR FORNECEDOR
// ============================================

/**
 * Cria um novo fornecedor
 * Se o CNPJ ja estiver na base global, preenche automaticamente.
 *
 * @param {string} tenantId - ID da empresa
 * @param {object} data - Dados do fornecedor
 * @param {string} createdById - ID de quem esta criando
 */
async function createSupplier(tenantId, data, createdById) {
  try {
    const { cnpj, legalName, tradeName, address, city, state, zipCode, phone, email, contactName, stateReg } = data;

    // Validar CNPJ obrigatorio
    if (!cnpj) {
      return {
        success: false,
        message: "CNPJ e obrigatorio.",
      };
    }

    const cleaned = cleanCNPJ(cnpj);

    // Validar CNPJ matematicamente
    if (!validateCNPJ(cleaned)) {
      return {
        success: false,
        message: "CNPJ invalido. Verifique os digitos.",
      };
    }

    // Verificar se ja existe para esta empresa
    const existing = await prisma.supplier.findFirst({
      where: {
        tenantId,
        cnpj: cleaned,
        deletedAt: null,
      },
    });

    if (existing) {
      return {
        success: false,
        message: "Fornecedor com este CNPJ ja esta cadastrado.",
        data: {
          existingId: existing.id,
          existingName: existing.legalName,
        },
      };
    }

    // Se nao informou o nome, tentar buscar na base global
    let finalLegalName = legalName;
    if (!finalLegalName || finalLegalName.trim() === "") {
      const lookup = await lookupCNPJ(cleaned);
      if (lookup.success) {
        finalLegalName = lookup.data.legalName;
      }
    }

    if (!finalLegalName || finalLegalName.trim() === "") {
      return {
        success: false,
        message: "Razao social e obrigatoria. Informe manualmente ou verifique o CNPJ.",
      };
    }

    // Criar fornecedor
    const supplier = await prisma.supplier.create({
      data: {
        tenantId,
        cnpj: cleaned,
        legalName: finalLegalName.trim(),
        tradeName: tradeName ? tradeName.trim() : null,
        stateReg: stateReg ? stateReg.trim() : null,
        address: address ? address.trim() : null,
        city: city ? city.trim() : null,
        state: state ? state.toUpperCase().trim() : null,
        zipCode: zipCode ? zipCode.replace(/\D/g, "") : null,
        phone: phone ? phone.trim() : null,
        email: email ? email.trim().toLowerCase() : null,
        contactName: contactName ? contactName.trim() : null,
        isActive: true,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: createdById,
        action: "SUPPLIER_CREATED",
        entity: "Supplier",
        entityId: supplier.id,
        newData: {
          cnpj: cleaned,
          legalName: supplier.legalName,
        },
      },
    });

    logger.audit(createdById, "SUPPLIER_CREATED", "Supplier", supplier.id, {
      cnpj: cleaned,
      legalName: supplier.legalName,
    });

    return {
      success: true,
      data: {
        ...supplier,
        cnpjFormatted: formatCNPJ(supplier.cnpj),
      },
      message: "Fornecedor criado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao criar fornecedor", { error: error.message });
    throw error;
  }
}

// ============================================
// 5. EDITAR FORNECEDOR
// ============================================

/**
 * Atualiza dados de um fornecedor
 * O CNPJ NAO pode ser alterado (integridade do historico)
 *
 * @param {string} tenantId - ID da empresa
 * @param {string} supplierId - ID do fornecedor
 * @param {object} data - Dados para atualizar
 * @param {string} updatedById - ID de quem esta editando
 */
async function updateSupplier(tenantId, supplierId, data, updatedById) {
  try {
    if (!isValidUUID(supplierId)) {
      return { success: false, message: "ID de fornecedor invalido." };
    }

    // Buscar fornecedor atual
    const current = await prisma.supplier.findFirst({
      where: { id: supplierId, tenantId, deletedAt: null },
    });

    if (!current) {
      return { success: false, message: "Fornecedor nao encontrado." };
    }

    // Montar dados para atualizar (CNPJ nao pode mudar)
    const updateData = {};

    if (data.legalName) updateData.legalName = data.legalName.trim();
    if (data.tradeName !== undefined) updateData.tradeName = data.tradeName ? data.tradeName.trim() : null;
    if (data.stateReg !== undefined) updateData.stateReg = data.stateReg ? data.stateReg.trim() : null;
    if (data.address !== undefined) updateData.address = data.address ? data.address.trim() : null;
    if (data.city !== undefined) updateData.city = data.city ? data.city.trim() : null;
    if (data.state !== undefined) updateData.state = data.state ? data.state.toUpperCase().trim() : null;
    if (data.zipCode !== undefined) updateData.zipCode = data.zipCode ? data.zipCode.replace(/\D/g, "") : null;
    if (data.phone !== undefined) updateData.phone = data.phone ? data.phone.trim() : null;
    if (data.email !== undefined) updateData.email = data.email ? data.email.trim().toLowerCase() : null;
    if (data.contactName !== undefined) updateData.contactName = data.contactName ? data.contactName.trim() : null;
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);

    // Atualizar
    const updated = await prisma.supplier.update({
      where: { id: supplierId },
      data: updateData,
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: updatedById,
        action: "SUPPLIER_UPDATED",
        entity: "Supplier",
        entityId: supplierId,
        oldData: {
          legalName: current.legalName,
          tradeName: current.tradeName,
          city: current.city,
          state: current.state,
          phone: current.phone,
          email: current.email,
        },
        newData: updateData,
      },
    });

    logger.audit(updatedById, "SUPPLIER_UPDATED", "Supplier", supplierId, updateData);

    return {
      success: true,
      data: {
        ...updated,
        cnpjFormatted: formatCNPJ(updated.cnpj),
      },
      message: "Fornecedor atualizado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao editar fornecedor", { error: error.message });
    throw error;
  }
}

// ============================================
// 6. DESATIVAR FORNECEDOR (Soft Delete)
// ============================================

/**
 * Desativa um fornecedor (nao apaga do banco)
 * Historico de avaliacoes e preservado.
 *
 * @param {string} tenantId - ID da empresa
 * @param {string} supplierId - ID do fornecedor
 * @param {string} deletedById - ID de quem esta deletando
 */
async function deleteSupplier(tenantId, supplierId, deletedById) {
  try {
    if (!isValidUUID(supplierId)) {
      return { success: false, message: "ID de fornecedor invalido." };
    }

    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, tenantId, deletedAt: null },
    });

    if (!supplier) {
      return { success: false, message: "Fornecedor nao encontrado." };
    }

    // Verificar se tem avaliacoes em andamento
    const pendingCount = await prisma.evaluationRecord.count({
      where: {
        supplierId,
        deletedAt: null,
        status: {
          in: ["NEW", "EVALUATED_SUPPLIES", "EVALUATED_PURCHASING"],
        },
      },
    });

    if (pendingCount > 0) {
      return {
        success: false,
        message: `Fornecedor tem ${pendingCount} avaliacao(oes) em andamento. Conclua ou cancele antes de desativar.`,
      };
    }

    // Soft delete
    await prisma.supplier.update({
      where: { id: supplierId },
      data: {
        isActive: false,
        deletedAt: new Date(),
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: deletedById,
        action: "SUPPLIER_DELETED",
        entity: "Supplier",
        entityId: supplierId,
        oldData: {
          cnpj: supplier.cnpj,
          legalName: supplier.legalName,
        },
      },
    });

    logger.audit(deletedById, "SUPPLIER_DELETED", "Supplier", supplierId, {
      cnpj: supplier.cnpj,
      legalName: supplier.legalName,
    });

    return {
      success: true,
      message: "Fornecedor desativado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao desativar fornecedor", { error: error.message });
    throw error;
  }
}

// ============================================
// 7. VERIFICAR DUPLICIDADE (CNPJ + NF)
// ============================================

/**
 * Verifica se ja existe um registro com mesmo CNPJ + NF
 * Usado antes de criar uma nova avaliacao
 *
 * @param {string} tenantId - ID da empresa
 * @param {string} cnpj - CNPJ do fornecedor
 * @param {string} invoiceNumber - Numero da nota fiscal
 */
async function checkDuplicate(tenantId, cnpj, invoiceNumber) {
  try {
    const cleaned = cleanCNPJ(cnpj);

    const existing = await prisma.evaluationRecord.findFirst({
      where: {
        tenantId,
        deletedAt: null,
        invoiceNumber: invoiceNumber.trim(),
        supplier: {
          cnpj: cleaned,
        },
      },
      include: {
        supplier: {
          select: {
            legalName: true,
            cnpj: true,
          },
        },
      },
    });

    if (existing) {
      return {
        success: true,
        isDuplicate: true,
        data: {
          recordId: existing.id,
          supplierName: existing.supplier.legalName,
          invoiceNumber: existing.invoiceNumber,
          createdAt: existing.createdAt,
          status: existing.status,
        },
        message: "Ja existe um registro com este CNPJ e numero de NF.",
      };
    }

    return {
      success: true,
      isDuplicate: false,
      message: "Nenhum registro duplicado encontrado.",
    };
  } catch (error) {
    logger.error("Erro ao verificar duplicidade", { error: error.message });
    throw error;
  }
}

// ============================================
// 8. ATUALIZAR DADOS DO CNPJ (forcar refresh)
// ============================================

/**
 * Forca nova busca do CNPJ nas APIs
 * Atualiza a base global com dados mais recentes
 *
 * @param {string} cnpj - CNPJ para atualizar
 */
async function refreshSupplierCNPJ(cnpj) {
  try {
    const cleaned = cleanCNPJ(cnpj);

    if (!validateCNPJ(cleaned)) {
      return {
        success: false,
        message: "CNPJ invalido.",
      };
    }

    const result = await refreshCNPJ(cleaned);
    return result;
  } catch (error) {
    logger.error("Erro ao atualizar CNPJ", { error: error.message });
    throw error;
  }
}

module.exports = {
  listSuppliers,
  getSupplierById,
  searchCNPJ,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  checkDuplicate,
  refreshSupplierCNPJ,
};