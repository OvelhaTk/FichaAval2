import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
FiLayers, FiArrowLeft, FiPlus, FiTrash2, FiEdit2, FiSave,
FiChevronUp, FiChevronDown, FiX, FiCheckCircle, FiGrid,
FiFileText, FiType, FiHash, FiStar, FiList, FiCheckSquare,
FiCalendar, FiUpload, FiSettings, FiEye, FiEyeOff,
} from "react-icons/fi";

var fieldTypeConfig = {
SHORT_TEXT: { label: "Texto Curto", icon: FiType },
LONG_TEXT: { label: "Texto Longo", icon: FiFileText },
NUMBER: { label: "Numero", icon: FiHash },
RATING_SCALE: { label: "Escala (1-5)", icon: FiStar },
DROPDOWN_SINGLE: { label: "Dropdown", icon: FiList },
CHECKBOX: { label: "Checkbox", icon: FiCheckSquare },
DATE: { label: "Data", icon: FiCalendar },
FILE_UPLOAD: { label: "Upload Arquivo", icon: FiUpload },
};

function FormBuilderPage() {
var params = useParams();
var navigate = useNavigate();
var [form, setForm] = useState(null);
var [sections, setSections] = useState([]);
var [fields, setFields] = useState([]);
var [loading, setLoading] = useState(true);
var [saving, setSaving] = useState(false);

var [showSectionModal, setShowSectionModal] = useState(false);
var [sectionName, setSectionName] = useState("");
var [editingSectionId, setEditingSectionId] = useState(null);

var [showFieldModal, setShowFieldModal] = useState(false);
var [fieldData, setFieldData] = useState({
sectionId: "", label: "", fieldKey: "", fieldType: "SHORT_TEXT",
isRequired: false, config: {},
visibleSupplies: true, visiblePurchasing: true, visibleFinance: true,
editableSupplies: true, editablePurchasing: false, editableFinance: false,
});
var [editingFieldId, setEditingFieldId] = useState(null);

var [showDeleteModal, setShowDeleteModal] = useState(false);
var [deleteTarget, setDeleteTarget] = useState(null);
var [deleteType, setDeleteType] = useState("");

useEffect(function() { loadForm(); }, [params.id]);

async function loadForm() {
setLoading(true);
try {
var res = await api.get("/forms/" + params.id);
var data = res.data && res.data.data ? res.data.data : null;
if (data) {
setForm(data);
setSections(data.formSections || []);
setFields(data.formFields || []);
}
} catch(err) { toast.error("Erro ao carregar formulario."); navigate("/forms"); }
setLoading(false);
}

function openAddSection() {
setSectionName(""); setEditingSectionId(null); setShowSectionModal(true);
}

function openEditSection(sec) {
setSectionName(sec.name); setEditingSectionId(sec.id); setShowSectionModal(true);
}

async function saveSection() {
if (!sectionName.trim()) { toast.error("Nome obrigatorio."); return; }
setSaving(true);
try {
if (editingSectionId) {
await api.put("/forms/sections/" + editingSectionId, { name: sectionName.trim() });
toast.success("Secao atualizada!");
} else {
await api.post("/forms/" + params.id + "/sections", { name: sectionName.trim(), sortOrder: sections.length });
toast.success("Secao criada!");
}
setShowSectionModal(false);
loadForm();
} catch(err) { toast.error(err.response && err.response.data ? err.response.data.message : "Erro ao salvar secao."); }
setSaving(false);
}

function openAddField(sectionId) {
setFieldData({
sectionId: sectionId || "", label: "", fieldKey: "", fieldType: "SHORT_TEXT",
isRequired: false, config: {},
visibleSupplies: true, visiblePurchasing: true, visibleFinance: true,
editableSupplies: true, editablePurchasing: false, editableFinance: false,
});
setEditingFieldId(null);
setShowFieldModal(true);
}

function openEditField(field) {
setFieldData({
sectionId: field.sectionId || "",
label: field.label || "",
fieldKey: field.fieldKey || "",
fieldType: field.fieldType || "SHORT_TEXT",
isRequired: field.isRequired || false,
config: field.config || {},
visibleSupplies: field.visibleSupplies !== false,
visiblePurchasing: field.visiblePurchasing !== false,
visibleFinance: field.visibleFinance !== false,
editableSupplies: field.editableSupplies !== false,
editablePurchasing: field.editablePurchasing || false,
editableFinance: field.editableFinance || false,
});
setEditingFieldId(field.id);
setShowFieldModal(true);
}

async function saveField() {
if (!fieldData.label.trim()) { toast.error("Label obrigatorio."); return; }
var key = fieldData.fieldKey.trim() || fieldData.label.trim().toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_");
setSaving(true);
try {
var body = Object.assign({}, fieldData, { fieldKey: key, sortOrder: fields.length });
if (editingFieldId) {
await api.put("/forms/fields/" + editingFieldId, body);
toast.success("Campo atualizado!");
} else {
await api.post("/forms/" + params.id + "/fields", body);
toast.success("Campo criado!");
}
setShowFieldModal(false);
loadForm();
} catch(err) { toast.error(err.response && err.response.data ? err.response.data.message : "Erro ao salvar campo."); }
setSaving(false);
}

function openDelete(type, target) {
setDeleteType(type); setDeleteTarget(target); setShowDeleteModal(true);
}

async function confirmDelete() {
if (!deleteTarget) return;
try {
if (deleteType === "section") {
await api.delete("/forms/sections/" + deleteTarget.id);
toast.success("Secao removida.");
} else {
await api.delete("/forms/fields/" + deleteTarget.id);
toast.success("Campo removido.");
}
setShowDeleteModal(false); setDeleteTarget(null);
loadForm();
} catch(err) { toast.error("Erro ao remover."); }
}

async function moveField(fieldId, direction) {
try {
var currentField = fields.find(function(f) { return f.id === fieldId; });
if (!currentField) return;
var newOrder = direction === "up" ? Math.max(0, currentField.sortOrder - 1) : currentField.sortOrder + 1;
await api.put("/forms/fields/" + fieldId, { sortOrder: newOrder });
loadForm();
} catch(err) { /* silencioso */ }
}

if (loading) {
return (<div className="card text-center py-16"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>);
}

if (!form) {
return (<div className="card text-center py-16"><FiLayers size={48} style={{ color: "var(--text-muted)" }} className="mx-auto mb-4" /><p style={{ color: "var(--text-muted)" }}>Formulario nao encontrado.</p></div>);
}

function getFieldsForSection(sectionId) {
return fields.filter(function(f) { return f.sectionId === sectionId; }).sort(function(a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
}

var unsectionedFields = fields.filter(function(f) { return !f.sectionId; }).sort(function(a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });

return (
<div className="max-w-4xl mx-auto space-y-6">
<div className="flex items-center justify-between flex-wrap gap-4">
<div className="flex items-center gap-4">
<button onClick={function() { navigate("/forms"); }} className="btn-ghost p-2"><FiArrowLeft size={20} /></button>
<div>
<h1 className="page-title flex items-center gap-3"><FiLayers size={24} style={{ color: "var(--color-primary)" }} />{form.name}</h1>
<p className="page-subtitle">v{form.version} | {sections.length} secoes | {fields.length} campos</p>
</div>
</div>
<div className="flex items-center gap-2">
<button onClick={openAddSection} className="btn-secondary flex items-center gap-2 text-sm"><FiGrid size={14} /> Nova Secao</button>
<button onClick={function() { openAddField(""); }} className="btn-primary flex items-center gap-2 text-sm"><FiPlus size={14} /> Novo Campo</button>
</div>
</div>

{form.description && (<div className="card-compact"><p className="text-sm" style={{ color: "var(--text-secondary)" }}>{form.description}</p></div>)}

{sections.sort(function(a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); }).map(function(section) {
var sectionFields = getFieldsForSection(section.id);
return (
<div key={section.id} className="card">
<div className="flex items-center justify-between mb-4">
<h2 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
<FiGrid size={16} style={{ color: "var(--color-primary)" }} />{section.name}
<span className="badge-neutral text-xs">{sectionFields.length} campos</span>
</h2>
<div className="flex items-center gap-1">
<button onClick={function() { openAddField(section.id); }} className="btn-ghost text-sm p-1.5" title="Adicionar campo"><FiPlus size={16} /></button>
<button onClick={function() { openEditSection(section); }} className="btn-ghost text-sm p-1.5" title="Editar secao"><FiEdit2 size={16} /></button>
<button onClick={function() { openDelete("section", section); }} className="btn-ghost text-sm p-1.5 text-red-500" title="Remover secao"><FiTrash2 size={16} /></button>
</div>
</div>

{sectionFields.length === 0 ? (
<p className="text-center py-4 text-sm" style={{ color: "var(--text-muted)" }}>Nenhum campo nesta secao. Clique + para adicionar.</p>
) : (
<div className="space-y-2">
{sectionFields.map(function(field, idx) { return renderFieldCard(field, idx, sectionFields.length); })}
</div>
)}
</div>
);
})}

{unsectionedFields.length > 0 && (
<div className="card">
<h2 className="text-sm font-bold mb-4" style={{ color: "var(--text-primary)" }}>Campos sem Secao</h2>
<div className="space-y-2">
{unsectionedFields.map(function(field, idx) { return renderFieldCard(field, idx, unsectionedFields.length); })}
</div>
</div>
)}

{sections.length === 0 && fields.length === 0 && (
<div className="card text-center py-16">
<FiLayers size={48} style={{ color: "var(--text-muted)" }} className="mx-auto mb-4" />
<p style={{ color: "var(--text-muted)" }}>Formulario vazio. Comece criando uma secao ou campo.</p>
<div className="flex items-center justify-center gap-3 mt-4">
<button onClick={openAddSection} className="btn-secondary flex items-center gap-2"><FiGrid size={16} /> Nova Secao</button>
<button onClick={function() { openAddField(""); }} className="btn-primary flex items-center gap-2"><FiPlus size={16} /> Novo Campo</button>
</div>
</div>
)}

{showSectionModal && (<div className="modal-overlay" onClick={function() { setShowSectionModal(false); }}><div className="modal-content max-w-sm" onClick={function(e) { e.stopPropagation(); }}>
<div className="px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}><h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>{editingSectionId ? "Editar Secao" : "Nova Secao"}</h2></div>
<div className="px-6 py-4"><label className="label-field">Nome *</label><input type="text" value={sectionName} onChange={function(e) { setSectionName(e.target.value); }} className="input-field" placeholder="Ex: Qualidade da Entrega" autoFocus /></div>
<div className="flex justify-end gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}>
<button onClick={function() { setShowSectionModal(false); }} className="btn-secondary">Cancelar</button>
<button onClick={saveSection} disabled={saving} className="btn-primary flex items-center gap-2">{saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiCheckCircle size={16} />}Salvar</button>
</div>
</div></div>)}

{showFieldModal && (<div className="modal-overlay" onClick={function() { setShowFieldModal(false); }}><div className="modal-content max-w-xl" onClick={function(e) { e.stopPropagation(); }}>
<div className="px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}><h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>{editingFieldId ? "Editar Campo" : "Novo Campo"}</h2></div>
<div className="px-6 py-4 space-y-4 max-h-[60vh] overflow-y-auto">
<div><label className="label-field">Pergunta / Label *</label><input type="text" value={fieldData.label} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { label: e.target.value })); }} className="input-field" placeholder="Ex: O fornecedor entregou no prazo?" autoFocus /></div>
<div className="grid grid-cols-2 gap-4">
<div><label className="label-field">Tipo de Campo *</label>
<select value={fieldData.fieldType} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { fieldType: e.target.value })); }} className="select-field">
{Object.entries(fieldTypeConfig).map(function(entry) { return <option key={entry[0]} value={entry[0]}>{entry[1].label}</option>; })}
</select></div>
<div><label className="label-field">Secao</label>
<select value={fieldData.sectionId} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { sectionId: e.target.value })); }} className="select-field">
<option value="">Sem secao</option>
{sections.map(function(s) { return <option key={s.id} value={s.id}>{s.name}</option>; })}
</select></div>
</div>
<div><label className="label-field">Chave (auto-gerada se vazio)</label><input type="text" value={fieldData.fieldKey} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { fieldKey: e.target.value })); }} className="input-field" placeholder="ex: prazo_entrega" /></div>
<label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={fieldData.isRequired} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { isRequired: e.target.checked })); }} className="w-4 h-4 rounded" /><span className="text-sm" style={{ color: "var(--text-primary)" }}>Campo obrigatorio</span></label>

{fieldData.fieldType === "DROPDOWN_SINGLE" && (
<div><label className="label-field">Opcoes (uma por linha)</label><textarea value={fieldData.config.options ? fieldData.config.options.join("\n") : ""} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { config: Object.assign({}, fieldData.config, { options: e.target.value.split("\n") }) })); }} className="input-field" rows="3" placeholder="Sim&#10;Nao&#10;Parcialmente"></textarea></div>
)}

{fieldData.fieldType === "RATING_SCALE" && (
<div className="grid grid-cols-2 gap-4">
<div><label className="label-field">Min</label><input type="number" value={fieldData.config.min || 1} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { config: Object.assign({}, fieldData.config, { min: parseInt(e.target.value) }) })); }} className="input-field" /></div>
<div><label className="label-field">Max</label><input type="number" value={fieldData.config.max || 5} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { config: Object.assign({}, fieldData.config, { max: parseInt(e.target.value) }) })); }} className="input-field" /></div>
</div>
)}

<div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-hover)" }}>
<p className="text-sm font-bold mb-3" style={{ color: "var(--text-primary)" }}>Visibilidade por Estagio</p>
<div className="grid grid-cols-3 gap-3">
<label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={fieldData.visibleSupplies} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { visibleSupplies: e.target.checked })); }} className="w-4 h-4 rounded" /><span className="text-xs">Visivel Suprimentos</span></label>
<label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={fieldData.visiblePurchasing} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { visiblePurchasing: e.target.checked })); }} className="w-4 h-4 rounded" /><span className="text-xs">Visivel Compras</span></label>
<label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={fieldData.visibleFinance} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { visibleFinance: e.target.checked })); }} className="w-4 h-4 rounded" /><span className="text-xs">Visivel Financeiro</span></label>
</div>
</div>

<div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-hover)" }}>
<p className="text-sm font-bold mb-3" style={{ color: "var(--text-primary)" }}>Editavel por Estagio</p>
<div className="grid grid-cols-3 gap-3">
<label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={fieldData.editableSupplies} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { editableSupplies: e.target.checked })); }} className="w-4 h-4 rounded" /><span className="text-xs">Editavel Suprimentos</span></label>
<label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={fieldData.editablePurchasing} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { editablePurchasing: e.target.checked })); }} className="w-4 h-4 rounded" /><span className="text-xs">Editavel Compras</span></label>
<label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={fieldData.editableFinance} onChange={function(e) { setFieldData(Object.assign({}, fieldData, { editableFinance: e.target.checked })); }} className="w-4 h-4 rounded" /><span className="text-xs">Editavel Financeiro</span></label>
</div>
</div>
</div>
<div className="flex justify-end gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}>
<button onClick={function() { setShowFieldModal(false); }} className="btn-secondary">Cancelar</button>
<button onClick={saveField} disabled={saving} className="btn-primary flex items-center gap-2">{saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiCheckCircle size={16} />}Salvar Campo</button>
</div>
</div></div>)}

{showDeleteModal && deleteTarget && (<div className="modal-overlay" onClick={function() { setShowDeleteModal(false); }}><div className="modal-content max-w-sm" onClick={function(e) { e.stopPropagation(); }}>
<div className="px-6 py-6 text-center">
<div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-4"><FiTrash2 size={24} className="text-red-500" /></div>
<h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>Remover {deleteType === "section" ? "Secao" : "Campo"}</h3>
<p className="text-sm" style={{ color: "var(--text-secondary)" }}>Remover <strong>{deleteTarget.name || deleteTarget.label}</strong>?</p>
</div>
<div className="flex gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}>
<button onClick={function() { setShowDeleteModal(false); }} className="btn-secondary flex-1">Cancelar</button>
<button onClick={confirmDelete} className="btn-danger flex-1">Confirmar</button>
</div>
</div></div>)}
</div>
);

function renderFieldCard(field, idx, total) {
var ftc = fieldTypeConfig[field.fieldType] || { label: field.fieldType, icon: FiFileText };
var FtIcon = ftc.icon;
return (
<div key={field.id} className="flex items-center gap-3 p-3 rounded-lg" style={{ backgroundColor: "var(--bg-hover)", border: "1px solid var(--border-color)" }}>
<div className="flex flex-col gap-0.5">
<button onClick={function() { moveField(field.id, "up"); }} disabled={idx === 0} className="p-0.5 rounded" style={{ color: idx === 0 ? "var(--text-muted)" : "var(--text-secondary)" }}><FiChevronUp size={14} /></button>
<button onClick={function() { moveField(field.id, "down"); }} disabled={idx >= total - 1} className="p-0.5 rounded" style={{ color: idx >= total - 1 ? "var(--text-muted)" : "var(--text-secondary)" }}><FiChevronDown size={14} /></button>
</div>
<div className="w-8 h-8 rounded flex items-center justify-center" style={{ backgroundColor: "var(--color-primary)" + "15", color: "var(--color-primary)" }}><FtIcon size={16} /></div>
<div className="flex-1 min-w-0">
<p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{field.label}</p>
<div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
<span>{ftc.label}</span>
{field.isRequired && <span className="text-red-500">*obrigatorio</span>}
<span className="flex items-center gap-0.5">{field.editableSupplies && <span className="w-2 h-2 rounded-full bg-blue-400" title="Editavel Suprimentos"></span>}{field.editablePurchasing && <span className="w-2 h-2 rounded-full bg-yellow-400" title="Editavel Compras"></span>}{field.editableFinance && <span className="w-2 h-2 rounded-full bg-green-400" title="Editavel Financeiro"></span>}</span>
</div>
</div>
<div className="flex items-center gap-1">
<button onClick={function() { openEditField(field); }} className="p-1.5 rounded-lg" style={{ color: "var(--text-secondary)" }} title="Editar"><FiEdit2 size={14} /></button>
<button onClick={function() { openDelete("field", field); }} className="p-1.5 rounded-lg text-red-500" title="Remover"><FiTrash2 size={14} /></button>
</div>
</div>
);
}
}

export default FormBuilderPage;