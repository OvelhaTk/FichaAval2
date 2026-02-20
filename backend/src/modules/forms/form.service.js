// ============================================
// SERVICO DE FORMULARIOS DINAMICOS
// Arquivo: backend/src/modules/forms/form.service.js
//
// Conforme Secao 4 da especificacao:
// - Admin cria formularios visuais com secoes e campos
// - Cada campo tem tipo, validacoes, visibilidade por estagio
// - Formulario e versionado (snapshot congelado na criacao)
// - Suporta: texto, numero, escala, dropdown, checkbox, etc.
// - Campos podem ser visiveis/editaveis por estagio
// - Regras condicionais (obrigatorio se nota < 3, etc.)
// - Templates reutilizaveis
//
// Responsavel por:
// - CRUD de FormSchema (formularios)
// - CRUD de FormSection (secoes)
// - CRUD de FormField (campos)
// - CRUD de FormTemplate (templates)
// - Duplicar formularios
// - Exportar/importar schemas
// ============================================

const { prisma } = require("../../config/database");
const logger = require("../../utils/logger");
const {
  paginate,
  paginatedResponse,
  isValidUUID,
} = require("../../utils/helpers");

// ============================================
// 1. LISTAR FORMULARIOS
// ============================================

async function listForms(tenantId, query) {
  try {
    const { page, limit, skip } = paginate(query);

    const where = {
      tenantId,
      deletedAt: null,
    };

    if (query.isActive !== undefined) {
      where.isActive = query.isActive === "true";
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: "insensitive" } },
        { description: { contains: query.search, mode: "insensitive" } },
      ];
    }

    const [forms, total] = await Promise.all([
      prisma.formSchema.findMany({
        where,
        include: {
          _count: {
            select: {
              formSections: true,
              formFields: true,
              evaluationRecords: true,
            },
          },
        },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
        skip,
        take: limit,
      }),
      prisma.formSchema.count({ where }),
    ]);

    const formatted = forms.map((f) => ({
      id: f.id,
      name: f.name,
      description: f.description,
      version: f.version,
      isActive: f.isActive,
      isDefault: f.isDefault,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
      counts: {
        sections: f._count.formSections,
        fields: f._count.formFields,
        evaluations: f._count.evaluationRecords,
      },
    }));

    return paginatedResponse(formatted, total, page, limit);
  } catch (error) {
    logger.error("Erro ao listar formularios", { error: error.message });
    throw error;
  }
}

// ============================================
// 2. BUSCAR FORMULARIO POR ID (com secoes e campos)
// ============================================

async function getFormById(tenantId, formId) {
  try {
    if (!isValidUUID(formId)) {
      return { success: false, message: "ID de formulario invalido." };
    }

    const form = await prisma.formSchema.findFirst({
      where: {
        id: formId,
        tenantId,
        deletedAt: null,
      },
      include: {
        formSections: {
          orderBy: { sortOrder: "asc" },
          include: {
            fields: {
              orderBy: { sortOrder: "asc" },
            },
          },
        },
        formFields: {
          where: { sectionId: null },
          orderBy: { sortOrder: "asc" },
        },
        _count: {
          select: { evaluationRecords: true },
        },
      },
    });

    if (!form) {
      return { success: false, message: "Formulario nao encontrado." };
    }

    return { success: true, data: form };
  } catch (error) {
    logger.error("Erro ao buscar formulario", { error: error.message });
    throw error;
  }
}

// ============================================
// 3. CRIAR FORMULARIO
// ============================================

async function createForm(tenantId, data, userId) {
  try {
    const { name, description, isDefault } = data;

    if (!name || name.trim() === "") {
      return {
        success: false,
        message: "Nome do formulario e obrigatorio.",
      };
    }

    // Se for padrao, desmarcar outros
    if (isDefault) {
      await prisma.formSchema.updateMany({
        where: { tenantId, isDefault: true },
        data: { isDefault: false },
      });
    }

    const form = await prisma.formSchema.create({
      data: {
        tenantId,
        name: name.trim(),
        description: description ? description.trim() : null,
        version: 1,
        schema: { type: "custom", stages: ["SUPPLIES", "PURCHASING", "FINANCE"] },
        isActive: true,
        isDefault: isDefault || false,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: "FORM_CREATED",
        entity: "FormSchema",
        entityId: form.id,
        newData: { name: form.name },
      },
    });

    logger.audit(userId, "FORM_CREATED", "FormSchema", form.id, {
      name: form.name,
    });

    return {
      success: true,
      data: form,
      message: "Formulario criado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao criar formulario", { error: error.message });
    throw error;
  }
}

// ============================================
// 4. EDITAR FORMULARIO
// ============================================

async function updateForm(tenantId, formId, data, userId) {
  try {
    if (!isValidUUID(formId)) {
      return { success: false, message: "ID de formulario invalido." };
    }

    const current = await prisma.formSchema.findFirst({
      where: { id: formId, tenantId, deletedAt: null },
    });

    if (!current) {
      return { success: false, message: "Formulario nao encontrado." };
    }

    const updateData = {};

    if (data.name) updateData.name = data.name.trim();
    if (data.description !== undefined) updateData.description = data.description;
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);
    if (data.styles) updateData.styles = data.styles;

    if (data.isDefault) {
      await prisma.formSchema.updateMany({
        where: { tenantId, isDefault: true, NOT: { id: formId } },
        data: { isDefault: false },
      });
      updateData.isDefault = true;
    }

    // Incrementar versao
    updateData.version = current.version + 1;

    const updated = await prisma.formSchema.update({
      where: { id: formId },
      data: updateData,
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: "FORM_UPDATED",
        entity: "FormSchema",
        entityId: formId,
        oldData: { name: current.name, version: current.version },
        newData: updateData,
      },
    });

    return {
      success: true,
      data: updated,
      message: "Formulario atualizado. Nova versao: " + updated.version,
    };
  } catch (error) {
    logger.error("Erro ao editar formulario", { error: error.message });
    throw error;
  }
}

// ============================================
// 5. DELETAR FORMULARIO (soft delete)
// ============================================

async function deleteForm(tenantId, formId, userId) {
  try {
    if (!isValidUUID(formId)) {
      return { success: false, message: "ID de formulario invalido." };
    }

    const form = await prisma.formSchema.findFirst({
      where: { id: formId, tenantId, deletedAt: null },
      include: { _count: { select: { evaluationRecords: true } } },
    });

    if (!form) {
      return { success: false, message: "Formulario nao encontrado." };
    }

    if (form._count.evaluationRecords > 0) {
      // Nao deletar, apenas desativar
      await prisma.formSchema.update({
        where: { id: formId },
        data: { isActive: false },
      });

      return {
        success: true,
        message: `Formulario desativado (tem ${form._count.evaluationRecords} avaliacoes vinculadas).`,
      };
    }

    await prisma.formSchema.update({
      where: { id: formId },
      data: { deletedAt: new Date(), isActive: false },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId,
        action: "FORM_DELETED",
        entity: "FormSchema",
        entityId: formId,
        oldData: { name: form.name },
      },
    });

    return {
      success: true,
      message: "Formulario deletado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao deletar formulario", { error: error.message });
    throw error;
  }
}

// ============================================
// 6. CRIAR SECAO NO FORMULARIO
// ============================================

async function createSection(tenantId, formId, data, userId) {
  try {
    if (!isValidUUID(formId)) {
      return { success: false, message: "ID de formulario invalido." };
    }

    const form = await prisma.formSchema.findFirst({
      where: { id: formId, tenantId, deletedAt: null },
    });

    if (!form) {
      return { success: false, message: "Formulario nao encontrado." };
    }

    const { name, description, sortOrder, isCollapsible, styles } = data;

    if (!name || name.trim() === "") {
      return { success: false, message: "Nome da secao e obrigatorio." };
    }

    // Pegar proximo sortOrder se nao informado
    let finalSortOrder = sortOrder;
    if (finalSortOrder === undefined || finalSortOrder === null) {
      const lastSection = await prisma.formSection.findFirst({
        where: { formSchemaId: formId },
        orderBy: { sortOrder: "desc" },
      });
      finalSortOrder = lastSection ? lastSection.sortOrder + 1 : 0;
    }

    const section = await prisma.formSection.create({
      data: {
        formSchemaId: formId,
        name: name.trim(),
        description: description || null,
        sortOrder: finalSortOrder,
        isCollapsible: isCollapsible || false,
        styles: styles || {},
      },
    });

    logger.audit(userId, "SECTION_CREATED", "FormSection", section.id, {
      formId,
      name: section.name,
    });

    return {
      success: true,
      data: section,
      message: "Secao criada com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao criar secao", { error: error.message });
    throw error;
  }
}

// ============================================
// 7. EDITAR SECAO
// ============================================

async function updateSection(tenantId, sectionId, data, userId) {
  try {
    if (!isValidUUID(sectionId)) {
      return { success: false, message: "ID de secao invalido." };
    }

    const section = await prisma.formSection.findFirst({
      where: { id: sectionId },
      include: {
        formSchema: { select: { tenantId: true } },
      },
    });

    if (!section || section.formSchema.tenantId !== tenantId) {
      return { success: false, message: "Secao nao encontrada." };
    }

    const updateData = {};
    if (data.name) updateData.name = data.name.trim();
    if (data.description !== undefined) updateData.description = data.description;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    if (data.isCollapsible !== undefined) updateData.isCollapsible = data.isCollapsible;
    if (data.styles) updateData.styles = data.styles;

    const updated = await prisma.formSection.update({
      where: { id: sectionId },
      data: updateData,
    });

    return {
      success: true,
      data: updated,
      message: "Secao atualizada.",
    };
  } catch (error) {
    logger.error("Erro ao editar secao", { error: error.message });
    throw error;
  }
}

// ============================================
// 8. DELETAR SECAO
// ============================================

async function deleteSection(tenantId, sectionId, userId) {
  try {
    if (!isValidUUID(sectionId)) {
      return { success: false, message: "ID de secao invalido." };
    }

    const section = await prisma.formSection.findFirst({
      where: { id: sectionId },
      include: {
        formSchema: { select: { tenantId: true } },
      },
    });

    if (!section || section.formSchema.tenantId !== tenantId) {
      return { success: false, message: "Secao nao encontrada." };
    }

    // Mover campos orfaos (sem secao)
    await prisma.formField.updateMany({
      where: { sectionId: sectionId },
      data: { sectionId: null },
    });

    await prisma.formSection.delete({
      where: { id: sectionId },
    });

    return {
      success: true,
      message: "Secao deletada. Campos movidos para raiz.",
    };
  } catch (error) {
    logger.error("Erro ao deletar secao", { error: error.message });
    throw error;
  }
}

// ============================================
// 9. CRIAR CAMPO NO FORMULARIO
// ============================================

async function createField(tenantId, formId, data, userId) {
  try {
    if (!isValidUUID(formId)) {
      return { success: false, message: "ID de formulario invalido." };
    }

    const form = await prisma.formSchema.findFirst({
      where: { id: formId, tenantId, deletedAt: null },
    });

    if (!form) {
      return { success: false, message: "Formulario nao encontrado." };
    }

    const {
      sectionId,
      fieldKey,
      label,
      fieldType,
      placeholder,
      helpText,
      defaultValue,
      isRequired,
      sortOrder,
      config,
      visibleSupplies,
      visiblePurchasing,
      visibleFinance,
      editableSupplies,
      editablePurchasing,
      editableFinance,
      conditionalRules,
      styles,
    } = data;

    if (!fieldKey || !label || !fieldType) {
      return {
        success: false,
        message: "Campos obrigatorios: fieldKey, label, fieldType.",
      };
    }

    // Validar fieldType
    const validTypes = [
      "SHORT_TEXT", "LONG_TEXT", "NUMERIC", "RATING_SCALE",
      "DROPDOWN_SINGLE", "DROPDOWN_MULTI", "CHECKBOX", "DATE",
      "FILE_UPLOAD", "CALCULATED", "CONDITIONAL",
    ];

    if (!validTypes.includes(fieldType.toUpperCase())) {
      return {
        success: false,
        message: "Tipo de campo invalido. Tipos validos: " + validTypes.join(", "),
      };
    }

    // Verificar fieldKey unico
    const existingKey = await prisma.formField.findFirst({
      where: { formSchemaId: formId, fieldKey: fieldKey.trim() },
    });

    if (existingKey) {
      return {
        success: false,
        message: "Ja existe um campo com essa chave neste formulario.",
      };
    }

    // Pegar proximo sortOrder se nao informado
    let finalSortOrder = sortOrder;
    if (finalSortOrder === undefined || finalSortOrder === null) {
      const lastField = await prisma.formField.findFirst({
        where: { formSchemaId: formId },
        orderBy: { sortOrder: "desc" },
      });
      finalSortOrder = lastField ? lastField.sortOrder + 1 : 0;
    }

    const field = await prisma.formField.create({
      data: {
        formSchemaId: formId,
        sectionId: sectionId || null,
        fieldKey: fieldKey.trim(),
        label: label.trim(),
        fieldType: fieldType.toUpperCase(),
        placeholder: placeholder || null,
        helpText: helpText || null,
        defaultValue: defaultValue || null,
        isRequired: isRequired || false,
        sortOrder: finalSortOrder,
        config: config || {},
        visibleSupplies: visibleSupplies !== undefined ? visibleSupplies : true,
        visiblePurchasing: visiblePurchasing !== undefined ? visiblePurchasing : true,
        visibleFinance: visibleFinance !== undefined ? visibleFinance : true,
        editableSupplies: editableSupplies !== undefined ? editableSupplies : false,
        editablePurchasing: editablePurchasing !== undefined ? editablePurchasing : false,
        editableFinance: editableFinance !== undefined ? editableFinance : false,
        conditionalRules: conditionalRules || [],
        styles: styles || {},
      },
    });

    logger.audit(userId, "FIELD_CREATED", "FormField", field.id, {
      formId,
      fieldKey: field.fieldKey,
      fieldType: field.fieldType,
    });

    return {
      success: true,
      data: field,
      message: "Campo criado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao criar campo", { error: error.message });
    throw error;
  }
}

// ============================================
// 10. EDITAR CAMPO
// ============================================

async function updateField(tenantId, fieldId, data, userId) {
  try {
    if (!isValidUUID(fieldId)) {
      return { success: false, message: "ID de campo invalido." };
    }

    const field = await prisma.formField.findFirst({
      where: { id: fieldId },
      include: {
        formSchema: { select: { tenantId: true } },
      },
    });

    if (!field || field.formSchema.tenantId !== tenantId) {
      return { success: false, message: "Campo nao encontrado." };
    }

    const updateData = {};

    if (data.label) updateData.label = data.label.trim();
    if (data.placeholder !== undefined) updateData.placeholder = data.placeholder;
    if (data.helpText !== undefined) updateData.helpText = data.helpText;
    if (data.defaultValue !== undefined) updateData.defaultValue = data.defaultValue;
    if (data.isRequired !== undefined) updateData.isRequired = data.isRequired;
    if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
    if (data.sectionId !== undefined) updateData.sectionId = data.sectionId;
    if (data.config) updateData.config = data.config;
    if (data.visibleSupplies !== undefined) updateData.visibleSupplies = data.visibleSupplies;
    if (data.visiblePurchasing !== undefined) updateData.visiblePurchasing = data.visiblePurchasing;
    if (data.visibleFinance !== undefined) updateData.visibleFinance = data.visibleFinance;
    if (data.editableSupplies !== undefined) updateData.editableSupplies = data.editableSupplies;
    if (data.editablePurchasing !== undefined) updateData.editablePurchasing = data.editablePurchasing;
    if (data.editableFinance !== undefined) updateData.editableFinance = data.editableFinance;
    if (data.conditionalRules) updateData.conditionalRules = data.conditionalRules;
    if (data.styles) updateData.styles = data.styles;

    const updated = await prisma.formField.update({
      where: { id: fieldId },
      data: updateData,
    });

    return {
      success: true,
      data: updated,
      message: "Campo atualizado.",
    };
  } catch (error) {
    logger.error("Erro ao editar campo", { error: error.message });
    throw error;
  }
}

// ============================================
// 11. DELETAR CAMPO
// ============================================

async function deleteField(tenantId, fieldId, userId) {
  try {
    if (!isValidUUID(fieldId)) {
      return { success: false, message: "ID de campo invalido." };
    }

    const field = await prisma.formField.findFirst({
      where: { id: fieldId },
      include: {
        formSchema: { select: { tenantId: true } },
      },
    });

    if (!field || field.formSchema.tenantId !== tenantId) {
      return { success: false, message: "Campo nao encontrado." };
    }

    await prisma.formField.delete({
      where: { id: fieldId },
    });

    return {
      success: true,
      message: "Campo deletado.",
    };
  } catch (error) {
    logger.error("Erro ao deletar campo", { error: error.message });
    throw error;
  }
}

// ============================================
// 12. REORDENAR CAMPOS (drag-and-drop)
// ============================================

async function reorderFields(tenantId, formId, fieldOrders, userId) {
  try {
    if (!isValidUUID(formId)) {
      return { success: false, message: "ID de formulario invalido." };
    }

    if (!Array.isArray(fieldOrders) || fieldOrders.length === 0) {
      return { success: false, message: "Informe a lista de campos com ordem." };
    }

    // fieldOrders: [{ id: "uuid", sortOrder: 0, sectionId: "uuid" }, ...]
    const updates = fieldOrders.map((item) =>
      prisma.formField.update({
        where: { id: item.id },
        data: {
          sortOrder: item.sortOrder,
          sectionId: item.sectionId || null,
        },
      })
    );

    await prisma.$transaction(updates);

    return {
      success: true,
      message: "Campos reordenados com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao reordenar campos", { error: error.message });
    throw error;
  }
}

// ============================================
// 13. DUPLICAR FORMULARIO
// ============================================

async function duplicateForm(tenantId, formId, newName, userId) {
  try {
    if (!isValidUUID(formId)) {
      return { success: false, message: "ID de formulario invalido." };
    }

    const original = await prisma.formSchema.findFirst({
      where: { id: formId, tenantId, deletedAt: null },
      include: {
        formSections: { orderBy: { sortOrder: "asc" } },
        formFields: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!original) {
      return { success: false, message: "Formulario nao encontrado." };
    }

    // Criar copia do formulario
    const copy = await prisma.formSchema.create({
      data: {
        tenantId,
        name: newName || original.name + " (Copia)",
        description: original.description,
        version: 1,
        schema: original.schema,
        styles: original.styles,
        isActive: false,
        isDefault: false,
      },
    });

    // Mapear IDs antigos para novos (secoes)
    const sectionMap = {};

    for (const section of original.formSections) {
      const newSection = await prisma.formSection.create({
        data: {
          formSchemaId: copy.id,
          name: section.name,
          description: section.description,
          sortOrder: section.sortOrder,
          isCollapsible: section.isCollapsible,
          styles: section.styles,
        },
      });
      sectionMap[section.id] = newSection.id;
    }

    // Copiar campos
    for (const field of original.formFields) {
      await prisma.formField.create({
        data: {
          formSchemaId: copy.id,
          sectionId: field.sectionId ? sectionMap[field.sectionId] : null,
          fieldKey: field.fieldKey,
          label: field.label,
          fieldType: field.fieldType,
          placeholder: field.placeholder,
          helpText: field.helpText,
          defaultValue: field.defaultValue,
          isRequired: field.isRequired,
          sortOrder: field.sortOrder,
          config: field.config,
          visibleSupplies: field.visibleSupplies,
          visiblePurchasing: field.visiblePurchasing,
          visibleFinance: field.visibleFinance,
          editableSupplies: field.editableSupplies,
          editablePurchasing: field.editablePurchasing,
          editableFinance: field.editableFinance,
          conditionalRules: field.conditionalRules,
          styles: field.styles,
        },
      });
    }

    logger.audit(userId, "FORM_DUPLICATED", "FormSchema", copy.id, {
      originalId: formId,
    });

    return {
      success: true,
      data: copy,
      message: "Formulario duplicado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao duplicar formulario", { error: error.message });
    throw error;
  }
}

// ============================================
// 14. TEMPLATES REUTILIZAVEIS
// ============================================

async function listTemplates(tenantId, query) {
  try {
    const { page, limit, skip } = paginate(query);

    const templates = await prisma.formTemplate.findMany({
      where: { tenantId, isActive: true },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    });

    const total = await prisma.formTemplate.count({
      where: { tenantId, isActive: true },
    });

    return paginatedResponse(templates, total, page, limit);
  } catch (error) {
    logger.error("Erro ao listar templates", { error: error.message });
    throw error;
  }
}

async function createTemplate(tenantId, data, userId) {
  try {
    const { name, description, schema, styles } = data;

    if (!name) {
      return { success: false, message: "Nome do template e obrigatorio." };
    }

    const template = await prisma.formTemplate.create({
      data: {
        tenantId,
        name: name.trim(),
        description: description || null,
        schema: schema || {},
        styles: styles || {},
        isActive: true,
      },
    });

    logger.audit(userId, "TEMPLATE_CREATED", "FormTemplate", template.id);

    return {
      success: true,
      data: template,
      message: "Template criado com sucesso.",
    };
  } catch (error) {
    logger.error("Erro ao criar template", { error: error.message });
    throw error;
  }
}

async function deleteTemplate(tenantId, templateId, userId) {
  try {
    if (!isValidUUID(templateId)) {
      return { success: false, message: "ID de template invalido." };
    }

    await prisma.formTemplate.update({
      where: { id: templateId },
      data: { isActive: false },
    });

    return { success: true, message: "Template desativado." };
  } catch (error) {
    logger.error("Erro ao deletar template", { error: error.message });
    throw error;
  }
}

module.exports = {
  listForms,
  getFormById,
  createForm,
  updateForm,
  deleteForm,
  createSection,
  updateSection,
  deleteSection,
  createField,
  updateField,
  deleteField,
  reorderFields,
  duplicateForm,
  listTemplates,
  createTemplate,
  deleteTemplate,
};