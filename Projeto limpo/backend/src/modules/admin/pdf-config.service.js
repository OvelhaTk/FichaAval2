// ============================================
// SERVICO DE CONFIGURACAO DE LAYOUT PDF
// Arquivo: backend/src/modules/admin/pdf-config.service.js
//
// Permite ao Admin personalizar o layout do PDF:
// - Cores de secao (header de cada bloco)
// - Tamanho de fonte
// - Exibir/ocultar campos no PDF
// - Layout do header (posicao da logo, tamanhos)
// - Layout do footer
// - Margens
// - Mostrar/ocultar QR Code
// - Mostrar/ocultar incidentes
// - Mostrar/ocultar comentarios
// - Mostrar/ocultar estrelas nas notas
// - Formato de data
//
// Tudo armazenado na tabela system_settings
// Chaves com prefixo "pdf_"
// ============================================

const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");

// ============================================
// CONFIGURACOES PADRAO DO PDF
// ============================================

const DEFAULT_PDF_CONFIG = {
  // HEADER
  pdf_header_show_logo: true,
  pdf_header_logo_width: 60,
  pdf_header_logo_height: 60,
  pdf_header_show_company_name: true,
  pdf_header_show_trade_name: true,
  pdf_header_title: "FICHA DE AVALIACAO DE FORNECEDOR",
  pdf_header_subtitle: "",

  // CORES
  pdf_section_header_color: "FROM_TENANT",
  pdf_section_header_text_color: "#FFFFFF",
  pdf_classification_conforming_color: "#16A34A",
  pdf_classification_reservations_color: "#CA8A04",
  pdf_classification_non_conforming_color: "#DC2626",
  pdf_top_bar_height: 6,
  pdf_bottom_bar_height: 6,

  // FONTES
  pdf_font_title_size: 16,
  pdf_font_section_size: 11,
  pdf_font_body_size: 10,
  pdf_font_small_size: 8,
  pdf_font_footer_size: 7,

  // LAYOUT
  pdf_page_size: "A4",
  pdf_margin_top: 50,
  pdf_margin_bottom: 60,
  pdf_margin_left: 45,
  pdf_margin_right: 45,

  // SECOES VISIVEIS
  pdf_show_supplier_data: true,
  pdf_show_record_data: true,
  pdf_show_stage_supplies: true,
  pdf_show_stage_purchasing: true,
  pdf_show_stage_finance: true,
  pdf_show_detailed_responses: true,
  pdf_show_observations: true,
  pdf_show_classification: true,
  pdf_show_incidents: true,
  pdf_show_comments: true,
  pdf_show_rating_stars: true,

  // FOOTER
  pdf_show_footer: true,
  pdf_show_record_id: true,
  pdf_show_generation_date: true,
  pdf_show_form_version: true,
  pdf_show_page_number: true,
  pdf_show_qr_code: true,
  pdf_qr_code_size: 55,

  // CAMPOS DO FORNECEDOR NO PDF
  pdf_supplier_show_cnpj: true,
  pdf_supplier_show_trade_name: true,
  pdf_supplier_show_address: true,
  pdf_supplier_show_phone: true,
  pdf_supplier_show_email: true,
  pdf_supplier_show_contact: true,

  // IMPRESSAO
  pdf_print_orientation: "portrait",
  pdf_print_show_background_colors: true,
};

// ============================================
// OBTER CONFIGURACAO COMPLETA DO PDF
// ============================================

/**
 * Retorna todas as configuracoes do PDF para o tenant
 * Mescla com os valores padrao (se o tenant nao configurou, usa o padrao)
 */
async function getPdfConfig(tenantId) {
  try {
    // Buscar configuracoes salvas no banco
    const settings = await prisma.systemSetting.findMany({
      where: {
        tenantId,
        key: { startsWith: "pdf_" },
      },
    });

    // Criar mapa das configuracoes salvas
    const savedConfig = {};
    settings.forEach((s) => {
      savedConfig[s.key] = s.value;
    });

    // Mesclar com padrao (padrao + salvo = final)
    const finalConfig = { ...DEFAULT_PDF_CONFIG };
    for (const [key, value] of Object.entries(savedConfig)) {
      finalConfig[key] = value;
    }

    return {
      success: true,
      data: finalConfig,
      message: "Configuracao do PDF carregada.",
    };
  } catch (error) {
    logger.error("Erro ao carregar config PDF", { error: error.message });
    throw error;
  }
}

// ============================================
// ATUALIZAR CONFIGURACOES DO PDF
// ============================================

/**
 * Atualiza uma ou mais configuracoes do PDF
 * @param {string} tenantId
 * @param {object} configs - { pdf_show_logo: false, pdf_font_size: 12, ... }
 * @param {string} userId
 */
async function updatePdfConfig(tenantId, configs, userId) {
  try {
    const validKeys = Object.keys(DEFAULT_PDF_CONFIG);
    const updated = [];

    for (const [key, value] of Object.entries(configs)) {
      // Validar que a chave e valida
      if (!validKeys.includes(key)) {
        continue; // Ignorar chaves invalidas
      }

      await prisma.systemSetting.upsert({
        where: { tenantId_key: { tenantId, key } },
        update: { value },
        create: { tenantId, key, value, group: "pdf_layout" },
      });

      updated.push(key);
    }

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: "PDF_CONFIG_UPDATED",
        entity: "SystemSetting",
        newData: configs,
      },
    });

    logger.audit(userId, "PDF_CONFIG_UPDATED", "SystemSetting", null, {
      updatedKeys: updated,
    });

    return {
      success: true,
      message: updated.length + " configuracao(oes) do PDF atualizada(s).",
      data: { updatedKeys: updated },
    };
  } catch (error) {
    logger.error("Erro ao atualizar config PDF", { error: error.message });
    throw error;
  }
}

// ============================================
// RESETAR CONFIGURACOES PARA PADRAO
// ============================================

async function resetPdfConfig(tenantId, userId) {
  try {
    await prisma.systemSetting.deleteMany({
      where: {
        tenantId,
        key: { startsWith: "pdf_" },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId,
        action: "PDF_CONFIG_RESET",
        entity: "SystemSetting",
        newData: { reset: true },
      },
    });

    return {
      success: true,
      message: "Configuracoes do PDF resetadas para o padrao.",
      data: DEFAULT_PDF_CONFIG,
    };
  } catch (error) {
    logger.error("Erro ao resetar config PDF", { error: error.message });
    throw error;
  }
}

// ============================================
// PREVIEW DO PDF (retorna config para o frontend montar preview)
// ============================================

async function getPdfPreviewConfig(tenantId) {
  try {
    const configResult = await getPdfConfig(tenantId);
    const branding = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        name: true,
        tradeName: true,
        logo: true,
        primaryColor: true,
        secondaryColor: true,
      },
    });

    return {
      success: true,
      data: {
        pdfConfig: configResult.data,
        branding: branding,
      },
      message: "Dados para preview do PDF.",
    };
  } catch (error) {
    logger.error("Erro no preview config", { error: error.message });
    throw error;
  }
}

module.exports = {
  DEFAULT_PDF_CONFIG,
  getPdfConfig,
  updatePdfConfig,
  resetPdfConfig,
  getPdfPreviewConfig,
};