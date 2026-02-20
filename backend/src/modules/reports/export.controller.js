const ExcelJS = require('exceljs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const ExportController = {
  /**
   * Exporta a base de fornecedores e o volume de problemas para Excel
   */
  async exportSuppliers(req, res) {
    const { tenantId } = req.user;

    try {
      const suppliers = await prisma.supplier.findMany({
        where: { tenantId, deletedAt: null },
        include: { _count: { select: { records: true, incidents: true } } }
      });

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Fornecedores');

      // Configuração das Colunas e Larguras
      worksheet.columns = [
        { header: 'Razão Social', key: 'legalName', width: 30 },
        { header: 'CNPJ', key: 'cnpj', width: 20 },
        { header: 'E-mail', key: 'email', width: 25 },
        { header: 'Total de Processos', key: 'recordsCount', width: 20 },
        { header: 'Incidentes Registrados', key: 'incidentsCount', width: 22 },
        { header: 'Status no Sistema', key: 'status', width: 18 },
      ];

      // Estilização do Cabeçalho para ficar com cara de sistema "Premium"
      worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '2563EB' } // Azul corporativo
      };

      // Inserção dos Dados
      suppliers.forEach(s => {
        worksheet.addRow({
          legalName: s.legalName,
          cnpj: s.cnpj,
          email: s.email,
          recordsCount: s._count.records,
          incidentsCount: s._count.incidents,
          status: s.isActive ? 'Ativo' : 'Inativo'
        });
      });

      // Configuração para forçar o download no navegador do cliente
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=Relatorio_Gestao_Fornecedores.xlsx');

      await workbook.xlsx.write(res);
      res.end();
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao gerar planilha Excel.' });
    }
  }
};

module.exports = ExportController;