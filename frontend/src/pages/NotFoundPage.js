import React from "react";
import { Link } from "react-router-dom";
import { FiAlertTriangle } from "react-icons/fi";

function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="text-center">
        <FiAlertTriangle size={64} className="text-warning mx-auto mb-4" />
        <h1 className="text-4xl font-bold text-gray-900 mb-2">404</h1>
        <p className="text-gray-500 mb-6">Pagina nao encontrada.</p>
        <Link to="/dashboard" className="btn-primary inline-flex">
          Voltar ao Dashboard
        </Link>
      </div>
    </div>
  );
}

export default NotFoundPage;