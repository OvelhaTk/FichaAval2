// ============================================
// HOOK useApi - Requisicoes com cancelamento automatico
// Quando o usuario troca de pagina, cancela chamadas pendentes.
// Evita memory leaks e erros de "state update on unmounted component".
// ============================================

import { useState, useEffect, useRef, useCallback } from "react";
import api from "../api/axios";
import toast from "react-hot-toast";

/**
 * Hook para fazer requisicoes API com:
 * - Cancelamento automatico ao desmontar
 * - Loading state
 * - Error handling
 * - Debounce embutido
 *
 * Uso:
 * const { data, loading, error, execute } = useApi();
 * execute(() => api.get("/suppliers"));
 */
export function useApi() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const abortControllerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Cancelar requisicao pendente ao desmontar
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const execute = useCallback(async (apiCall, options = {}) => {
    const { showError = true, showSuccess = false, successMessage = "" } = options;

    // Cancelar requisicao anterior
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Criar novo controller
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const response = await apiCall(controller.signal);

      // Verificar se o componente ainda esta montado
      if (!mountedRef.current) return null;

      const result = response.data;
      setData(result);

      if (showSuccess && successMessage) {
        toast.success(successMessage);
      }

      return result;
    } catch (err) {
      // Ignorar erros de cancelamento
      if (err.name === "AbortError" || err.code === "ERR_CANCELED") {
        return null;
      }

      if (!mountedRef.current) return null;

      const message = err.response?.data?.message || "Erro na requisicao.";
      setError(message);

      if (showError) {
        toast.error(message);
      }

      return null;
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setLoading(false);
  }, []);

  return { data, loading, error, execute, reset };
}

/**
 * Hook para fazer fetch com debounce (busca com digitacao)
 * Espera o usuario parar de digitar antes de fazer a requisicao
 */
export function useDebouncedCallback(callback, delay = 300) {
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return useCallback((...args) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => callback(...args), delay);
  }, [callback, delay]);
}

export default useApi;