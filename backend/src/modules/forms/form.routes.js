// ============================================
// ROTAS DE FORMULARIOS DINAMICOS
// Arquivo: backend/src/modules/forms/form.routes.js
// Apenas ADMIN pode gerenciar formularios.
// ============================================

const express = require("express");
const router = express.Router();
const formController = require("./form.controller");
const { authenticate, authorize } = require("../../middlewares/auth");

router.use(authenticate);
router.use(authorize("ADMIN"));

// --- FORMULARIOS ---
router.get("/", formController.listForms);
router.get("/:id", formController.getFormById);
router.post("/", formController.createForm);
router.put("/:id", formController.updateForm);
router.delete("/:id", formController.deleteForm);
router.post("/:id/duplicate", formController.duplicateForm);
router.post("/:id/import", formController.importForm); // <--- NOVA ROTA DE IMPORTACAO INTELIGENTE

// --- SECOES ---
router.post("/:formId/sections", formController.createSection);
router.put("/sections/:id", formController.updateSection);
router.delete("/sections/:id", formController.deleteSection);

// --- CAMPOS ---
router.post("/:formId/fields", formController.createField);
router.put("/fields/:id", formController.updateField);
router.delete("/fields/:id", formController.deleteField);
router.put("/:formId/fields/reorder", formController.reorderFields);

// --- TEMPLATES ---
router.get("/templates/list", formController.listTemplates);
router.post("/templates", formController.createTemplate);
router.delete("/templates/:id", formController.deleteTemplate);

module.exports = router;