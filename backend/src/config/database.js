const { PrismaClient } = require("@prisma/client");

let prisma;

if (!global.__prismaClient) {
  prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL } },
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
  global.__prismaClient = prisma;
} else {
  prisma = global.__prismaClient;
}

async function connectDatabase() {
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    console.log("BANCO DE DADOS CONECTADO COM SUCESSO");
    return true;
  } catch (error) {
    console.error("ERRO AO CONECTAR NO BANCO:", error.message);
    return false;
  }
}

async function disconnect() {
  await prisma.$disconnect();
  console.log("Banco de dados desconectado.");
}

process.on("SIGINT", async () => { await disconnect(); process.exit(0); });
process.on("SIGTERM", async () => { await disconnect(); process.exit(0); });

module.exports = { prisma, connectDatabase, disconnect };