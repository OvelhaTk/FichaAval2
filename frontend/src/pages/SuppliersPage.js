// ============================================
// PAGINA DE FORNECEDORES - Lista + Busca CNPJ
// ============================================

import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiTruck, FiSearch, FiPlus, FiEdit2, FiTrash2,
  FiChevronLeft, FiChevronRight, FiX, FiLoader,
  FiMapPin, FiPhone, FiMail, FiUser, FiCheckCircle,
  FiXCircle, FiRefreshCw, FiExternalLink,
} from "react-icons/fi";

function SuppliersPage() {
  const { isAdmin, isSupplies } = useAuth();
  const navigate = useNavigate();
  const canEdit = isAdmin || isSupplies;

  // Lista
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("");

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [formData, setFormData] = useState({});
  const [saving, setSaving] = useState(false);
  const [cnpjLooking, setCnpjLooking] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 15 });
      if (search) params.append("search", search);
      if (stateFilter) params.append("state", stateFilter);

      const res = await api.get("/suppliers?" + params.toString());
      const data = res.data?.data || {};
      setSuppliers(data.data || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (error) {
      toast.error("Erro ao carregar fornecedores.");
    }
    setLoading(false);
  }, [page, search, stateFilter]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  // Buscar CNPJ via API
  async function handleCnpjLookup() {
    const cnpj = (formData.cnpj || "").replace(/\D/g, "");
    if (cnpj.length !== 14) {
      toast.error("CNPJ deve ter 14 digitos.");
      return;
    }

    setCnpjLooking(true);
    try {
      const res = await api.get("/suppliers/cnpj/" + cnpj);
      const data = res.data?.data?.supplier || {};
      setFormData((prev) => ({
        ...prev,
        legalName: data.legalName || prev.legalName || "",
        tradeName: data.tradeName || prev.tradeName || "",
        address: data.address || prev.address || "",
        city: data.city || prev.city || "",
        state: data.state || prev.state || "",
        zipCode: data.zipCode || prev.zipCode || "",
        phone: data.phone || prev.phone || "",
        email: data.email || prev.email || "",
      }));
      toast.success(res.data?.message || "CNPJ encontrado!");
    } catch (error) {
      const msg = error.response?.data?.message || "CNPJ nao encontrado.";
      toast.error(msg);
    }
    setCnpjLooking(false);
  }

  // Salvar (criar ou editar)
  async function handleSave() {
    if (modalMode === "create" && !formData.cnpj) {
      toast.error("CNPJ e obrigatorio.");
      return;
    }
    if (!formData.legalName) {
      toast.error("Razao Social e obrigatoria.");
      return;
    }

    setSaving(true);
    try {
      if (modalMode === "create") {
        await api.post("/suppliers", formData);
        toast.success("Fornecedor criado com sucesso!");
      } else {
        await api.put("/suppliers/" + editingId, formData);
        toast.success("Fornecedor atualizado!");
      }
      setShowModal(false);
      setFormData({});
      loadSuppliers();
    } catch (error) {
      toast.error(error.response?.data?.message || "Erro ao salvar.");
    }
    setSaving(false);
  }

  // Deletar
  async function handleDelete(id, name) {
    if (!window.confirm("Desativar o fornecedor " + name + "?")) return;
    try {
      await api.delete("/suppliers/" + id);
      toast.success("Fornecedor desativado.");
      loadSuppliers();
    } catch (error) {
      toast.error(error.response?.data?.message || "Erro ao desativar.");
    }
  }

  // Abrir modal criar
  function openCreate() {
    setModalMode("create");
    setFormData({});
    setEditingId(null);
    setShowModal(true);
  }

  // Abrir modal editar
  function openEdit(supplier) {
    setModalMode("edit");
    setFormData({
      legalName: supplier.legalName,
      tradeName: supplier.tradeName || "",
      address: supplier.address || "",
      city: supplier.city || "",
      state: supplier.state || "",
      zipCode: supplier.zipCode || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      contactName: supplier.contactName || "",
    });
    setEditingId(supplier.id);
    setShowModal(true);
  }

  // Busca com debounce
  useEffect(() => {
    const timer = setTimeout(() => setPage(1), 300);
    return () => clearTimeout(timer);
  }, [search, stateFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="page-title flex items-center gap-3">
            <FiTruck size={28} style={{ color: "var(--color-primary)" }} />
            Fornecedores
          </h1>
          <p className="page-subtitle">{total} fornecedor(es) cadastrado(s)</p>
        </div>
        {canEdit && (
          <button onClick={openCreate} className="btn-primary flex items-center gap-2">
            <FiPlus size={18} /> Novo Fornecedor
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="card-compact">
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} size={18} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-10"
              placeholder="Buscar por nome, CNPJ, email..."
            />
          </div>
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="select-field w-auto min-w-[120px]"
          >
            <option value="">Todos UFs</option>
            {["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"].map((uf) => (
              <option key={uf} value={uf}>{uf}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabela */}
      {loading ? (
        <div className="card text-center py-16">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4" style={{ color: "var(--text-muted)" }}>Carregando...</p>
        </div>
      ) : suppliers.length === 0 ? (
        <div className="card text-center py-16">
          <FiTruck size={48} style={{ color: "var(--text-muted)" }} className="mx-auto mb-4" />
          <p style={{ color: "var(--text-muted)" }}>Nenhum fornecedor encontrado.</p>
        </div>
      ) : (
        <div className="table-container overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="table-header">Fornecedor</th>
                <th className="table-header">CNPJ</th>
                <th className="table-header hidden md:table-cell">Cidade/UF</th>
                <th className="table-header hidden lg:table-cell">Contato</th>
                <th className="table-header text-center">Status</th>
                <th className="table-header text-center">Aval.</th>
                {canEdit && <th className="table-header text-center">Acoes</th>}
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr
                  key={s.id}
                  className="table-row-hover cursor-pointer"
                  onClick={() => navigate("/suppliers/" + s.id)}
                >
                  <td className="table-cell">
                    <p className="font-medium" style={{ color: "var(--text-primary)" }}>{s.legalName}</p>
                    {s.tradeName && (
                      <p className="text-xs" style={{ color: "var(--text-muted)" }}>{s.tradeName}</p>
                    )}
                  </td>
                  <td className="table-cell text-sm" style={{ color: "var(--text-secondary)" }}>
                    {s.cnpjFormatted}
                  </td>
                  <td className="table-cell hidden md:table-cell text-sm" style={{ color: "var(--text-secondary)" }}>
                    {s.city ? s.city + "/" + (s.state || "") : "-"}
                  </td>
                  <td className="table-cell hidden lg:table-cell text-sm" style={{ color: "var(--text-secondary)" }}>
                    {s.contactName || s.email || s.phone || "-"}
                  </td>
                  <td className="table-cell text-center">
                    {s.isActive ? (
                      <span className="badge-success">Ativo</span>
                    ) : (
                      <span className="badge-danger">Inativo</span>
                    )}
                  </td>
                  <td className="table-cell text-center">
                    <span className="badge-info">{s.totalEvaluations || 0}</span>
                  </td>
                  {canEdit && (
                    <td className="table-cell text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => openEdit(s)}
                          className="p-1.5 rounded-lg transition-colors"
                          style={{ color: "var(--text-secondary)" }}
                          title="Editar"
                        >
                          <FiEdit2 size={16} />
                        </button>
                        {isAdmin && (
                          <button
                            onClick={() => handleDelete(s.id, s.legalName)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                            title="Desativar"
                          >
                            <FiTrash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Paginacao */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            Pagina {page} de {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="btn-secondary flex items-center gap-1 text-sm py-1.5 px-3"
            >
              <FiChevronLeft size={16} /> Anterior
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="btn-secondary flex items-center gap-1 text-sm py-1.5 px-3"
            >
              Proximo <FiChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Modal Criar/Editar */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content max-w-2xl" onClick={(e) => e.stopPropagation()}>
            {/* Header do modal */}
            <div className="flex items-center justify-between px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}>
              <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {modalMode === "create" ? "Novo Fornecedor" : "Editar Fornecedor"}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1 rounded-lg" style={{ color: "var(--text-muted)" }}>
                <FiX size={20} />
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-4 space-y-4">
              {/* CNPJ + Busca */}
              {modalMode === "create" && (
                <div>
                  <label className="label-field">CNPJ *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formData.cnpj || ""}
                      onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                      className="input-field flex-1"
                      placeholder="00.000.000/0000-00"
                      maxLength={18}
                    />
                    <button
                      onClick={handleCnpjLookup}
                      disabled={cnpjLooking}
                      className="btn-primary flex items-center gap-2 whitespace-nowrap"
                    >
                      {cnpjLooking ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <FiSearch size={16} />
                      )}
                      Buscar
                    </button>
                  </div>
                  <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                    Busca automatica na base global + 5 APIs
                  </p>
                </div>
              )}

              {/* Campos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="label-field">Razao Social *</label>
                  <input
                    type="text"
                    value={formData.legalName || ""}
                    onChange={(e) => setFormData({ ...formData, legalName: e.target.value })}
                    className="input-field"
                    placeholder="Razao social da empresa"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="label-field">Nome Fantasia</label>
                  <input
                    type="text"
                    value={formData.tradeName || ""}
                    onChange={(e) => setFormData({ ...formData, tradeName: e.target.value })}
                    className="input-field"
                    placeholder="Nome fantasia"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="label-field">Endereco</label>
                  <input
                    type="text"
                    value={formData.address || ""}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Cidade</label>
                  <input
                    type="text"
                    value={formData.city || ""}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">UF</label>
                  <select
                    value={formData.state || ""}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="select-field"
                  >
                    <option value="">Selecione</option>
                    {["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"].map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-field">Telefone</label>
                  <input
                    type="text"
                    value={formData.phone || ""}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Email</label>
                  <input
                    type="email"
                    value={formData.email || ""}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Contato (nome)</label>
                  <input
                    type="text"
                    value={formData.contactName || ""}
                    onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">CEP</label>
                  <input
                    type="text"
                    value={formData.zipCode || ""}
                    onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            {/* Footer do modal */}
            <div
              className="flex items-center justify-end gap-3 px-6 py-4"
              style={{ borderTop: "1px solid var(--border-color)" }}
            >
              <button onClick={() => setShowModal(false)} className="btn-secondary">
                Cancelar
              </button>
              <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <FiCheckCircle size={16} />
                )}
                {modalMode === "create" ? "Criar Fornecedor" : "Salvar Alteracoes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SuppliersPage;
