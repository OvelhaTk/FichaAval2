// ============================================
// SERVICO DE BUSCA DE CNPJ - 5 APIs + BASE GLOBAL
// Arquivo: backend/src/utils/cnpj-lookup.js
//
// COMO FUNCIONA:
// 1. Usuario digita o CNPJ
// 2. Sistema busca na tabela cnpj_registry (base global)
// 3. Se encontrar -> retorna do banco (ZERO API gasta)
// 4. Se NAO encontrar -> tenta API 1, se falhar API 2, etc.
// 5. Quando encontrar -> salva na cnpj_registry
// 6. Todas as empresas se beneficiam desse cadastro
//
// APIs CONFIGURADAS (em ordem de prioridade):
// 1. BrasilAPI (https://brasilapi.com.br) - Gratuita
// 2. ReceitaWS (https://receitaws.com.br) - 3 req/min gratis
// 3. CNPJ.ws (https://cnpj.ws) - Gratuita com limites
// 4. Minha Receita (https://minhareceita.org) - Open source
// 5. CNPJa (https://cnpja.com) - Backup final
//
// QUANTO MAIS O SISTEMA E USADO, MENOS API GASTA!
// ============================================

const { prisma } = require("../config/database");
const logger = require("./logger");
const { cleanCNPJ } = require("./helpers");

// ============================================
// CONFIGURACAO DAS 5 APIs
// Cada uma tem: nome, URL, funcao de parse, status
// ============================================

const API_PROVIDERS = [
  {
    name: "BrasilAPI",
    buildUrl: (cnpj) => `https://brasilapi.com.br/api/cnpj/v1/${cnpj}`,
    parseResponse: (data) => ({
      legalName: data.razao_social || "",
      tradeName: data.nome_fantasia || "",
      status: data.descricao_situacao_cadastral || "",
      companyType: data.descricao_tipo_de_empresa || "",
      address: [
        data.descricao_tipo_de_logradouro,
        data.logradouro,
        data.numero,
        data.complemento,
      ]
        .filter(Boolean)
        .join(" "),
      neighborhood: data.bairro || "",
      city: data.municipio || "",
      state: data.uf || "",
      zipCode: data.cep ? data.cep.replace(/\D/g, "") : "",
      phone: data.ddd_telefone_1 || "",
      email: data.email || "",
      mainActivity: data.cnae_fiscal_descricao || "",
      secondaryActivities: data.cnaes_secundarios
        ? data.cnaes_secundarios
            .map((c) => c.descricao)
            .filter(Boolean)
            .join("; ")
        : "",
      openDate: data.data_inicio_atividade || "",
      capitalStock: data.capital_social || 0,
      legalNature: data.descricao_natureza_juridica || "",
      federativeEntity: data.ente_federativo_responsavel || "",
    }),
  },
  {
    name: "ReceitaWS",
    buildUrl: (cnpj) => `https://receitaws.com.br/v1/cnpj/${cnpj}`,
    parseResponse: (data) => ({
      legalName: data.nome || "",
      tradeName: data.fantasia || "",
      status: data.situacao || "",
      companyType: data.tipo || "",
      address: [data.logradouro, data.numero, data.complemento]
        .filter(Boolean)
        .join(" "),
      neighborhood: data.bairro || "",
      city: data.municipio || "",
      state: data.uf || "",
      zipCode: data.cep ? data.cep.replace(/[.\-/]/g, "") : "",
      phone: data.telefone || "",
      email: data.email || "",
      mainActivity: data.atividade_principal
        ? data.atividade_principal.map((a) => a.text).join("; ")
        : "",
      secondaryActivities: data.atividades_secundarias
        ? data.atividades_secundarias.map((a) => a.text).join("; ")
        : "",
      openDate: data.abertura || "",
      capitalStock: data.capital_social
        ? parseFloat(data.capital_social)
        : 0,
      legalNature: data.natureza_juridica || "",
      federativeEntity: data.efr || "",
    }),
  },
  {
    name: "CNPJws",
    buildUrl: (cnpj) => `https://open.cnpja.com/office/${cnpj}`,
    parseResponse: (data) => ({
      legalName: data.company ? data.company.name : data.alias || "",
      tradeName: data.alias || "",
      status: data.status ? data.status.text : "",
      companyType: data.company ? data.company.nature.text : "",
      address: data.address
        ? [
            data.address.street,
            data.address.number,
            data.address.details,
          ]
            .filter(Boolean)
            .join(" ")
        : "",
      neighborhood: data.address ? data.address.district || "" : "",
      city: data.address ? data.address.city || "" : "",
      state: data.address ? data.address.state || "" : "",
      zipCode: data.address
        ? String(data.address.zip || "").replace(/\D/g, "")
        : "",
      phone: data.phones && data.phones[0]
        ? `${data.phones[0].area}${data.phones[0].number}`
        : "",
      email: data.emails && data.emails[0]
        ? data.emails[0].address
        : "",
      mainActivity: data.mainActivity ? data.mainActivity.text : "",
      secondaryActivities: data.sideActivities
        ? data.sideActivities.map((a) => a.text).join("; ")
        : "",
      openDate: data.founded || "",
      capitalStock: data.company ? data.company.equity || 0 : 0,
      legalNature: data.company ? data.company.nature.text : "",
      federativeEntity: "",
    }),
  },
  {
    name: "MinhaReceita",
    buildUrl: (cnpj) => `https://minhareceita.org/${cnpj}`,
    parseResponse: (data) => ({
      legalName: data.razao_social || "",
      tradeName: data.nome_fantasia || "",
      status: data.descricao_situacao_cadastral || "",
      companyType: "",
      address: [
        data.descricao_tipo_logradouro,
        data.logradouro,
        data.numero,
        data.complemento,
      ]
        .filter(Boolean)
        .join(" "),
      neighborhood: data.bairro || "",
      city: data.municipio || "",
      state: data.uf || "",
      zipCode: data.cep ? String(data.cep).replace(/\D/g, "") : "",
      phone: data.ddd_telefone_1 || "",
      email: data.email || "",
      mainActivity: data.cnae_fiscal_descricao || "",
      secondaryActivities: data.cnaes_secundarios
        ? data.cnaes_secundarios
            .map((c) => c.descricao)
            .filter(Boolean)
            .join("; ")
        : "",
      openDate: data.data_inicio_atividade || "",
      capitalStock: data.capital_social || 0,
      legalNature: data.natureza_juridica || "",
      federativeEntity: data.ente_federativo || "",
    }),
  },
  {
    name: "CNPJaBrasil",
    buildUrl: (cnpj) =>
      `https://publica.cnpj.ws/cnpj/${cnpj}`,
    parseResponse: (data) => ({
      legalName: data.razao_social || "",
      tradeName: data.estabelecimento
        ? data.estabelecimento.nome_fantasia || ""
        : "",
      status: data.estabelecimento
        ? data.estabelecimento.situacao_cadastral || ""
        : "",
      companyType: data.natureza_juridica
        ? data.natureza_juridica.descricao
        : "",
      address: data.estabelecimento
        ? [
            data.estabelecimento.tipo_logradouro,
            data.estabelecimento.logradouro,
            data.estabelecimento.numero,
            data.estabelecimento.complemento,
          ]
            .filter(Boolean)
            .join(" ")
        : "",
      neighborhood: data.estabelecimento
        ? data.estabelecimento.bairro || ""
        : "",
      city: data.estabelecimento && data.estabelecimento.cidade
        ? data.estabelecimento.cidade.nome || ""
        : "",
      state: data.estabelecimento && data.estabelecimento.estado
        ? data.estabelecimento.estado.sigla || ""
        : "",
      zipCode: data.estabelecimento
        ? String(data.estabelecimento.cep || "").replace(/\D/g, "")
        : "",
      phone: data.estabelecimento
        ? `${data.estabelecimento.ddd1 || ""}${
            data.estabelecimento.telefone1 || ""
          }`
        : "",
      email: data.estabelecimento
        ? data.estabelecimento.email || ""
        : "",
      mainActivity: data.estabelecimento &&
        data.estabelecimento.atividade_principal
        ? data.estabelecimento.atividade_principal.descricao
        : "",
      secondaryActivities: data.estabelecimento &&
        data.estabelecimento.atividades_secundarias
        ? data.estabelecimento.atividades_secundarias
            .map((a) => a.descricao)
            .join("; ")
        : "",
      openDate: data.estabelecimento
        ? data.estabelecimento.data_inicio_atividade || ""
        : "",
      capitalStock: data.capital_social || 0,
      legalNature: data.natureza_juridica
        ? data.natureza_juridica.descricao
        : "",
      federativeEntity: data.ente_federativo_responsavel || "",
    }),
  },
];

// ============================================
// FUNCAO PRINCIPAL: lookupCNPJ
// Busca CNPJ na base global, se nao tiver chama APIs
// ============================================

/**
 * Busca dados de um CNPJ
 * @param {string} cnpj - CNPJ com ou sem formatacao
 * @returns {object} Dados do fornecedor
 *
 * Retorno:
 * {
 *   success: true/false,
 *   source: "database" ou "BrasilAPI" etc,
 *   data: { legalName, tradeName, city, state, ... },
 *   message: "Encontrado na base global" ou "Encontrado via API"
 * }
 */
async function lookupCNPJ(cnpj) {
  const cleanedCNPJ = cleanCNPJ(cnpj);

  if (cleanedCNPJ.length !== 14) {
    return {
      success: false,
      source: null,
      data: null,
      message: "CNPJ deve ter 14 digitos.",
    };
  }

  // ============================================
  // PASSO 1: Buscar na base global (cnpj_registry)
  // Se existir, retorna do banco e incrementa hitCount
  // ============================================
  try {
    const cached = await prisma.cnpjRegistry.findUnique({
      where: { cnpj: cleanedCNPJ },
    });

    if (cached) {
      // Incrementar contador de buscas (popularidade)
      await prisma.cnpjRegistry.update({
        where: { cnpj: cleanedCNPJ },
        data: {
          hitCount: { increment: 1 },
          lastQueriedAt: new Date(),
        },
      });

      logger.info(
        `CNPJ ${cleanedCNPJ} encontrado na base global (hit #${
          cached.hitCount + 1
        })`
      );

      return {
        success: true,
        source: "database",
        data: {
          cnpj: cleanedCNPJ,
          legalName: cached.legalName,
          tradeName: cached.tradeName,
          status: cached.status,
          companyType: cached.companyType,
          address: cached.address,
          neighborhood: cached.neighborhood,
          city: cached.city,
          state: cached.state,
          zipCode: cached.zipCode,
          phone: cached.phone,
          email: cached.email,
          mainActivity: cached.mainActivity,
          secondaryActivities: cached.secondaryActivities,
          openDate: cached.openDate,
          capitalStock: cached.capitalStock,
          legalNature: cached.legalNature,
          federativeEntity: cached.federativeEntity,
        },
        message: `Encontrado na base global (${cached.hitCount + 1} consultas)`,
      };
    }
  } catch (dbError) {
    logger.warn("Erro ao buscar CNPJ na base global", {
      cnpj: cleanedCNPJ,
      error: dbError.message,
    });
    // Continua para busca via API mesmo se o banco falhar
  }

  // ============================================
  // PASSO 2: Buscar nas APIs (fallback automatico)
  // Tenta API 1, se falhar tenta API 2, etc.
  // ============================================
  for (const provider of API_PROVIDERS) {
    try {
      logger.info(`Buscando CNPJ ${cleanedCNPJ} via ${provider.name}...`);

      const url = provider.buildUrl(cleanedCNPJ);

      // Fazer requisicao HTTP com timeout de 10 segundos
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      const response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "SupplierEvalSystem/1.0",
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      // Verificar resposta
      if (!response.ok) {
        // 429 = Limite excedido, tentar proxima API
        if (response.status === 429) {
          logger.warn(
            `${provider.name}: Limite de requisicoes excedido (429). Tentando proxima API...`
          );
          continue;
        }
        // 404 = CNPJ nao encontrado nessa API
        if (response.status === 404) {
          logger.info(
            `${provider.name}: CNPJ ${cleanedCNPJ} nao encontrado (404). Tentando proxima API...`
          );
          continue;
        }
        // Outro erro
        logger.warn(
          `${provider.name}: Erro HTTP ${response.status}. Tentando proxima API...`
        );
        continue;
      }

      const rawData = await response.json();

      // Parsear resposta usando a funcao especifica do provider
      const parsedData = provider.parseResponse(rawData);

      // Verificar se retornou ao menos o nome legal
      if (!parsedData.legalName || parsedData.legalName.trim() === "") {
        logger.warn(
          `${provider.name}: Resposta sem razao social. Tentando proxima API...`
        );
        continue;
      }

      // ============================================
      // PASSO 3: Salvar na base global para futuro uso
      // ============================================
      try {
        await prisma.cnpjRegistry.create({
          data: {
            cnpj: cleanedCNPJ,
            legalName: parsedData.legalName,
            tradeName: parsedData.tradeName || null,
            status: parsedData.status || null,
            companyType: parsedData.companyType || null,
            address: parsedData.address || null,
            neighborhood: parsedData.neighborhood || null,
            city: parsedData.city || null,
            state: parsedData.state || null,
            zipCode: parsedData.zipCode || null,
            phone: parsedData.phone || null,
            email: parsedData.email || null,
            mainActivity: parsedData.mainActivity || null,
            secondaryActivities: parsedData.secondaryActivities || null,
            openDate: parsedData.openDate || null,
            capitalStock: parsedData.capitalStock || null,
            legalNature: parsedData.legalNature || null,
            federativeEntity: parsedData.federativeEntity || null,
            apiSource: provider.name,
            rawData: rawData,
            hitCount: 1,
            lastQueriedAt: new Date(),
            needsRefresh: false,
          },
        });

        logger.info(
          `CNPJ ${cleanedCNPJ} salvo na base global via ${provider.name}`
        );
      } catch (saveError) {
        // Se der erro ao salvar (ex: duplicata), nao impede o retorno
        logger.warn("Erro ao salvar CNPJ na base global", {
          cnpj: cleanedCNPJ,
          error: saveError.message,
        });
      }

      return {
        success: true,
        source: provider.name,
        data: {
          cnpj: cleanedCNPJ,
          ...parsedData,
        },
        message: `Encontrado via ${provider.name} e salvo na base global`,
      };
    } catch (apiError) {
      // Erro de rede, timeout, etc. Tenta proxima API
      if (apiError.name === "AbortError") {
        logger.warn(
          `${provider.name}: Timeout (10s). Tentando proxima API...`
        );
      } else {
        logger.warn(`${provider.name}: Erro - ${apiError.message}`);
      }
      continue;
    }
  }

  // ============================================
  // PASSO 4: Nenhuma API retornou dados
  // ============================================
  logger.error(
    `CNPJ ${cleanedCNPJ}: Todas as 5 APIs falharam ou nao encontraram.`
  );

  return {
    success: false,
    source: null,
    data: null,
    message:
      "CNPJ nao encontrado em nenhuma fonte. Verifique o numero ou preencha manualmente.",
  };
}

// ============================================
// FUNCAO: Atualizar registro existente na base global
// Usar quando quiser forcar atualizacao dos dados
// ============================================
async function refreshCNPJ(cnpj) {
  const cleanedCNPJ = cleanCNPJ(cnpj);

  // Remover da base global para forcar nova busca via API
  try {
    await prisma.cnpjRegistry.delete({
      where: { cnpj: cleanedCNPJ },
    });
  } catch {
    // Se nao existir, nao tem problema
  }

  // Buscar novamente (vai pegar via API)
  return lookupCNPJ(cleanedCNPJ);
}

// ============================================
// FUNCAO: Estatisticas da base global
// ============================================
async function getCnpjRegistryStats() {
  const total = await prisma.cnpjRegistry.count();
  const topHits = await prisma.cnpjRegistry.findMany({
    orderBy: { hitCount: "desc" },
    take: 10,
    select: {
      cnpj: true,
      legalName: true,
      hitCount: true,
      apiSource: true,
      lastQueriedAt: true,
    },
  });

  const bySource = await prisma.cnpjRegistry.groupBy({
    by: ["apiSource"],
    _count: { id: true },
  });

  return {
    totalRegistros: total,
    topConsultados: topHits,
    porFonte: bySource.map((s) => ({
      fonte: s.apiSource,
      quantidade: s._count.id,
    })),
  };
}

module.exports = {
  lookupCNPJ,
  refreshCNPJ,
  getCnpjRegistryStats,
};