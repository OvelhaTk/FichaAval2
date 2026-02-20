// ============================================
// SERVICO DE RELATORIOS (PDF + EXCEL)
// Arquivo: backend/src/modules/reports/report.service.js
//
// Conforme Secao 8 da especificacao:
// - Excel com resumo, por fornecedor, por periodo, detalhado
// - PDF institucional com logo, header, footer, QR code
// - Impressao com layout customizavel
// ============================================

const ExcelJS = require("exceljs");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const path = require("path");
const fs = require("fs");
const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const { formatCNPJ, formatDateBR, formatDateTimeBR } = require("../../utils/helpers");

// ============================================
// 1. GERAR RELATORIO EXCEL COMPLETO
// ============================================

async function generateExcelReport(tenantId, query) {
  try {
    const { dateFrom, dateTo, supplierId, status } = query;

    // Montar filtros
    const where = { tenantId, deletedAt: null };
    if (status) where.status = status;
    if (supplierId) where.supplierId = supplierId;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    // Buscar dados
    const records = await prisma.evaluationRecord.findMany({
      where,
      include: {
        supplier: true,
        createdBy: { select: { fullName: true, role: true } },
        stageEvaluations: {
          where: { deletedAt: null },
          include: {
            suppliesUser: { select: { fullName: true, role: true } },
          },
        },
        incidents: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // Buscar tenant
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    // Criar workbook Excel
    const workbook = new ExcelJS.Workbook();
    workbook.creator = tenant ? tenant.name : "Sistema";
    workbook.created = new Date();

    // --- ABA 1: RESUMO ---
    const summarySheet = workbook.addWorksheet("Resumo");

    // Header
    summarySheet.mergeCells("A1:H1");
    summarySheet.getCell("A1").value = "RELATORIO DE AVALIACOES DE FORNECEDORES";
    summarySheet.getCell("A1").font = { size: 16, bold: true };
    summarySheet.getCell("A1").alignment = { horizontal: "center" };

    summarySheet.mergeCells("A2:H2");
    summarySheet.getCell("A2").value = tenant ? tenant.name : "Empresa";
    summarySheet.getCell("A2").font = { size: 12 };
    summarySheet.getCell("A2").alignment = { horizontal: "center" };

    summarySheet.mergeCells("A3:H3");
    summarySheet.getCell("A3").value = "Gerado em: " + formatDateTimeBR(new Date());
    summarySheet.getCell("A3").alignment = { horizontal: "center" };

    // Estatisticas
    const totalRecords = records.length;
    const completed = records.filter((r) => r.status === "COMPLETED").length;
    const pending = records.filter((r) => ["NEW", "EVALUATED_SUPPLIES", "EVALUATED_PURCHASING"].includes(r.status)).length;

    summarySheet.getCell("A5").value = "Total de Registros:";
    summarySheet.getCell("B5").value = totalRecords;
    summarySheet.getCell("A6").value = "Concluidos:";
    summarySheet.getCell("B6").value = completed;
    summarySheet.getCell("A7").value = "Pendentes:";
    summarySheet.getCell("B7").value = pending;
    summarySheet.getCell("A5").font = { bold: true };
    summarySheet.getCell("A6").font = { bold: true };
    summarySheet.getCell("A7").font = { bold: true };

    // --- ABA 2: REGISTROS DETALHADOS ---
    const detailSheet = workbook.addWorksheet("Detalhado");

    // Cabecalho
    const headers = [
      "ID", "Data Criacao", "Fornecedor", "CNPJ", "Nota Fiscal",
      "Status", "Classificacao", "Nota Supplies", "Nota Purchasing",
      "Nota Finance", "Criado Por", "Incidentes",
    ];

    const headerRow = detailSheet.addRow(headers);
    headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
    headerRow.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E40AF" },
    };

    // Dados
    records.forEach((record) => {
      const suppliesEval = record.stageEvaluations.find((s) => s.stage === "SUPPLIES");
      const purchasingEval = record.stageEvaluations.find((s) => s.stage === "PURCHASING");
      const financeEval = record.stageEvaluations.find((s) => s.stage === "FINANCE");

      detailSheet.addRow([
        record.id.substring(0, 8),
        formatDateBR(record.createdAt),
        record.supplier.legalName,
        formatCNPJ(record.supplier.cnpj),
        record.invoiceNumber,
        record.status,
        record.finalClassification || "-",
        suppliesEval ? suppliesEval.averageScore : "-",
        purchasingEval ? purchasingEval.averageScore : "-",
        financeEval ? financeEval.averageScore : "-",
        record.createdBy.fullName,
        record.incidents.length,
      ]);
    });

    // Ajustar largura das colunas
    detailSheet.columns.forEach((column) => {
      column.width = 18;
    });

    // --- ABA 3: POR FORNECEDOR ---
    const supplierSheet = workbook.addWorksheet("Por Fornecedor");

    const supplierHeader = supplierSheet.addRow([
      "Fornecedor", "CNPJ", "Cidade", "UF",
      "Total Avaliacoes", "Media Geral", "Conformes", "Nao Conformes",
    ]);
    supplierHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
    supplierHeader.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E40AF" },
    };

    // Agrupar por fornecedor
    const supplierGroups = {};
    records.forEach((r) => {
      if (!supplierGroups[r.supplierId]) {
        supplierGroups[r.supplierId] = {
          supplier: r.supplier,
          records: [],
          scores: [],
          conforming: 0,
          nonConforming: 0,
        };
      }
      supplierGroups[r.supplierId].records.push(r);
      r.stageEvaluations.forEach((s) => {
        if (s.averageScore) supplierGroups[r.supplierId].scores.push(s.averageScore);
      });
      if (r.finalClassification === "CONFORMING") supplierGroups[r.supplierId].conforming++;
      if (r.finalClassification === "NON_CONFORMING") supplierGroups[r.supplierId].nonConforming++;
    });

    Object.values(supplierGroups).forEach((group) => {
      const avgScore = group.scores.length > 0
        ? (group.scores.reduce((a, b) => a + b, 0) / group.scores.length).toFixed(2)
        : "-";
      supplierSheet.addRow([
        group.supplier.legalName,
        formatCNPJ(group.supplier.cnpj),
        group.supplier.city || "-",
        group.supplier.state || "-",
        group.records.length,
        avgScore,
        group.conforming,
        group.nonConforming,
      ]);
    });

    supplierSheet.columns.forEach((column) => {
      column.width = 20;
    });

    // Gerar buffer
    const buffer = await workbook.xlsx.writeBuffer();

    return {
      success: true,
      data: buffer,
      filename: `relatorio_avaliacoes_${new Date().toISOString().slice(0, 10)}.xlsx`,
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
  } catch (error) {
    logger.error("Erro ao gerar Excel", { error: error.message });
    throw error;
  }
}

// ============================================
// 2. GERAR PDF DE UM REGISTRO ESPECIFICO
// ============================================

async function generateRecordPDF(tenantId, recordId) {
  try {
    // Buscar registro completo
    const record = await prisma.evaluationRecord.findFirst({
      where: { id: recordId, tenantId, deletedAt: null },
      include: {
        supplier: true,
        createdBy: { select: { fullName: true, role: true } },
        stageEvaluations: {
          where: { deletedAt: null },
          orderBy: { createdAt: "asc" },
          include: {
            suppliesUser: { select: { fullName: true, role: true } },
          },
        },
        comments: {
          include: { user: { select: { fullName: true } } },
        },
        incidents: true,
      },
    });

    if (!record) {
      return { success: false, message: "Registro nao encontrado." };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    // Criar PDF
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 60, bottom: 60, left: 50, right: 50 },
      info: {
        Title: "Avaliacao de Fornecedor - " + record.supplier.legalName,
        Author: tenant ? tenant.name : "Sistema",
        Subject: "Registro de Avaliacao",
      },
    });

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));

    // --- HEADER ---
    doc.fontSize(18).font("Helvetica-Bold")
      .text(tenant ? tenant.name : "Empresa", { align: "center" });
    doc.fontSize(10).font("Helvetica")
      .text("Sistema de Avaliacao de Fornecedores", { align: "center" });
    doc.moveDown(0.5);

    // Linha separadora
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#1E40AF");
    doc.moveDown(0.5);

    // --- DADOS DO REGISTRO ---
    doc.fontSize(14).font("Helvetica-Bold")
      .text("DADOS DO REGISTRO", { underline: true });
    doc.moveDown(0.3);

    doc.fontSize(10).font("Helvetica");
    doc.text("ID: " + record.id.substring(0, 8));
    doc.text("Status: " + record.status);
    doc.text("Nota Fiscal: " + record.invoiceNumber);
    doc.text("Data de Entrega: " + formatDateBR(record.deliveryDate));
    if (record.purchaseOrder) doc.text("Pedido de Compra: " + record.purchaseOrder);
    doc.text("Criado em: " + formatDateTimeBR(record.createdAt));
    doc.text("Criado por: " + record.createdBy.fullName);
    doc.moveDown(0.5);

    // --- DADOS DO FORNECEDOR ---
    doc.fontSize(14).font("Helvetica-Bold")
      .text("DADOS DO FORNECEDOR", { underline: true });
    doc.moveDown(0.3);

    doc.fontSize(10).font("Helvetica");
    doc.text("Razao Social: " + record.supplier.legalName);
    if (record.supplier.tradeName) doc.text("Nome Fantasia: " + record.supplier.tradeName);
    doc.text("CNPJ: " + formatCNPJ(record.supplier.cnpj));
    if (record.supplier.city) doc.text("Cidade/UF: " + record.supplier.city + " / " + (record.supplier.state || ""));
    if (record.supplier.phone) doc.text("Telefone: " + record.supplier.phone);
    if (record.supplier.email) doc.text("Email: " + record.supplier.email);
    doc.moveDown(0.5);

    // --- AVALIACOES POR ESTAGIO ---
    const stageNames = { SUPPLIES: "SUPRIMENTOS", PURCHASING: "COMPRAS", FINANCE: "FINANCEIRO" };

    for (const stageEval of record.stageEvaluations) {
      doc.fontSize(14).font("Helvetica-Bold")
        .text("AVALIACAO - " + (stageNames[stageEval.stage] || stageEval.stage), { underline: true });
      doc.moveDown(0.3);

      doc.fontSize(10).font("Helvetica");
      doc.text("Avaliador: " + (stageEval.suppliesUser ? stageEval.suppliesUser.fullName : "N/A"));
      doc.text("Data: " + formatDateTimeBR(stageEval.completedAt || stageEval.createdAt));

      if (stageEval.averageScore !== null) {
        doc.text("Nota Media: " + stageEval.averageScore.toFixed(2));
      }

      if (stageEval.observations) {
        doc.text("Observacoes: " + stageEval.observations);
      }

      doc.moveDown(0.5);
    }

    // --- CLASSIFICACAO FINAL ---
    if (record.finalClassification) {
      doc.fontSize(14).font("Helvetica-Bold")
        .text("CLASSIFICACAO FINAL", { underline: true });
      doc.moveDown(0.3);

      const classLabels = {
        CONFORMING: "CONFORME",
        CONFORMING_WITH_RESERVATIONS: "CONFORME COM RESSALVAS",
        NON_CONFORMING: "NAO CONFORME",
      };
      doc.fontSize(12).font("Helvetica-Bold")
        .text(classLabels[record.finalClassification] || record.finalClassification);
      doc.moveDown(0.5);
    }

    // --- INCIDENTES ---
    if (record.incidents.length > 0) {
      doc.fontSize(14).font("Helvetica-Bold")
        .text("INCIDENTES REGISTRADOS", { underline: true });
      doc.moveDown(0.3);

      doc.fontSize(10).font("Helvetica");
      record.incidents.forEach((inc, idx) => {
        doc.text((idx + 1) + ". [" + inc.severity + "] " + inc.type + ": " + inc.description);
      });
      doc.moveDown(0.5);
    }

    // --- COMENTARIOS ---
    if (record.comments.length > 0) {
      doc.fontSize(14).font("Helvetica-Bold")
        .text("COMENTARIOS", { underline: true });
      doc.moveDown(0.3);

      doc.fontSize(10).font("Helvetica");
      record.comments.forEach((c) => {
        doc.text("[" + c.stage + "] " + c.user.fullName + ": " + c.content);
      });
      doc.moveDown(0.5);
    }

    // --- FOOTER ---
    doc.moveDown(1);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#1E40AF");
    doc.moveDown(0.3);
    doc.fontSize(8).font("Helvetica")
      .text("Registro ID: " + record.id, { align: "left" });
    doc.text("Gerado em: " + formatDateTimeBR(new Date()), { align: "left" });
    doc.text("Formulario v" + (record.frozenFormSchema ? record.frozenFormSchema.version || 1 : 1), { align: "left" });

    // Gerar QR Code
    try {
      const qrUrl = (process.env.API_URL || "http://localhost:3001") + "/api/evaluations/" + record.id;
      const qrDataUrl = await QRCode.toDataURL(qrUrl, { width: 80 });
      const qrBuffer = Buffer.from(qrDataUrl.split(",")[1], "base64");
      doc.image(qrBuffer, 470, doc.y - 50, { width: 60 });
    } catch (qrError) {
      // QR code e opcional, nao bloqueia o PDF
    }

    doc.end();

    return new Promise((resolve) => {
      doc.on("end", () => {
        const pdfBuffer = Buffer.concat(chunks);
        resolve({
          success: true,
          data: pdfBuffer,
          filename: `avaliacao_${record.invoiceNumber}_${record.id.substring(0, 8)}.pdf`,
          contentType: "application/pdf",
        });
      });
    });
  } catch (error) {
    logger.error("Erro ao gerar PDF", { error: error.message });
    throw error;
  }
}

// ============================================
// 3. GERAR PDF RESUMO DE FORNECEDOR
// ============================================

async function generateSupplierSummaryPDF(tenantId, supplierId) {
  try {
    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, tenantId, deletedAt: null },
      include: {
        evaluationRecords: {
          where: { deletedAt: null, status: "COMPLETED" },
          include: {
            stageEvaluations: {
              where: { deletedAt: null },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        },
      },
    });

    if (!supplier) {
      return { success: false, message: "Fornecedor nao encontrado." };
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
    });

    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 60, bottom: 60, left: 50, right: 50 },
    });

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));

    // Header
    doc.fontSize(18).font("Helvetica-Bold")
      .text(tenant ? tenant.name : "Empresa", { align: "center" });
    doc.fontSize(12).font("Helvetica")
      .text("Resumo de Fornecedor", { align: "center" });
    doc.moveDown(0.5);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#1E40AF");
    doc.moveDown(0.5);

    // Dados do fornecedor
    doc.fontSize(14).font("Helvetica-Bold")
      .text(supplier.legalName);
    doc.fontSize(10).font("Helvetica");
    doc.text("CNPJ: " + formatCNPJ(supplier.cnpj));
    if (supplier.city) doc.text("Cidade/UF: " + supplier.city + " / " + (supplier.state || ""));
    doc.text("Total de avaliacoes: " + supplier.evaluationRecords.length);
    doc.moveDown(0.5);

    // Calcular medias
    let totalScore = 0;
    let scoreCount = 0;
    let conforming = 0;
    let nonConforming = 0;

    supplier.evaluationRecords.forEach((r) => {
      r.stageEvaluations.forEach((s) => {
        if (s.averageScore) {
          totalScore += s.averageScore;
          scoreCount++;
        }
      });
      if (r.finalClassification === "CONFORMING") conforming++;
      if (r.finalClassification === "NON_CONFORMING") nonConforming++;
    });

    doc.fontSize(12).font("Helvetica-Bold").text("ESTATISTICAS");
    doc.fontSize(10).font("Helvetica");
    doc.text("Media geral: " + (scoreCount > 0 ? (totalScore / scoreCount).toFixed(2) : "N/A"));
    doc.text("Conformes: " + conforming);
    doc.text("Nao conformes: " + nonConforming);
    doc.moveDown(0.5);

    // Lista de avaliacoes
    doc.fontSize(12).font("Helvetica-Bold").text("HISTORICO DE AVALIACOES");
    doc.moveDown(0.3);

    supplier.evaluationRecords.forEach((r, idx) => {
      doc.fontSize(9).font("Helvetica");
      const scores = r.stageEvaluations.map((s) =>
        s.stage.substring(0, 3) + ": " + (s.averageScore || "-")
      ).join(" | ");
      doc.text(
        (idx + 1) + ". NF " + r.invoiceNumber +
        " - " + formatDateBR(r.createdAt) +
        " - " + (r.finalClassification || r.status) +
        " [" + scores + "]"
      );
    });

    // Footer
    doc.moveDown(1);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke("#1E40AF");
    doc.fontSize(8).text("Gerado em: " + formatDateTimeBR(new Date()));

    doc.end();

    return new Promise((resolve) => {
      doc.on("end", () => {
        resolve({
          success: true,
          data: Buffer.concat(chunks),
          filename: `fornecedor_${formatCNPJ(supplier.cnpj)}_resumo.pdf`,
          contentType: "application/pdf",
        });
      });
    });
  } catch (error) {
    logger.error("Erro ao gerar PDF do fornecedor", { error: error.message });
    throw error;
  }
}

module.exports = {
  generateExcelReport,
  generateRecordPDF,
  generateSupplierSummaryPDF,
};