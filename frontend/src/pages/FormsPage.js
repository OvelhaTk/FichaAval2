import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiLayers, FiPlus, FiEdit2, FiTrash2, FiCopy, FiSearch,
  FiCheckCircle, FiX, FiStar, FiFileText, FiGrid, FiXCircle,
} from "react-icons/fi";

function FormsPage() {
  var navigate = useNavigate();
  var [forms, setForms] = useState([]);
  var [loading, setLoading] = useState(true);
  var [search, setSearch] = useState("");
  var abortRef = useRef(null);
  var [showCreateModal, setShowCreateModal] = useState(false);
  var [newFormName, setNewFormName] = useState("");
  var [newFormDesc, setNewFormDesc] = useState("");
  var [newFormDefault, setNewFormDefault] = useState(false);
  var [saving, setSaving] = useState(false);
  var [showDeleteModal, setShowDeleteModal] = useState(false);
  var [deleteTarget, setDeleteTarget] = useState(null);
  var [showDuplicateModal, setShowDuplicateModal] = useState(false);
  var [duplicateTarget, setDuplicateTarget] = useState(null);
  var [duplicateName, setDuplicateName] = useState("");

  var loadForms = useCallback(async function() {
    if (abortRef.current) abortRef.current.abort();
    var controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      var params = new URLSearchParams({ page: 1, limit: 50 });
      if (search) params.append("search", search);
      var res = await api.get("/forms?" + params.toString(), { signal: controller.signal });
      var data = res.data && res.data.data ? res.data.data : {};
      setForms(data.data || []);
    } catch (error) {
      if (error.code !== "ERR_CANCELED") toast.error("Erro ao carregar formularios.");
    }
    setLoading(false);
  }, [search]);

  useEffect(function() { loadForms(); return function() { if (abortRef.current) abortRef.current.abort(); }; }, [loadForms]);

  async function handleCreate() {
    if (!newFormName.trim()) { toast.error("Nome e obrigatorio."); return; }
    setSaving(true);
    try {
      var res = await api.post("/forms", { name: newFormName.trim(), description: newFormDesc.trim() || null, isDefault: newFormDefault });
      toast.success("Formulario criado!");
      setShowCreateModal(false);
      setNewFormName(""); setNewFormDesc(""); setNewFormDefault(false);
      var newId = res.data && res.data.data ? res.data.data.id : null;
      if (newId) navigate("/forms/" + newId); else loadForms();
    } catch (error) { toast.error(error.response && error.response.data ? error.response.data.message : "Erro ao criar."); }
    setSaving(false);
  }

  function openDeleteModal(f) { setDeleteTarget(f); setShowDeleteModal(true); }
  async function confirmDelete() {
    if (!deleteTarget) return;
    try { await api.delete("/forms/" + deleteTarget.id); toast.success("Formulario removido."); setShowDeleteModal(false); setDeleteTarget(null); loadForms(); }
    catch (error) { toast.error("Erro ao remover."); }
  }

  function openDuplicateModal(f) { setDuplicateTarget(f); setDuplicateName(f.name + " (Copia)"); setShowDuplicateModal(true); }
  async function confirmDuplicate() {
    if (!duplicateTarget || !duplicateName.trim()) return;
    try {
      var res = await api.post("/forms/" + duplicateTarget.id + "/duplicate", { newName: duplicateName.trim() });
      toast.success("Formulario duplicado!");
      setShowDuplicateModal(false);
      var newId = res.data && res.data.data ? res.data.data.id : null;
      if (newId) navigate("/forms/" + newId); else loadForms();
    } catch (error) { toast.error("Erro ao duplicar."); }
  }

  function formatDate(d) { return d ? new Date(d).toLocaleDateString("pt-BR") : "-"; }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div><h1 className="page-title flex items-center gap-3"><FiLayers size={28} style={{ color: "var(--color-primary)" }} />Formularios</h1><p className="page-subtitle">Crie e gerencie formularios de avaliacao</p></div>
        <button onClick={function() { setShowCreateModal(true); }} className="btn-primary flex items-center gap-2"><FiPlus size={18} /> Novo Formulario</button>
      </div>

      <div className="card-compact"><div className="relative"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} size={18} /><input type="text" value={search} onChange={function(e) { setSearch(e.target.value); }} className="input-field pl-10" placeholder="Buscar formularios..." /></div></div>

      {loading ? (<div className="card text-center py-16"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>
      ) : forms.length === 0 ? (<div className="card text-center py-16"><FiLayers size={48} style={{ color: "var(--text-muted)" }} className="mx-auto mb-4" /><p style={{ color: "var(--text-muted)" }}>Nenhum formulario.</p><button onClick={function() { setShowCreateModal(true); }} className="btn-primary mt-4 inline-flex items-center gap-2"><FiPlus size={16} /> Criar primeiro</button></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {forms.map(function(form) { return (
            <div key={form.id} className="card hover:scale-[1.01] transition-transform">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">{form.isDefault && <span className="badge-success flex items-center gap-1"><FiStar size={10} /> Padrao</span>}{form.isActive ? <span className="badge-info">Ativo</span> : <span className="badge-neutral">Inativo</span>}</div>
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>v{form.version}</span>
              </div>
              <h3 className="font-bold text-lg mb-1" style={{ color: "var(--text-primary)" }}>{form.name}</h3>
              {form.description && <p className="text-sm mb-3" style={{ color: "var(--text-muted)" }}>{form.description}</p>}
              <div className="flex items-center gap-4 text-xs mb-3" style={{ color: "var(--text-secondary)" }}>
                <span className="flex items-center gap-1"><FiGrid size={12} /> {form.counts ? form.counts.sections : 0} secoes</span>
                <span className="flex items-center gap-1"><FiFileText size={12} /> {form.counts ? form.counts.fields : 0} campos</span>
              </div>
              <p className="text-xs mb-3" style={{ color: "var(--text-muted)" }}>Atualizado: {formatDate(form.updatedAt)}</p>
              <div className="flex items-center gap-2 pt-3" style={{ borderTop: "1px solid var(--border-color)" }}>
                <button onClick={function() { navigate("/forms/" + form.id); }} className="btn-primary flex-1 text-sm flex items-center justify-center gap-2"><FiEdit2 size={14} /> Editar</button>
                <button onClick={function() { openDuplicateModal(form); }} className="btn-secondary text-sm p-2" title="Duplicar"><FiCopy size={16} /></button>
                <button onClick={function() { openDeleteModal(form); }} className="btn-ghost text-sm p-2 text-red-500" title="Remover"><FiTrash2 size={16} /></button>
              </div>
            </div>); })}
        </div>
      )}

      {showCreateModal && (<div className="modal-overlay" onClick={function() { setShowCreateModal(false); }}><div className="modal-content max-w-md" onClick={function(e) { e.stopPropagation(); }}>
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}><h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>Novo Formulario</h2><button onClick={function() { setShowCreateModal(false); }} style={{ color: "var(--text-muted)" }}><FiX size={20} /></button></div>
        <div className="px-6 py-4 space-y-4">
          <div><label className="label-field">Nome *</label><input type="text" value={newFormName} onChange={function(e) { setNewFormName(e.target.value); }} className="input-field" placeholder="Ex: Ficha v2" autoFocus /></div>
          <div><label className="label-field">Descricao</label><textarea value={newFormDesc} onChange={function(e) { setNewFormDesc(e.target.value); }} className="input-field" rows="2"></textarea></div>
          <label className="flex items-center gap-3 cursor-pointer"><input type="checkbox" checked={newFormDefault} onChange={function(e) { setNewFormDefault(e.target.checked); }} className="w-4 h-4 rounded" /><span className="text-sm" style={{ color: "var(--text-primary)" }}>Formulario padrao</span></label>
        </div>
        <div className="flex justify-end gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}><button onClick={function() { setShowCreateModal(false); }} className="btn-secondary">Cancelar</button><button onClick={handleCreate} disabled={saving} className="btn-primary flex items-center gap-2">{saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiCheckCircle size={16} />}Criar</button></div>
      </div></div>)}

      {showDeleteModal && deleteTarget && (<div className="modal-overlay" onClick={function() { setShowDeleteModal(false); }}><div className="modal-content max-w-sm" onClick={function(e) { e.stopPropagation(); }}>
        <div className="px-6 py-6 text-center"><div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-4"><FiTrash2 size={24} className="text-red-500" /></div><h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>Remover Formulario</h3><p className="text-sm" style={{ color: "var(--text-secondary)" }}>Remover <strong>{deleteTarget.name}</strong>?</p></div>
        <div className="flex gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}><button onClick={function() { setShowDeleteModal(false); }} className="btn-secondary flex-1">Cancelar</button><button onClick={confirmDelete} className="btn-danger flex-1">Confirmar</button></div>
      </div></div>)}

      {showDuplicateModal && duplicateTarget && (<div className="modal-overlay" onClick={function() { setShowDuplicateModal(false); }}><div className="modal-content max-w-sm" onClick={function(e) { e.stopPropagation(); }}>
        <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}><h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>Duplicar Formulario</h2></div>
        <div className="px-6 py-4"><label className="label-field">Nome da copia</label><input type="text" value={duplicateName} onChange={function(e) { setDuplicateName(e.target.value); }} className="input-field" autoFocus /></div>
        <div className="flex justify-end gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}><button onClick={function() { setShowDuplicateModal(false); }} className="btn-secondary">Cancelar</button><button onClick={confirmDuplicate} className="btn-primary flex items-center gap-2"><FiCopy size={16} /> Duplicar</button></div>
      </div></div>)}
    </div>
  );
}
export default FormsPage;