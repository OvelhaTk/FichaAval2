import React, { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../contexts/AuthContext";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiUsers, FiPlus, FiEdit2, FiTrash2, FiSearch, FiCheckCircle,
  FiXCircle, FiChevronLeft, FiChevronRight, FiShield, FiX,
  FiEye, FiEyeOff, FiMail, FiUser, FiLock,
} from "react-icons/fi";

var roleConfig = {
  ADMIN: { label: "Administrador", badge: "badge-danger" },
  SUPPLIES: { label: "Suprimentos", badge: "badge-info" },
  PURCHASING: { label: "Compras", badge: "badge-warning" },
  FINANCE: { label: "Financeiro", badge: "badge-success" },
};

function UsersPage() {
  var { isAdmin } = useAuth();
  var [users, setUsers] = useState([]);
  var [loading, setLoading] = useState(true);
  var [page, setPage] = useState(1);
  var [totalPages, setTotalPages] = useState(1);
  var [total, setTotal] = useState(0);
  var [search, setSearch] = useState("");
  var [roleFilter, setRoleFilter] = useState("");
  var abortRef = useRef(null);
  var [showModal, setShowModal] = useState(false);
  var [modalMode, setModalMode] = useState("create");
  var [editingId, setEditingId] = useState(null);
  var [saving, setSaving] = useState(false);
  var [showPassword, setShowPassword] = useState(false);
  var [formData, setFormData] = useState({ fullName: "", username: "", email: "", password: "", role: "SUPPLIES" });
  var [showDeleteModal, setShowDeleteModal] = useState(false);
  var [deleteTarget, setDeleteTarget] = useState(null);

  var loadUsers = useCallback(async function() {
    if (abortRef.current) abortRef.current.abort();
    var controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      var params = new URLSearchParams({ page: page, limit: 15 });
      if (search) params.append("search", search);
      if (roleFilter) params.append("role", roleFilter);
      var res = await api.get("/users?" + params.toString(), { signal: controller.signal });
      var data = res.data && res.data.data ? res.data.data : {};
      setUsers(data.data || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (error) {
      if (error.code !== "ERR_CANCELED") toast.error("Erro ao carregar usuarios.");
    }
    setLoading(false);
  }, [page, search, roleFilter]);

  useEffect(function() { loadUsers(); return function() { if (abortRef.current) abortRef.current.abort(); }; }, [loadUsers]);
  useEffect(function() { var t = setTimeout(function() { setPage(1); }, 300); return function() { clearTimeout(t); }; }, [search, roleFilter]);

  function openCreate() { setModalMode("create"); setFormData({ fullName: "", username: "", email: "", password: "", role: "SUPPLIES" }); setEditingId(null); setShowPassword(false); setShowModal(true); }
  function openEdit(u) { setModalMode("edit"); setFormData({ fullName: u.fullName || "", username: u.username || "", email: u.email || "", password: "", role: u.role || "SUPPLIES" }); setEditingId(u.id); setShowPassword(false); setShowModal(true); }

  async function handleSave() {
    if (!formData.fullName.trim()) { toast.error("Nome e obrigatorio."); return; }
    if (!formData.username.trim()) { toast.error("Usuario e obrigatorio."); return; }
    if (!formData.email.trim()) { toast.error("Email e obrigatorio."); return; }
    if (modalMode === "create" && (!formData.password || formData.password.length < 8)) { toast.error("Senha minimo 8 caracteres."); return; }
    setSaving(true);
    try {
      var body = { fullName: formData.fullName.trim(), username: formData.username.trim(), email: formData.email.trim(), role: formData.role };
      if (formData.password) body.password = formData.password;
      if (modalMode === "create") { await api.post("/users", body); toast.success("Usuario criado!"); }
      else { await api.put("/users/" + editingId, body); toast.success("Usuario atualizado!"); }
      setShowModal(false); loadUsers();
    } catch (error) { toast.error(error.response && error.response.data ? error.response.data.message : "Erro ao salvar."); }
    setSaving(false);
  }

  function openDeleteModal(u) { setDeleteTarget(u); setShowDeleteModal(true); }
  async function confirmDelete() {
    if (!deleteTarget) return;
    try { await api.delete("/users/" + deleteTarget.id); toast.success("Usuario desativado."); setShowDeleteModal(false); setDeleteTarget(null); loadUsers(); }
    catch (error) { toast.error("Erro ao desativar."); }
  }

  if (!isAdmin) return (<div className="card text-center py-16"><FiShield size={48} className="text-warning mx-auto mb-4" /><p style={{ color: "var(--text-muted)" }}>Acesso restrito.</p></div>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div><h1 className="page-title flex items-center gap-3"><FiUsers size={28} style={{ color: "var(--color-primary)" }} />Usuarios</h1><p className="page-subtitle">{total} usuario(s)</p></div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2"><FiPlus size={18} /> Novo Usuario</button>
      </div>
      <div className="card-compact"><div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px] relative"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} size={18} /><input type="text" value={search} onChange={function(e) { setSearch(e.target.value); }} className="input-field pl-10" placeholder="Buscar..." /></div>
        <select value={roleFilter} onChange={function(e) { setRoleFilter(e.target.value); }} className="select-field w-auto min-w-[160px]"><option value="">Todos</option><option value="ADMIN">Administrador</option><option value="SUPPLIES">Suprimentos</option><option value="PURCHASING">Compras</option><option value="FINANCE">Financeiro</option></select>
      </div></div>
      {loading ? (<div className="card text-center py-16"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>
      ) : users.length === 0 ? (<div className="card text-center py-16"><FiUsers size={48} style={{ color: "var(--text-muted)" }} className="mx-auto mb-4" /><p style={{ color: "var(--text-muted)" }}>Nenhum usuario.</p></div>
      ) : (
        <div className="table-container overflow-x-auto"><table className="w-full"><thead><tr>
          <th className="table-header">Usuario</th><th className="table-header">Email</th><th className="table-header text-center">Papel</th><th className="table-header text-center">Status</th><th className="table-header text-center">Acoes</th>
        </tr></thead><tbody>
          {users.map(function(u) { var rc = roleConfig[u.role] || roleConfig.SUPPLIES; return (
            <tr key={u.id} className="table-row-hover">
              <td className="table-cell"><div className="flex items-center gap-3"><div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: "var(--color-primary)" }}>{(u.fullName || "U").charAt(0)}</div><div><p className="font-medium" style={{ color: "var(--text-primary)" }}>{u.fullName}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>@{u.username}</p></div></div></td>
              <td className="table-cell text-sm" style={{ color: "var(--text-secondary)" }}>{u.email}</td>
              <td className="table-cell text-center"><span className={rc.badge}>{rc.label}</span></td>
              <td className="table-cell text-center">{u.isActive ? <span className="badge-success">Ativo</span> : <span className="badge-danger">Inativo</span>}</td>
              <td className="table-cell text-center"><div className="flex items-center justify-center gap-1">
                <button onClick={function() { openEdit(u); }} className="p-1.5 rounded-lg" style={{ color: "var(--text-secondary)" }}><FiEdit2 size={16} /></button>
                <button onClick={function() { openDeleteModal(u); }} className="p-1.5 rounded-lg text-red-500"><FiTrash2 size={16} /></button>
              </div></td>
            </tr>); })}
        </tbody></table></div>
      )}
      {totalPages > 1 && (<div className="flex items-center justify-between"><p className="text-sm" style={{ color: "var(--text-muted)" }}>Pagina {page} de {totalPages}</p><div className="flex gap-2"><button onClick={function() { setPage(function(p) { return Math.max(1, p - 1); }); }} disabled={page <= 1} className="btn-secondary text-sm py-1.5 px-3"><FiChevronLeft size={16} /></button><button onClick={function() { setPage(function(p) { return Math.min(totalPages, p + 1); }); }} disabled={page >= totalPages} className="btn-secondary text-sm py-1.5 px-3"><FiChevronRight size={16} /></button></div></div>)}

      {showModal && (<div className="modal-overlay" onClick={function() { setShowModal(false); }}><div className="modal-content max-w-lg" onClick={function(e) { e.stopPropagation(); }}>
        <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}><h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>{modalMode === "create" ? "Novo Usuario" : "Editar Usuario"}</h2><button onClick={function() { setShowModal(false); }} style={{ color: "var(--text-muted)" }}><FiX size={20} /></button></div>
        <div className="px-6 py-4 space-y-4">
          <div><label className="label-field">Nome Completo *</label><input type="text" value={formData.fullName} onChange={function(e) { setFormData(Object.assign({}, formData, { fullName: e.target.value })); }} className="input-field" /></div>
          <div className="grid grid-cols-2 gap-4"><div><label className="label-field">Usuario *</label><input type="text" value={formData.username} onChange={function(e) { setFormData(Object.assign({}, formData, { username: e.target.value })); }} className="input-field" disabled={modalMode === "edit"} /></div>
          <div><label className="label-field">Papel *</label><select value={formData.role} onChange={function(e) { setFormData(Object.assign({}, formData, { role: e.target.value })); }} className="select-field"><option value="ADMIN">Administrador</option><option value="SUPPLIES">Suprimentos</option><option value="PURCHASING">Compras</option><option value="FINANCE">Financeiro</option></select></div></div>
          <div><label className="label-field">Email *</label><input type="email" value={formData.email} onChange={function(e) { setFormData(Object.assign({}, formData, { email: e.target.value })); }} className="input-field" /></div>
          <div><label className="label-field">{modalMode === "create" ? "Senha *" : "Nova Senha (vazio = manter)"}</label><div className="relative"><input type={showPassword ? "text" : "password"} value={formData.password} onChange={function(e) { setFormData(Object.assign({}, formData, { password: e.target.value })); }} className="input-field pr-10" /><button type="button" onClick={function() { setShowPassword(!showPassword); }} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }}>{showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}</button></div></div>
        </div>
        <div className="flex justify-end gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}><button onClick={function() { setShowModal(false); }} className="btn-secondary">Cancelar</button><button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">{saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiCheckCircle size={16} />}{modalMode === "create" ? "Criar" : "Salvar"}</button></div>
      </div></div>)}

      {showDeleteModal && deleteTarget && (<div className="modal-overlay" onClick={function() { setShowDeleteModal(false); }}><div className="modal-content max-w-sm" onClick={function(e) { e.stopPropagation(); }}>
        <div className="px-6 py-6 text-center"><div className="w-14 h-14 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto mb-4"><FiTrash2 size={24} className="text-red-500" /></div><h3 className="text-lg font-bold mb-2" style={{ color: "var(--text-primary)" }}>Desativar Usuario</h3><p className="text-sm" style={{ color: "var(--text-secondary)" }}>Desativar <strong>{deleteTarget.fullName}</strong>?</p></div>
        <div className="flex gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}><button onClick={function() { setShowDeleteModal(false); }} className="btn-secondary flex-1">Cancelar</button><button onClick={confirmDelete} className="btn-danger flex-1">Desativar</button></div>
      </div></div>)}
    </div>
  );
}
export default UsersPage;