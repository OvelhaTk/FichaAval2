const { PrismaClient } = require('@prisma/client');
const logger = require('../../utils/logger');

const prisma = new PrismaClient();

const SupplierController = {
  /**
   * Busca Universal: Procura no banco global primeiro
   * Isso evita que o cliente tenha que preencher tudo na mão.
   */
  async lookupUniversal(req, res) {
    const { cnpj } = req.params;

    try {
      // 1. Tenta encontrar no Registro Global do sistema (contribuído por outros usuários)
      let globalData = await prisma.cnpjRegistry.findUnique({
        where: { cnpj }
      });

      // 2. Se não encontrar, o sistema pode buscar na API externa e SALVAR no Global
      if (!globalData) {
        // Aqui chamaria sua função de busca externa (ex: ReceitaWS)
        // const external = await fetchExternalCnpj(cnpj); 
        // globalData = await prisma.cnpjRegistry.create({ data: external });
        return res.status(404).json({ message: "Fornecedor novo no ecossistema." });
      }

      // Se encontrou, retorna os dados para o frontend preencher o formulário automaticamente
      return res.json({
        source: 'ecosystem',
        data: globalData
      });
    } catch (error) {
      return res.status(500).json({ error: 'Erro na busca universal.' });
    }
  },

  /**
   * Salva o fornecedor no Tenant, mas alimenta o Banco Global
   */
  async save(req, res) {
    const { id } = req.params;
    const { cnpj, legalName, tradeName, ...rest } = req.body;
    const { tenantId } = req.user;

    try {
      const result = await prisma.$transaction(async (tx) => {
        // 1. Salva/Atualiza na camada Global (Compartilhada com todos os 100 clientes)
        await tx.cnpjRegistry.upsert({
          where: { cnpj },
          update: { legalName, tradeName, lastQueriedAt: new Date() },
          create: { 
            cnpj, 
            legalName, 
            tradeName, 
            apiSource: 'user_contribution' // Indica que um usuário ajudou a base global
          }
        });

        // 2. Salva na camada Privada (Só o Tenant atual enxerga)
        let supplier;
        const supplierData = { cnpj, legalName, tradeName, ...rest, tenantId };

        if (id) {
          supplier = await tx.supplier.update({
            where: { id, tenantId },
            data: supplierData
          });
        } else {
          supplier = await tx.supplier.create({ data: supplierData });
        }

        return supplier;
      });

      return res.status(201).json(result);
    } catch (error) {
      logger.error(`Erro ao salvar fornecedor: ${error.message}`);
      return res.status(400).json({ error: error.message });
    }
  }
};

module.exports = SupplierController;