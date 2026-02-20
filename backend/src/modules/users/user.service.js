// ============================================
// SERVICO DE USUARIOS
// Arquivo: backend/src/modules/users/user.service.js
//
// Responsavel por:
// - Listar usuarios (com paginacao e filtros)
// - Criar novo usuario
// - Editar usuario
// - Desativar/ativar usuario (soft delete)
// - Resetar senha
//
// Apenas ADMIN pode executar essas operacoes.
// ============================================

const bcrypt = require("bcryptjs");
const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const {
  paginate,
  paginatedResponse,
  buildSearchFilter,
  isValidUUID,
} = require("../../utils/helpers");

// ============================================
// 1. LISTAR USUARIOS
// ============================================

/**
 * Lista usuarios com paginacao e filtros
 * @param {string} tenantId - ID da empresa
 * @param {object} query - Filtros da query string
 */
async function listUsers(tenantId, query) {
  try {
    const { page, limit, skip } = paginate(query);

    // Montar filtros
    const where = {
      tenantId,
      deletedAt: null, // Nao mostrar deletados
    };

    // Filtro por role
    if (query.role) {
      where.role = query.role.toUpperCase();
    }

    // Filtro por status (ativo/inativo)
    if (query.isActive !== undefined) {
      where.isActive = query.isActive === "true";
    }

    // Filtro por busca de texto
    if (query.search) {
      const searchFilter = buildSearchFilter(query.search, [
        "username",
        "fullName",
        "email",
      ]);
      Object.assign(where, searchFilter);
    }

    // Buscar usuarios
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          username: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          lastActivityAt: true,
          loginAttempts: true,
          lockedUntil: true,
          mustChangePassword: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { fullName: "asc" },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    return paginatedResponse(users, total, page, limit);
  } catch (error) {
    logger.error("Erro ao listar usuarios", { error: error.message });
    throw error;
  }
}

// ============================================
// 2. BUSCAR USUARIO POR ID
// ============================================

/**
 * Retorna um usuario especifico
 * @param {string} tenantId - ID da empresa
 * @param {string} userId - ID do usuario
 */
async function getUserById(tenantId, userId) {
  try {
    if (!isValidUUID(userId)) {
      return { success: false, message: "ID de usuario invalido." };
    }

    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        tenantId,
        deletedAt: null,
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        lastActivityAt: true,
        loginAttempts: true,
        lockedUntil: true,
        mustChangePassword: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return { success: false, message: "Usuario nao encontrado." };
    }

    return { success: true, data: user };
  } catch (error) {
    logger.error("Erro ao buscar usuario", { error: error.message });
    throw error;
  }
}

// ============================================
// 3. CRIAR USUARIO
// ============================================

/**
 * Cria um novo usuario no sistema
 * @param {string} tenantId - ID da empresa
 * @param {object} data - Dados do usuario
 * @param {string} createdById - ID de quem esta criando
 */
async function createUser(tenantId, data, createdById) {
  try {
    const { username, password, fullName, email, role } = data;

    // Validar campos obrigatorios
    if (!username || !password || !fullName || !role) {
      return {
        success: false,
        message: "Campos obrigatorios: username, password, fullName, role.",
      };
    }

    // Validar role
    const validRoles = ["ADMIN", "SUPPLIES", "PURCHASING", "FINANCE"];
    if (!validRoles.includes(role.toUpperCase())) {
      return {
        success: false,
        message: "Role invalido. Use: " + validRoles.join(", "),
      };
    }

    // Validar tamanho da senha
    if (password.length < 8) {
      return {
        success: false,
        message: "Senha deve ter pelo menos 8 caracteres.",
      };
    }

    // Verificar se username ja existe
    const existing = await prisma.user.findFirst({
      where: {
        tenantId,
        username: username.toLowerCase().trim(),
        deletedAt: null,
      },
    });

    if (existing) {
      return {
        success: false,
        message: "Nome de usuario ja esta em uso.",
      };
    }

    // Hash da senha
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(password, salt);

    // Criar usuario
    const user = await prisma.user.create({
      data: {
        tenantId,
        username: username.toLowerCase().trim(),
        passwordHash,
        fullName: fullName.trim(),
        email: email ? email.trim() : null,
        role: role.toUpperCase(),
        isActive: true,
        mustChangePassword: true, // Forcar troca na primeira vez
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: createdById,
        action: "USER_CREATED",
        entity: "User",
        entityId: user.id,
        newData: {
          username: user.username,
          fullName: user.fullName,
          role: user.role,
        },
      },
    });

    logger.audit(
      createdById,
      "USER_CREATED",
      "User",
      user.id,
      { username: user.username, role: user.role }
    );

    return {
      success: true,
      data: user,
      message: "Usuario criado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao criar usuario", { error: error.message });
    throw error;
  }
}

// ============================================
// 4. EDITAR USUARIO
// ============================================

/**
 * Atualiza dados de um usuario
 * @param {string} tenantId - ID da empresa
 * @param {string} userId - ID do usuario a editar
 * @param {object} data - Dados para atualizar
 * @param {string} updatedById - ID de quem esta editando
 */
async function updateUser(tenantId, userId, data, updatedById) {
  try {
    if (!isValidUUID(userId)) {
      return { success: false, message: "ID de usuario invalido." };
    }

    // Buscar usuario atual
    const current = await prisma.user.findFirst({
      where: { id: userId, tenantId, deletedAt: null },
    });

    if (!current) {
      return { success: false, message: "Usuario nao encontrado." };
    }

    // Montar dados para atualizar
    const updateData = {};

    if (data.fullName) updateData.fullName = data.fullName.trim();
    if (data.email !== undefined) updateData.email = data.email ? data.email.trim() : null;

    if (data.role) {
      const validRoles = ["ADMIN", "SUPPLIES", "PURCHASING", "FINANCE"];
      if (!validRoles.includes(data.role.toUpperCase())) {
        return {
          success: false,
          message: "Role invalido. Use: " + validRoles.join(", "),
        };
      }
      updateData.role = data.role.toUpperCase();
    }

    if (data.isActive !== undefined) {
      updateData.isActive = Boolean(data.isActive);
    }

    if (data.username) {
      const newUsername = data.username.toLowerCase().trim();
      // Verificar se ja existe
      const existing = await prisma.user.findFirst({
        where: {
          tenantId,
          username: newUsername,
          deletedAt: null,
          NOT: { id: userId },
        },
      });
      if (existing) {
        return {
          success: false,
          message: "Nome de usuario ja esta em uso.",
        };
      }
      updateData.username = newUsername;
    }

    // Atualizar
    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: updatedById,
        action: "USER_UPDATED",
        entity: "User",
        entityId: userId,
        oldData: {
          username: current.username,
          fullName: current.fullName,
          role: current.role,
          isActive: current.isActive,
        },
        newData: updateData,
      },
    });

    logger.audit(updatedById, "USER_UPDATED", "User", userId, updateData);

    return {
      success: true,
      data: updated,
      message: "Usuario atualizado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao editar usuario", { error: error.message });
    throw error;
  }
}

// ============================================
// 5. DESATIVAR/DELETAR USUARIO (Soft Delete)
// ============================================

/**
 * Desativa um usuario (soft delete)
 * @param {string} tenantId - ID da empresa
 * @param {string} userId - ID do usuario
 * @param {string} deletedById - ID de quem esta deletando
 */
async function deleteUser(tenantId, userId, deletedById) {
  try {
    if (!isValidUUID(userId)) {
      return { success: false, message: "ID de usuario invalido." };
    }

    // Nao pode deletar a si mesmo
    if (userId === deletedById) {
      return {
        success: false,
        message: "Voce nao pode desativar sua propria conta.",
      };
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, tenantId, deletedAt: null },
    });

    if (!user) {
      return { success: false, message: "Usuario nao encontrado." };
    }

    // Soft delete
    await prisma.user.update({
      where: { id: userId },
      data: {
        isActive: false,
        deletedAt: new Date(),
      },
    });

    // Invalidar todas as sessoes do usuario
    await prisma.userSession.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: deletedById,
        action: "USER_DELETED",
        entity: "User",
        entityId: userId,
        oldData: {
          username: user.username,
          fullName: user.fullName,
          role: user.role,
        },
      },
    });

    logger.audit(deletedById, "USER_DELETED", "User", userId, {
      username: user.username,
    });

    return {
      success: true,
      message: "Usuario desativado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao deletar usuario", { error: error.message });
    throw error;
  }
}

// ============================================
// 6. RESETAR SENHA
// ============================================

/**
 * Reseta a senha de um usuario (Admin)
 * @param {string} tenantId - ID da empresa
 * @param {string} userId - ID do usuario
 * @param {string} newPassword - Nova senha
 * @param {string} resetById - ID de quem esta resetando
 */
async function resetPassword(tenantId, userId, newPassword, resetById) {
  try {
    if (!isValidUUID(userId)) {
      return { success: false, message: "ID de usuario invalido." };
    }

    if (!newPassword || newPassword.length < 8) {
      return {
        success: false,
        message: "Nova senha deve ter pelo menos 8 caracteres.",
      };
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, tenantId, deletedAt: null },
    });

    if (!user) {
      return { success: false, message: "Usuario nao encontrado." };
    }

    // Hash da nova senha
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        mustChangePassword: true,
        loginAttempts: 0,
        lockedUntil: null,
        passwordChangedAt: new Date(),
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: resetById,
        action: "PASSWORD_RESET",
        entity: "User",
        entityId: userId,
        newData: { resetBy: resetById },
      },
    });

    logger.audit(resetById, "PASSWORD_RESET", "User", userId);

    return {
      success: true,
      message: "Senha resetada. Usuario devera trocar no proximo login.",
    };
  } catch (error) {
    logger.error("Erro ao resetar senha", { error: error.message });
    throw error;
  }
}

// ============================================
// 7. DESBLOQUEAR CONTA
// ============================================

/**
 * Desbloqueia conta de usuario bloqueada por tentativas
 * @param {string} tenantId - ID da empresa
 * @param {string} userId - ID do usuario
 * @param {string} unlockedById - ID de quem esta desbloqueando
 */
async function unlockUser(tenantId, userId, unlockedById) {
  try {
    if (!isValidUUID(userId)) {
      return { success: false, message: "ID de usuario invalido." };
    }

    const user = await prisma.user.findFirst({
      where: { id: userId, tenantId, deletedAt: null },
    });

    if (!user) {
      return { success: false, message: "Usuario nao encontrado." };
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        loginAttempts: 0,
        lockedUntil: null,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: unlockedById,
        action: "USER_UNLOCKED",
        entity: "User",
        entityId: userId,
        newData: { unlockedBy: unlockedById },
      },
    });

    logger.audit(unlockedById, "USER_UNLOCKED", "User", userId);

    return {
      success: true,
      message: "Conta desbloqueada com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao desbloquear usuario", { error: error.message });
    throw error;
  }
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  resetPassword,
  unlockUser,
};