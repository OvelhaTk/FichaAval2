// ============================================
// APP PRINCIPAL - ROTEAMENTO
// Define todas as paginas e protecao de rotas.
// ============================================

import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";

// Layout
import MainLayout from "./layouts/MainLayout";

// Paginas carregadas sob demanda (code splitting)
const LoginPage = lazy(() => import("./pages/LoginPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const SuppliersPage = lazy(() => import("./pages/SuppliersPage"));
const SupplierDetailPage = lazy(() => import("./pages/SupplierDetailPage"));
const EvaluationsPage = lazy(() => import("./pages/EvaluationsPage"));
const EvaluationDetailPage = lazy(() => import("./pages/EvaluationDetailPage"));
const NewEvaluationPage = lazy(() => import("./pages/NewEvaluationPage"));
const UsersPage = lazy(() => import("./pages/UsersPage"));
const FormsPage = lazy(() => import("./pages/FormsPage"));
const FormBuilderPage = lazy(() => import("./pages/FormBuilderPage"));
const ReportsPage = lazy(() => import("./pages/ReportsPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

// Loading spinner para Suspense
function PageLoader() {
  return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="mt-4 text-gray-500 text-sm">Carregando...</p>
      </div>
    </div>
  );
}

// Protecao de rota (redireciona para login se nao autenticado)
function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function App() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return <PageLoader />;

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Rota publica */}
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage />}
        />

        {/* Rotas protegidas (dentro do layout principal) */}
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/suppliers" element={<SuppliersPage />} />
          <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
          <Route path="/evaluations" element={<EvaluationsPage />} />
          <Route path="/evaluations/new" element={<NewEvaluationPage />} />
          <Route path="/evaluations/:id" element={<EvaluationDetailPage />} />
          <Route path="/profile" element={<ProfilePage />} />

          {/* Rotas de Admin */}
          <Route path="/users" element={
            <ProtectedRoute allowedRoles={["ADMIN"]}><UsersPage /></ProtectedRoute>
          } />
          <Route path="/forms" element={
            <ProtectedRoute allowedRoles={["ADMIN"]}><FormsPage /></ProtectedRoute>
          } />
          <Route path="/forms/:id" element={
            <ProtectedRoute allowedRoles={["ADMIN"]}><FormBuilderPage /></ProtectedRoute>
          } />
          <Route path="/reports" element={
            <ProtectedRoute allowedRoles={["ADMIN"]}><ReportsPage /></ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute allowedRoles={["ADMIN"]}><AdminPage /></ProtectedRoute>
          } />
        </Route>

        {/* Redirecionar raiz */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default App;