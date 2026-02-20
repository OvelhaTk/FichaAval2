@echo off
title Iniciando Sistema de Avaliacao
echo ==========================================
echo    INICIANDO O SISTEMA LOCALMENTE
echo ==========================================
echo.

echo [1/2] Iniciando o Backend e atualizando o Banco (Seed)...
:: Abre uma nova janela, entra no backend, atualiza o banco, roda o seed e inicia o servidor
start "Backend" cmd /k "cd backend && npx prisma generate && node prisma/seed.js && npm run dev"

echo [2/2] Iniciando o Frontend (React)...
:: Abre uma segunda janela, entra no frontend e inicia a interface web
start "Frontend" cmd /k "cd frontend && npm start"

echo.
echo Tudo certo! Duas janelas pretas (terminais) foram abertas.
echo O navegador deve abrir automaticamente em alguns segundos.
echo.
pause