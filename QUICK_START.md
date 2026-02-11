# ⚡ Inicio Rápido

## Despliegue Local (1 minuto)

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor
npm start

# O usar el script
./start.sh
```

Abre tu navegador en: **http://localhost:3001**

## Despliegue con PM2 (Producción)

```bash
# Instalar PM2
npm install -g pm2

# Iniciar
npm run pm2:start

# Ver logs
npm run pm2:logs

# Ver estado
pm2 status
```

## Variables de Entorno

Crear archivo `.env`:

```bash
PORT=3001
NODE_ENV=production
ALLOWED_DOMAINS=https://ejemplo.com
MAX_CONCURRENT_SCRAPES=1
```

## Verificar que Funciona

```bash
# Verificar servidor
curl http://localhost:3001

# Debe responder con el HTML del frontend
```

## Uso

1. Abre http://localhost:3001
2. Configura tu scraping
3. Inicia el proceso
4. Descarga los resultados

¡Listo! 🎉

