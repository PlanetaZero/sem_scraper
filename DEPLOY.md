# 🚀 Guía de Despliegue

## Opciones de Despliegue

### 1. Despliegue Local (Desarrollo)

```bash
# Instalar dependencias
npm install

# Iniciar servidor
npm start

# O con nodemon para desarrollo
npm install -g nodemon
nodemon backend/server.js
```

### 2. Despliegue con PM2 (Producción Recomendado)

PM2 es un gestor de procesos para Node.js que mantiene la aplicación corriendo.

```bash
# Instalar PM2 globalmente
npm install -g pm2

# Iniciar aplicación
pm2 start ecosystem.config.js --env production

# Ver estado
pm2 status

# Ver logs
pm2 logs scraper-web

# Reiniciar
pm2 restart scraper-web

# Detener
pm2 stop scraper-web

# Configurar inicio automático
pm2 startup
pm2 save
```

### 3. Despliegue con systemd (Linux)

Crear servicio systemd:

```bash
sudo nano /etc/systemd/system/scraper-web.service
```

Contenido:

```ini
[Unit]
Description=Scraper Web Application
After=network.target

[Service]
Type=simple
User=tu-usuario
WorkingDirectory=/ruta/a/sem_scraper
Environment=NODE_ENV=production
Environment=PORT=3001
ExecStart=/usr/bin/node /ruta/a/sem_scraper/backend/server.js
Restart=on-failure
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Activar servicio:

```bash
sudo systemctl daemon-reload
sudo systemctl enable scraper-web
sudo systemctl start scraper-web
sudo systemctl status scraper-web
```

### 4. Despliegue en Docker

Crear `Dockerfile`:

```dockerfile
FROM node:18-slim

# Instalar dependencias del sistema para Puppeteer
RUN apt-get update && apt-get install -y \
    chromium \
    fonts-liberation \
    libappindicator3-1 \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libx11-xcb1 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxrandr2 \
    xdg-utils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copiar archivos de dependencias
COPY package*.json ./

# Instalar dependencias
RUN npm ci --only=production

# Copiar código
COPY . .

# Crear directorio de logs
RUN mkdir -p logs output

# Variables de entorno
ENV NODE_ENV=production
ENV PORT=3001
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

# Exponer puerto
EXPOSE 3001

# Iniciar aplicación
CMD ["node", "backend/server.js"]
```

Crear `docker-compose.yml`:

```yaml
version: '3.8'

services:
  scraper-web:
    build: .
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - PORT=3001
      - ALLOWED_DOMAINS=
      - MAX_CONCURRENT_SCRAPES=1
    volumes:
      - ./output:/app/output
      - ./logs:/app/logs
    restart: unless-stopped
```

Construir y ejecutar:

```bash
docker-compose up -d
```

### 5. Despliegue en VPS (DigitalOcean, AWS, etc.)

#### Preparación del servidor:

```bash
# Actualizar sistema
sudo apt update && sudo apt upgrade -y

# Instalar Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Instalar PM2
sudo npm install -g pm2

# Clonar o subir proyecto
cd /opt
git clone tu-repo scraper-web
cd scraper-web

# Instalar dependencias
npm install --production

# Configurar variables de entorno
cp .env.example .env
nano .env
```

#### Configurar firewall:

```bash
# Permitir puerto 3001
sudo ufw allow 3001/tcp
```

#### Iniciar con PM2:

```bash
pm2 start ecosystem.config.js --env production
pm2 startup
pm2 save
```

#### Configurar Nginx como reverse proxy (opcional):

```nginx
server {
    listen 80;
    server_name tu-dominio.com;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 6. Despliegue en Railway / Render / Heroku

#### Railway:

1. Conectar repositorio
2. Configurar variables de entorno:
   - `PORT` (Railway lo asigna automáticamente)
   - `ALLOWED_DOMAINS`
   - `MAX_CONCURRENT_SCRAPES`
3. Deploy automático

#### Render:

1. Crear nuevo Web Service
2. Conectar repositorio
3. Configurar:
   - Build Command: `npm install`
   - Start Command: `node backend/server.js`
   - Environment: `NODE_ENV=production`
4. Agregar variables de entorno

## Variables de Entorno

Crear archivo `.env`:

```bash
PORT=3001
NODE_ENV=production
ALLOWED_DOMAINS=https://ejemplo.com,https://otro.com
MAX_CONCURRENT_SCRAPES=1
```

## Verificación Post-Despliegue

```bash
# Verificar que el servidor responde
curl http://localhost:3001

# Verificar logs
pm2 logs scraper-web

# Verificar estado
pm2 status
```

## Troubleshooting

### Error: Chromium no encontrado

```bash
# Instalar Chromium del sistema
sudo apt-get install -y chromium-browser

# O configurar variable de entorno
export PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium
```

### Error: Permisos en output/

```bash
chmod -R 755 output/
```

### Error: Puerto en uso

```bash
# Cambiar puerto en .env o ecosystem.config.js
PORT=3002
```

## Seguridad en Producción

1. **Configurar whitelist de dominios**:
   ```bash
   ALLOWED_DOMAINS=https://tu-dominio.com
   ```

2. **Usar HTTPS** (con Nginx/Let's Encrypt)

3. **Limitar acceso** (firewall, IP whitelist)

4. **Monitoreo** (PM2 monit, logs)

5. **Backups** del directorio `output/`

## Monitoreo

```bash
# PM2 Monitoring
pm2 monit

# Ver uso de recursos
pm2 list
```

