// ============================================
// CONTROLLER DE FORMULARIOS DINAMICOS
// Arquivo: backend/src/modules/forms/form.controller.js
// ============================================

const formService = require("./form.service");
const { successResponse, errorResponse } = require("../../utils/helpers");
const logger = require("../../utils/logger");

// --- FORMULARIOS ---

async function listForms(req, res) {
  try {
    const result = await formService.listForms(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Lista de formularios.", result));
  } catch (error) {
    logger.error("Erro ao listar formularios", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function getFormById(req, res) {
  try {
    const result = await formService.getFormById(req.user.tenantId, req.params.id);
    if (!result.success) return res.status(404).json(errorResponse(result.message));
    return res.status(200).json(successResponse("Formulario encontrado.", result.data));
  } catch (error) {
    logger.error("Erro ao buscar formulario", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function createForm(req, res) {
  try {
    const result = await formService.createForm(req.user.tenantId, req.body, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(201).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro ao criar formulario", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function updateForm(req, res) {
  try {
    const result = await formService.updateForm(req.user.tenantId, req.params.id, req.body, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro ao editar formulario", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function deleteForm(req, res) {
  try {
    const result = await formService.deleteForm(req.user.tenantId, req.params.id, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message));
  } catch (error) {
    logger.error("Erro ao deletar formulario", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function duplicateForm(req, res) {
  try {
    const { newName } = req.body;
    const result = await formService.duplicateForm(req.user.tenantId, req.params.id, newName, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(201).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro ao duplicar formulario", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

// --- SECOES ---

async function createSection(req, res) {
  try {
    const result = await formService.createSection(req.user.tenantId, req.params.formId, req.body, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(201).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro ao criar secao", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function updateSection(req, res) {
  try {
    const result = await formService.updateSection(req.user.tenantId, req.params.id, req.body, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro ao editar secao", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function deleteSection(req, res) {
  try {
    const result = await formService.deleteSection(req.user.tenantId, req.params.id, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message));
  } catch (error) {
    logger.error("Erro ao deletar secao", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

// --- CAMPOS ---

async function createField(req, res) {
  try {
    const result = await formService.createField(req.user.tenantId, req.params.formId, req.body, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(201).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro ao criar campo", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function updateField(req, res) {
  try {
    const result = await formService.updateField(req.user.tenantId, req.params.id, req.body, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro ao editar campo", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function deleteField(req, res) {
  try {
    const result = await formService.deleteField(req.user.tenantId, req.params.id, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message));
  } catch (error) {
    logger.error("Erro ao deletar campo", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function reorderFields(req, res) {
  try {
    const result = await formService.reorderFields(req.user.tenantId, req.params.formId, req.body.fieldOrders, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message));
  } catch (error) {
    logger.error("Erro ao reordenar campos", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

// --- TEMPLATES ---

async function listTemplates(req, res) {
  try {
    const result = await formService.listTemplates(req.user.tenantId, req.query);
    return res.status(200).json(successResponse("Lista de templates.", result));
  } catch (error) {
    logger.error("Erro ao listar templates", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function createTemplate(req, res) {
  try {
    const result = await formService.createTemplate(req.user.tenantId, req.body, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(201).json(successResponse(result.message, result.data));
  } catch (error) {
    logger.error("Erro ao criar template", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

async function deleteTemplate(req, res) {
  try {
    const result = await formService.deleteTemplate(req.user.tenantId, req.params.id, req.user.id);
    if (!result.success) return res.status(400).json(errorResponse(result.message));
    return res.status(200).json(successResponse(result.message));
  } catch (error) {
    logger.error("Erro ao deletar template", { error: error.message });
    return res.status(500).json(errorResponse("Erro interno."));
  }
}

module.exports = {
  listForms, getFormById, createForm, updateForm, deleteForm, duplicateForm,
  createSection, updateSection, deleteSection,
  createField, updateField, deleteField, reorderFields,
  listTemplates, createTemplate, deleteTemplate,
};