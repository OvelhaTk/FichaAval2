// ============================================
// ROTAS DE FORNECEDORES
// Arquivo: backend/src/modules/suppliers/supplier.routes.js
//
// Todas as rotas exigem autenticacao.
// Criar/editar/deletar: ADMIN e SUPPLIES
// Listar/buscar: todos os logados
//
//   GET    /api/suppliers              -> Listar
//   GET    /api/suppliers/:id          -> Buscar por ID
//   POST   /api/suppliers              -> Criar
//   PUT    /api/suppliers/:id          -> Editar
//   DELETE /api/suppliers/:id          -> Desativar
//   GET    /api/suppliers/cnpj/:cnpj   -> Buscar CNPJ
//   POST   /api/suppliers/cnpj/refresh -> Forcar refresh CNPJ
//   POST   /api/suppliers/check-duplicate -> Verificar duplicidade
// ============================================

const express = require("express");
const router = express.Router();
const supplierController = require("./supplier.controller");
const { authenticate, authorize } = require("../../middlewares/auth");

// Todas as rotas exigem autenticacao
router.use(authenticate);

// --- ROTAS DE BUSCA DE CNPJ (antes das rotas com :id) ---
// Importante: estas rotas DEVEM vir antes da rota /:id
// senao o Express interpreta "cnpj" como um :id

// Buscar CNPJ na base global + APIs
// GET /api/suppliers/cnpj/12345678000190
router.get("/cnpj/:cnpj", supplierController.searchCNPJ);

// Forcar refresh do CNPJ (busca nova nas APIs)
// POST /api/suppliers/cnpj/refresh
router.post(
  "/cnpj/refresh",
  authorize("ADMIN", "SUPPLIES"),
  supplierController.refreshCNPJ
);

// Verificar duplicidade (CNPJ + NF)
// POST /api/suppliers/check-duplicate
router.post("/check-duplicate", supplierController.checkDuplicate);

// --- ROTAS CRUD ---

// Listar fornecedores (todos os logados podem ver)
// GET /api/suppliers?page=1&limit=20&search=tech
router.get("/", supplierController.listSuppliers);

// Buscar por ID (todos os logados podem ver)
// GET /api/suppliers/uuid-aqui
router.get("/:id", supplierController.getSupplierById);

// Criar fornecedor (ADMIN e SUPPLIES)
// POST /api/suppliers
router.post(
  "/",
  authorize("ADMIN", "SUPPLIES"),
  supplierController.createSupplier
);

// Editar fornecedor (ADMIN e SUPPLIES)
// PUT /api/suppliers/uuid-aqui
router.put(
  "/:id",
  authorize("ADMIN", "SUPPLIES"),
  supplierController.updateSupplier
);

// Desativar fornecedor (apenas ADMIN)
// DELETE /api/suppliers/uuid-aqui
router.delete(
  "/:id",
  authorize("ADMIN"),
  supplierController.deleteSupplier
);

module.exports = router;