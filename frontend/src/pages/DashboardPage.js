// ============================================
// DASHBOARD EXECUTIVO - Pagina Principal
// Cards de resumo + graficos + alertas
// ============================================

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiTruck, FiClipboard, FiAlertTriangle, FiTrendingUp,
  FiPlusCircle, FiChevronRight, FiActivity, FiCheckCircle,
  FiClock, FiXCircle, FiBarChart2, FiShield,
} from "react-icons/fi";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";

const COLORS = ["#16A34A", "#CA8A04", "#DC2626", "#3B82F6", "#8B5CF6", "#EC4899"];

const classLabels = {
  CONFORMING: "Conforme",
  CONFORMING_WITH_RESERVATIONS: "Com Ressalvas",
  NON_CONFORMING: "Nao Conforme",
};

const classColors = {
  CONFORMING: "#16A34A",
  CONFORMING_WITH_RESERVATIONS: "#CA8A04",
  NON_CONFORMING: "#DC2626",
};

function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [topSuppliers, setTopSuppliers] = useState([]);
  const [classifications, setClassifications] = useState([]);
  const [scoreEvolution, setScoreEvolution] = useState([]);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    let cancelled = false;
    loadDashboard(cancelled);
    return () => { cancelled = true; };
  }, []);

  async function loadDashboard(cancelled) {
    setLoading(true);
    try {
      const [overviewRes, topRes, classRes, evolutionRes, alertsRes] = await Promise.all([
        api.get("/dashboard/overview"),
        api.get("/dashboard/top-suppliers?limit=5"),
        api.get("/dashboard/classifications"),
        api.get("/dashboard/score-evolution?months=6"),
        api.get("/dashboard/risk-alerts"),
      ]);

      if (cancelled) return;
      if (cancelled) return;
      setOverview(overviewRes.data?.data || null);
      setTopSuppliers(topRes.data?.data || []);
      setClassifications(classRes.data?.data || []);
      setScoreEvolution(evolutionRes.data?.data || []);
      setAlerts(alertsRes.data?.data || []);
    } catch (error) {
      toast.error("Erro ao carregar dashboard.");
    }
    setLoading(false);
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card">
              <div className="skeleton h-4 w-24 mb-3"></div>
              <div className="skeleton h-8 w-16"></div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card"><div className="skeleton h-64"></div></div>
          <div className="card"><div className="skeleton h-64"></div></div>
        </div>
      </div>
    );
  }

  const pieData = classifications.map((c) => ({
    name: classLabels[c.classification] || c.classification,
    value: c.count,
    color: classColors[c.classification] || "#6B7280",
  }));

  return (
    <div className="space-y-6">
      {/* Saudacao */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">
            Ola, {user?.fullName?.split(" ")[0] || "Usuario"}! 👋
          </h1>
          <p className="page-subtitle">
            Aqui esta o resumo do seu sistema de avaliacoes.
          </p>
        </div>
        <button
          onClick={() => navigate("/evaluations/new")}
          className="btn-primary flex items-center gap-2 hidden sm:flex"
        >
          <FiPlusCircle size={18} />
          Nova Avaliacao
        </button>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={FiTruck}
          label="Fornecedores Ativos"
          value={overview?.activeSuppliers || 0}
          color="#3B82F6"
          onClick={() => navigate("/suppliers")}
        />
        <StatCard
          icon={FiClipboard}
          label="Total de Registros"
          value={overview?.totalRecords || 0}
          color="#8B5CF6"
          onClick={() => navigate("/evaluations")}
        />
        <StatCard
          icon={FiClock}
          label="Pendentes"
          value={overview?.pendingRecords || 0}
          color="#CA8A04"
          onClick={() => navigate("/evaluations?view=pending")}
        />
        <StatCard
          icon={FiCheckCircle}
          label="Concluidos"
          value={overview?.completedRecords || 0}
          color="#16A34A"
          onClick={() => navigate("/evaluations?view=completed")}
        />
      </div>

      {/* Alertas de Risco */}
      {alerts.length > 0 && (
        <div className="card-compact border-l-4" style={{ borderLeftColor: "#DC2626" }}>
          <div className="flex items-center gap-2 mb-3">
            <FiAlertTriangle className="text-danger" size={20} />
            <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Alertas de Risco ({alerts.length})
            </h3>
          </div>
          <div className="space-y-2">
            {alerts.map((alert, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3 text-sm p-2 rounded-lg"
                style={{ backgroundColor: "var(--bg-hover)" }}
              >
                <span className={`badge-${alert.severity === "CRITICAL" ? "danger" : alert.severity === "HIGH" ? "warning" : "info"}`}>
                  {alert.severity}
                </span>
                <span style={{ color: "var(--text-primary)" }}>{alert.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Graficos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Evolucao de Notas */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <FiTrendingUp size={20} style={{ color: "var(--color-primary)" }} />
            <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Evolucao de Notas (6 meses)
            </h3>
          </div>
          {scoreEvolution.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={scoreEvolution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                <XAxis dataKey="period" fontSize={12} stroke="var(--text-muted)" />
                <YAxis domain={[0, 5]} fontSize={12} stroke="var(--text-muted)" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "8px",
                    color: "var(--text-primary)",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="averageScore"
                  stroke="var(--color-primary)"
                  strokeWidth={3}
                  dot={{ fill: "var(--color-primary)", strokeWidth: 2, r: 5 }}
                  name="Nota Media"
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={FiBarChart2} message="Nenhum dado de evolucao disponivel." />
          )}
        </div>

        {/* Classificacoes (Pizza) */}
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <FiShield size={20} style={{ color: "var(--color-primary)" }} />
            <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Classificacoes Finais
            </h3>
          </div>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={3}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "8px",
                    color: "var(--text-primary)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState icon={FiShield} message="Nenhuma classificacao disponivel." />
          )}
        </div>
      </div>

      {/* Top Fornecedores */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FiTruck size={20} style={{ color: "var(--color-primary)" }} />
            <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Fornecedores Mais Avaliados
            </h3>
          </div>
          <button
            onClick={() => navigate("/suppliers")}
            className="btn-ghost text-xs flex items-center gap-1"
          >
            Ver todos <FiChevronRight size={14} />
          </button>
        </div>
        {topSuppliers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Fornecedor</th>
                  <th className="table-header">CNPJ</th>
                  <th className="table-header text-center">Avaliacoes</th>
                  <th className="table-header text-center">Media</th>
                </tr>
              </thead>
              <tbody>
                {topSuppliers.map((s, idx) => (
                  <tr key={idx} className="table-row-hover cursor-pointer" onClick={() => navigate(`/suppliers/${s.supplierId}`)}>
                    <td className="table-cell font-medium">{s.legalName}</td>
                    <td className="table-cell text-sm" style={{ color: "var(--text-secondary)" }}>{s.cnpjFormatted}</td>
                    <td className="table-cell text-center">
                      <span className="badge-info">{s.evaluationCount}</span>
                    </td>
                    <td className="table-cell text-center">
                      <ScoreBadge score={s.averageScore} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={FiTruck} message="Nenhum fornecedor avaliado ainda." />
        )}
      </div>

      {/* Acoes Rapidas (mobile) */}
      <div className="sm:hidden">
        <button
          onClick={() => navigate("/evaluations/new")}
          className="btn-primary w-full flex items-center justify-center gap-2 py-3"
        >
          <FiPlusCircle size={18} />
          Nova Avaliacao
        </button>
      </div>
    </div>
  );
}

// ============================================
// COMPONENTES AUXILIARES
// ============================================

function StatCard({ icon: Icon, label, value, color, onClick }) {
  return (
    <div className="card cursor-pointer hover:scale-[1.02] transition-transform" onClick={onClick}>
      <div className="flex items-center gap-4">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center"
          style={{ backgroundColor: color + "15", color: color }}
        >
          <Icon size={24} />
        </div>
        <div>
          <p className="stat-value">{value}</p>
          <p className="stat-label">{label}</p>
        </div>
      </div>
    </div>
  );
}

function ScoreBadge({ score }) {
  if (!score && score !== 0) return <span style={{ color: "var(--text-muted)" }}>-</span>;
  const num = parseFloat(score);
  let className = "badge-success";
  if (num < 2.5) className = "badge-danger";
  else if (num < 3.5) className = "badge-warning";
  return <span className={className}>{num.toFixed(1)}</span>;
}

function EmptyState({ icon: Icon, message }) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <Icon size={40} style={{ color: "var(--text-muted)" }} />
      <p className="mt-3 text-sm" style={{ color: "var(--text-muted)" }}>{message}</p>
    </div>
  );
}

export default DashboardPage;