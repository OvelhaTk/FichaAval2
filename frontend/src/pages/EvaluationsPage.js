import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiClipboard, FiSearch, FiPlus, FiFilter, FiChevronLeft,
  FiChevronRight, FiEye, FiClock, FiCheckCircle, FiXCircle,
  FiAlertTriangle, FiDownload, FiCalendar, FiTruck, FiCopy,
} from "react-icons/fi";

var statusConfig = {
  NEW: { label: "Novo", badge: "badge-info", icon: FiClock },
  EVALUATED_SUPPLIES: { label: "Avaliado Suprimentos", badge: "badge-info", icon: FiClipboard },
  EVALUATED_PURCHASING: { label: "Avaliado Compras", badge: "badge-warning", icon: FiClipboard },
  EVALUATED_FINANCE: { label: "Avaliado Financeiro", badge: "badge-warning", icon: FiClipboard },
  COMPLETED: { label: "Concluido", badge: "badge-success", icon: FiCheckCircle },
  CANCELLED: { label: "Cancelado", badge: "badge-danger", icon: FiXCircle },
};

var classConfig = {
  CONFORMING: { label: "Conforme", color: "#16A34A", badge: "badge-success" },
  CONFORMING_WITH_RESERVATIONS: { label: "Com Ressalvas", color: "#CA8A04", badge: "badge-warning" },
  NON_CONFORMING: { label: "Nao Conforme", color: "#DC2626", badge: "badge-danger" },
};

function formatDate(dateStr) {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString("pt-BR");
}

function isDuplicated(record) {
  return record.contractReference && record.contractReference.indexOf("[DUPLICADA]") !== -1;
}

function EvaluationsPage() {
  var navigate = useNavigate();
  var [searchParams] = useSearchParams();
  var { user, isAdmin, isSupplies } = useAuth();
  var canCreate = isAdmin || isSupplies;

  var [records, setRecords] = useState([]);
  var [loading, setLoading] = useState(true);
  var [page, setPage] = useState(1);
  var [totalPages, setTotalPages] = useState(1);
  var [total, setTotal] = useState(0);
  var [search, setSearch] = useState("");
  var [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  var [viewFilter, setViewFilter] = useState(searchParams.get("view") || "");
  var abortRef = useRef(null);

  var loadRecords = useCallback(async function() {
    if (abortRef.current) abortRef.current.abort();
    var controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      var params = new URLSearchParams({ page: page, limit: 15 });
      if (search) params.append("search", search);
      if (statusFilter) params.append("status", statusFilter);
      if (viewFilter) params.append("view", viewFilter);

      var res = await api.get("/evaluations?" + params.toString(), { signal: controller.signal });
      var data = res.data && res.data.data ? res.data.data : {};
      setRecords(data.data || []);
      setTotalPages(data.totalPages || 1);
      setTotal(data.total || 0);
    } catch (error) {
      if (error.code !== "ERR_CANCELED") {
        toast.error("Erro ao carregar avaliacoes.");
      }
    }
    setLoading(false);
  }, [page, search, statusFilter, viewFilter]);

  useEffect(function() {
    loadRecords();
    return function() { if (abortRef.current) abortRef.current.abort(); };
  }, [loadRecords]);

  useEffect(function() {
    var timer = setTimeout(function() { setPage(1); }, 300);
    return function() { clearTimeout(timer); };
  }, [search, statusFilter, viewFilter]);

  function getPendingLabel() {
    if (!user) return "Pendentes";
    switch (user.role) {
      case "SUPPLIES": return "Pendentes (Suprimentos)";
      case "PURCHASING": return "Pendentes (Compras)";
      case "FINANCE": return "Pendentes (Financeiro)";
      default: return "Todos Pendentes";
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="page-title flex items-center gap-3">
            <FiClipboard size={28} style={{ color: "var(--color-primary)" }} />
            Avaliacoes
          </h1>
          <p className="page-subtitle">{total} registro(s) encontrado(s)</p>
        </div>
        {canCreate && (
          <button onClick={function() { navigate("/evaluations/new"); }} className="btn-primary flex items-center gap-2">
            <FiPlus size={18} /> Nova Avaliacao
          </button>
        )}
      </div>

      {/* Filtros Rapidos */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={function() { setViewFilter(""); setStatusFilter(""); }}
          className={viewFilter === "" && statusFilter === "" ? "btn-primary text-sm py-1.5" : "btn-secondary text-sm py-1.5"}
        >Todos</button>
        <button
          onClick={function() { setViewFilter("pending"); setStatusFilter(""); }}
          className={viewFilter === "pending" ? "btn-primary text-sm py-1.5" : "btn-secondary text-sm py-1.5"}
        ><FiClock size={14} className="inline mr-1" />{getPendingLabel()}</button>
        <button
          onClick={function() { setViewFilter("completed"); setStatusFilter(""); }}
          className={viewFilter === "completed" ? "btn-primary text-sm py-1.5" : "btn-secondary text-sm py-1.5"}
        ><FiCheckCircle size={14} className="inline mr-1" />Concluidos</button>
      </div>

      {/* Busca + Filtro */}
      <div className="card-compact">
        <div className="flex flex-wrap gap-3">
          <div className="flex-1 min-w-[200px] relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} size={18} />
            <input type="text" value={search} onChange={function(e) { setSearch(e.target.value); }} className="input-field pl-10" placeholder="Buscar por NF, fornecedor, CNPJ..." />
          </div>
          <select value={statusFilter} onChange={function(e) { setStatusFilter(e.target.value); setViewFilter(""); }} className="select-field w-auto min-w-[180px]">
            <option value="">Todos os status</option>
            <option value="NEW">Novo</option>
            <option value="EVALUATED_SUPPLIES">Avaliado Suprimentos</option>
            <option value="EVALUATED_PURCHASING">Avaliado Compras</option>
            <option value="COMPLETED">Concluido</option>
            <option value="CANCELLED">Cancelado</option>
          </select>
        </div>
      </div>

      {/* Lista */}
      {loading ? (
        <div className="card text-center py-16">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4" style={{ color: "var(--text-muted)" }}>Carregando...</p>
        </div>
      ) : records.length === 0 ? (
        <div className="card text-center py-16">
          <FiClipboard size={48} style={{ color: "var(--text-muted)" }} className="mx-auto mb-4" />
          <p style={{ color: "var(--text-muted)" }}>Nenhuma avaliacao encontrada.</p>
          {canCreate && (
            <button onClick={function() { navigate("/evaluations/new"); }} className="btn-primary mt-4 inline-flex items-center gap-2">
              <FiPlus size={16} /> Criar primeira avaliacao
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {records.map(function(record) {
            var sc = statusConfig[record.status] || statusConfig.NEW;
            var cc = record.finalClassification ? classConfig[record.finalClassification] : null;
            var dup = isDuplicated(record);

            return (
              <div
                key={record.id}
                className="card cursor-pointer hover:scale-[1.01] transition-transform"
                onClick={function() { navigate("/evaluations/" + record.id); }}
                style={dup ? { borderLeft: "4px solid #CA8A04" } : {}}
              >
                {/* NF BEM GRANDE E DESTAQUE */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div
                      className="px-3 py-1.5 rounded-lg font-bold text-lg"
                      style={{ backgroundColor: "var(--color-primary)" + "15", color: "var(--color-primary)" }}
                    >
                      {record.invoiceNumber}
                    </div>
                    {dup && (
                      <span className="badge-warning flex items-center gap-1">
                        <FiCopy size={10} /> Duplicada
                      </span>
                    )}
                  </div>
                  <span className={sc.badge}>{sc.label}</span>
                </div>

                {/* Fornecedor */}
                <div className="flex items-center gap-2 mb-1">
                  <FiTruck size={14} style={{ color: "var(--text-muted)" }} />
                  <span className="font-medium text-sm" style={{ color: "var(--text-primary)" }}>
                    {record.supplier ? record.supplier.legalName : "N/A"}
                  </span>
                </div>

                {record.supplier && record.supplier.cnpjFormatted && (
                  <p className="text-xs ml-5 mb-2" style={{ color: "var(--text-muted)" }}>
                    {record.supplier.cnpjFormatted}
                  </p>
                )}

                {/* Info */}
                <div className="space-y-1 text-xs mt-2" style={{ color: "var(--text-secondary)" }}>
                  <div className="flex items-center gap-2">
                    <FiCalendar size={12} />
                    <span>Chegada: {formatDate(record.deliveryDate)}</span>
                    <span style={{ color: "var(--text-muted)" }}>|</span>
                    <span>Criado: {formatDate(record.createdAt)}</span>
                  </div>
                </div>

                {/* Classificacao Final */}
                {cc && (
                  <div className="mt-2">
                    <span className={cc.badge + " text-xs"}>{cc.label}</span>
                  </div>
                )}

                {/* Estagios */}
                <div className="flex items-center gap-1 mt-3 pt-3" style={{ borderTop: "1px solid var(--border-color)" }}>
                  <StageIndicator label="SUP" completed={record.stages && record.stages.supplies && record.stages.supplies.isComplete} />
                  <div className="w-4 h-0.5" style={{ backgroundColor: "var(--border-color)" }}></div>
                  <StageIndicator label="COM" completed={record.stages && record.stages.purchasing && record.stages.purchasing.isComplete} />
                  <div className="w-4 h-0.5" style={{ backgroundColor: "var(--border-color)" }}></div>
                  <StageIndicator label="FIN" completed={record.stages && record.stages.finance && record.stages.finance.isComplete} />

                  {/* Contadores no canto */}
                  <div className="ml-auto flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                    {record.counts && record.counts.comments > 0 && <span>{record.counts.comments} 💬</span>}
                    {record.counts && record.counts.incidents > 0 && <span className="text-red-500">{record.counts.incidents} ⚠️</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Paginacao */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>Pagina {page} de {totalPages}</p>
          <div className="flex gap-2">
            <button onClick={function() { setPage(function(p) { return Math.max(1, p - 1); }); }} disabled={page <= 1} className="btn-secondary flex items-center gap-1 text-sm py-1.5 px-3">
              <FiChevronLeft size={16} /> Anterior
            </button>
            <button onClick={function() { setPage(function(p) { return Math.min(totalPages, p + 1); }); }} disabled={page >= totalPages} className="btn-secondary flex items-center gap-1 text-sm py-1.5 px-3">
              Proximo <FiChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StageIndicator(props) {
  return (
    <div
      className="flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold"
      style={{
        backgroundColor: props.completed ? "var(--color-primary)" : "var(--bg-hover)",
        color: props.completed ? "#FFFFFF" : "var(--text-muted)",
      }}
      title={props.label + (props.completed ? " - Concluido" : " - Pendente")}
    >
      {props.label}
    </div>
  );
}

export default EvaluationsPage;