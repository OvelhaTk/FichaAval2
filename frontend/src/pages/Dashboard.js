import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend 
} from 'recharts';
import { Clock, CheckCircle, AlertTriangle, FileText, TrendingUp } from 'lucide-react';

const Dashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        // Busca métricas gerais e dados do gráfico em paralelo
        const [resMetrics, resChart] = await Promise.all([
          api.get('/dashboard/metrics'),
          api.get('/dashboard/volume-by-department')
        ]);
        
        setMetrics(resMetrics.data);
        setChartData(resChart.data);
        setLoading(false);
      } catch (error) {
        console.error("Erro ao carregar dashboard:", error);
        setLoading(false);
      }
    };
    loadDashboardData();
  }, []);

  if (loading) return <div className="p-10 text-center text-gray-500">A processar indicadores...</div>;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <TrendingUp className="text-blue-600" /> Dashboard de Gestão
        </h1>
        <span className="text-sm text-gray-500 bg-white px-3 py-1 rounded-full border shadow-sm">
          Dados em tempo real (Multi-Tenant)
        </span>
      </div>

      {/* Cards de Métricas Rápidas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <StatCard 
          title="Pendentes" 
          value={metrics?.stats.pending} 
          icon={<Clock className="text-orange-500" />} 
          color="border-orange-500" 
        />
        <StatCard 
          title="Aprovados" 
          value={metrics?.stats.approved} 
          icon={<CheckCircle className="text-green-500" />} 
          color="border-green-500" 
        />
        <StatCard 
          title="Rejeitados" 
          value={metrics?.stats.rejected} 
          icon={<AlertTriangle className="text-red-500" />} 
          color="border-red-500" 
        />
        <StatCard 
          title="Total Ativos" 
          value={metrics?.stats.pending + metrics?.stats.approved} 
          icon={<FileText className="text-blue-500" />} 
          color="border-blue-500" 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Gráfico de Barras: Volume por Departamento */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="font-bold text-gray-700 mb-6">Volume por Departamento</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico de Pizza: Distribuição de Status */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
          <h3 className="font-bold text-gray-700 mb-6">Distribuição de Status</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: 'Pendentes', value: metrics?.stats.pending },
                    { name: 'Aprovados', value: metrics?.stats.approved },
                    { name: 'Rejeitados', value: metrics?.stats.rejected },
                  ]}
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

// Sub-componente para os Cards
const StatCard = ({ title, value, icon, color }) => (
  <div className={`bg-white p-5 rounded-xl border-l-4 shadow-sm ${color}`}>
    <div className="flex justify-between items-center">
      <div>
        <p className="text-sm font-medium text-gray-500 uppercase">{title}</p>
        <p className="text-2xl font-bold text-gray-900">{value || 0}</p>
      </div>
      <div className="p-3 bg-gray-50 rounded-lg">{icon}</div>
    </div>
  </div>
);

export default Dashboard;