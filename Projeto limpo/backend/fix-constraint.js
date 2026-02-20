require("dotenv").config();
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function removeConstraint() {
  try {
    console.log("Removendo constraint unique de evaluation_records...");

    await prisma.$executeRawUnsafe(
      "ALTER TABLE evaluation_records DROP CONSTRAINT IF EXISTS evaluation_records_tenant_id_supplier_id_invoice_number_key"
    );
    console.log("Constraint 1 removida (ou nao existia).");

    await prisma.$executeRawUnsafe(
      "ALTER TABLE evaluation_records DROP CONSTRAINT IF EXISTS evaluation_records_tenantId_supplierId_invoiceNumber_key"
    );
    console.log("Constraint 2 removida (ou nao existia).");

    // Listar constraints restantes para confirmar
    var result = await prisma.$queryRawUnsafe(
      "SELECT conname FROM pg_constraint WHERE conrelid = 'evaluation_records'::regclass AND contype = 'u'"
    );
    console.log("Constraints UNIQUE restantes:", result);

    console.log("PRONTO! Agora duplicatas sao permitidas.");
  } catch (error) {
    console.error("Erro:", error.message);
  } finally {
    await prisma.$disconnect();
  }
}

removeConstraint();