const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const logger = require('../../utils/logger'); // Mantém o padrão de logs do legado

const prisma = new PrismaClient();

const UserController = {
  /**
   * Lista todos os usuários do Tenant atual
   */
  async list(req, res) {
    try {
      const users = await prisma.user.findMany({
        where: { 
          tenantId: req.tenantId,
          deletedAt: null 
        },
        include: {
          department: true,
          managedDepartments: {
            include: { department: true }
          }
        },
        orderBy: { fullName: 'asc' }
      });
      return res.json(users);
    } catch (error) {
      logger.error(`Erro ao listar usuários: ${error.message}`);
      return res.status(500).json({ error: 'Erro ao listar usuários.' });
    }
  },

  /**
   * Cria ou Atualiza um usuário com Escopo de Departamentos
   */
  async save(req, res) {
    const { id } = req.params; // Se vier ID, é edição. Se não, é criação.
    const { 
      username, 
      fullName, 
      email, 
      password, 
      departmentId, 
      systemRole, 
      managedDepartments // Array de IDs de departamentos
    } = req.body;
    
    const tenantId = req.tenantId;

    try {
      const result = await prisma.$transaction(async (tx) => {
        let user;

        const userData = {
          username,
          fullName,
          email,
          departmentId,
          systemRole,
          tenantId,
          isActive: true
        };

        // Se houver senha, faz o hash (Segurança do legado)
        if (password) {
          userData.passwordHash = await bcrypt.hash(password, 10);
        }

        if (id) {
          // 1. Atualiza dados básicos do usuário
          user = await tx.user.update({
            where: { id, tenantId },
            data: userData
          });

          // 2. Limpa o escopo antigo de departamentos gerenciados
          await tx.userDepartmentScope.deleteMany({
            where: { userId: id }
          });
        } else {
          // Cria novo usuário
          user = await tx.user.create({
            data: userData
          });
        }

        // 3. Cria o novo escopo de departamentos (Gerente ADM / Acessos extras)
        if (managedDepartments && managedDepartments.length > 0) {
          await tx.userDepartmentScope.createMany({
            data: managedDepartments.map(deptId => ({
              userId: user.id,
              departmentId: deptId
            }))
          });
        }

        // 4. Auditoria (Mantendo padrão do sistema legado)
        await tx.auditLog.create({
          data: {
            userId: req.user.id,
            action: id ? 'UPDATE_USER' : 'CREATE_USER',
            entity: 'User',
            entityId: user.id,
            newData: user,
            ipAddress: req.auditData?.ip,
            userAgent: req.auditData?.userAgent
          }
        });

        return user;
      });

      return res.status(id ? 200 : 201).json(result);
    } catch (error) {
      logger.error(`Erro ao salvar usuário: ${error.message}`);
      return res.status(400).json({ error: 'Erro ao processar solicitação de usuário.' });
    }
  },

  /**
   * Desativa um usuário (Soft Delete)
   */
  async delete(req, res) {
    const { id } = req.params;
    try {
      await prisma.user.update({
        where: { id, tenantId: req.tenantId },
        data: { 
          isActive: false,
          deletedAt: new Date() 
        }
      });
      return res.status(204).send();
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao desativar usuário.' });
    }
  }
};

module.exports = UserController;