// ============================================
// SEED: DADOS INICIAIS DO SISTEMA
// Arquivo: backend/prisma/seed.js
//
// Cria o primeiro usuario ADMIN e o tenant padrao.
// Rodar: node prisma/seed.js
// ============================================

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  console.log("");
  console.log("==========================================");
  console.log("  CRIANDO DADOS INICIAIS DO SISTEMA");
  console.log("==========================================");
  console.log("");

  // --- 1. Criar Tenant (Empresa) padrao ---
  const tenant = await prisma.tenant.upsert({
    where: { id: "550e8400-e29b-41d4-a716-446655440000" },
    update: {},
    create: {
      id: "550e8400-e29b-41d4-a716-446655440000",
      name: "Empresa Principal",
      tradeName: "Empresa Principal LTDA",
      cnpj: "00000000000000",
      primaryColor: "#1E40AF",
      secondaryColor: "#1E3A5F",
      email: "admin@empresa.local",
      isActive: true,
    },
  });
  console.log("  [OK] Tenant criado: " + tenant.name);

  // --- 2. Criar usuario ADMIN ---
  const adminPassword = await bcrypt.hash("admin123", 12);
  const admin = await prisma.user.upsert({
    where: {
      tenantId_username: {
        tenantId: tenant.id,
        username: "admin",
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      username: "admin",
      passwordHash: adminPassword,
      fullName: "Administrador do Sistema",
      email: "admin@empresa.local",
      role: "ADMIN",
      isActive: true,
    },
  });
  console.log("  [OK] Admin criado: " + admin.username + " (senha: admin123)");

  // --- 3. Criar usuario SUPPLIES ---
  const suppliesPassword = await bcrypt.hash("supplies123", 12);
  const supplies = await prisma.user.upsert({
    where: {
      tenantId_username: {
        tenantId: tenant.id,
        username: "suprimentos",
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      username: "suprimentos",
      passwordHash: suppliesPassword,
      fullName: "Usuario Suprimentos",
      email: "suprimentos@empresa.local",
      role: "SUPPLIES",
      isActive: true,
    },
  });
  console.log("  [OK] Supplies criado: " + supplies.username + " (senha: supplies123)");

  // --- 4. Criar usuario PURCHASING ---
  const purchasingPassword = await bcrypt.hash("purchasing123", 12);
  const purchasing = await prisma.user.upsert({
    where: {
      tenantId_username: {
        tenantId: tenant.id,
        username: "compras",
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      username: "compras",
      passwordHash: purchasingPassword,
      fullName: "Usuario Compras",
      email: "compras@empresa.local",
      role: "PURCHASING",
      isActive: true,
    },
  });
  console.log("  [OK] Purchasing criado: " + purchasing.username + " (senha: purchasing123)");

  // --- 5. Criar usuario FINANCE ---
  const financePassword = await bcrypt.hash("finance123", 12);
  const finance = await prisma.user.upsert({
    where: {
      tenantId_username: {
        tenantId: tenant.id,
        username: "financeiro",
      },
    },
    update: {},
    create: {
      tenantId: tenant.id,
      username: "financeiro",
      passwordHash: financePassword,
      fullName: "Usuario Financeiro",
      email: "financeiro@empresa.local",
      role: "FINANCE",
      isActive: true,
    },
  });
  console.log("  [OK] Finance criado: " + finance.username + " (senha: finance123)");

  // --- 6. Criar configuracoes padrao ---
  const defaultSettings = [
    { key: "low_score_threshold", value: 3, group: "evaluation" },
    { key: "require_justification_below", value: 3, group: "evaluation" },
    { key: "finance_delete_hours", value: 24, group: "workflow" },
    { key: "alert_score_threshold", value: 2.5, group: "alerts" },
    { key: "trend_degradation_percent", value: 20, group: "alerts" },
  ];

  for (const setting of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: {
        tenantId_key: {
          tenantId: tenant.id,
          key: setting.key,
        },
      },
      update: {},
      create: {
        tenantId: tenant.id,
        key: setting.key,
        value: setting.value,
        group: setting.group,
      },
    });
  }
  console.log("  [OK] Configuracoes padrao criadas");

  console.log("");
  console.log("==========================================");
  console.log("  DADOS INICIAIS CRIADOS COM SUCESSO!");
  console.log("==========================================");
  console.log("");
  console.log("  USUARIOS DISPONIVEIS:");
  console.log("  ┌────────────────┬──────────────┬──────────────┐");
  console.log("  │ Usuario        │ Senha        │ Papel        │");
  console.log("  ├────────────────┼──────────────┼──────────────┤");
  console.log("  │ admin          │ admin123     │ ADMIN        │");
  console.log("  │ suprimentos    │ supplies123  │ SUPPLIES     │");
  console.log("  │ compras        │ purchasing123│ PURCHASING   │");
  console.log("  │ financeiro     │ finance123   │ FINANCE      │");
  console.log("  └────────────────┴──────────────┴──────────────┘");
  console.log("");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("ERRO:", e);
    await prisma.$disconnect();
    process.exit(1);
  });