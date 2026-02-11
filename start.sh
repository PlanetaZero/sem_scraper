#!/bin/bash

# Script de inicio rápido para Scraper Web

echo "🔍 Iniciando Scraper Web..."

# Verificar Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js no está instalado. Por favor, instálalo primero."
    exit 1
fi

echo "✅ Node.js encontrado: $(node --version)"

# Verificar dependencias
if [ ! -d "node_modules" ]; then
    echo "📦 Instalando dependencias..."
    npm install
fi

# Crear directorios necesarios
mkdir -p output logs

# Cargar variables de entorno si existe .env
if [ -f .env ]; then
    echo "📝 Cargando variables de entorno desde .env"
    export $(cat .env | grep -v '^#' | xargs)
fi

# Iniciar servidor
echo "🚀 Iniciando servidor..."
NODE_ENV=${NODE_ENV:-development} node backend/server.js

