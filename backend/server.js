const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet'); // ✅ SEGURO: Headers de seguridad
const scrapeRoutes = require('./routes/scrape');
const aiRoutes = require('./routes/ai');
const { generalLimiter } = require('./middleware/rateLimiter'); // ✅ SEGURO: Rate limiting

const app = express();
const PORT = process.env.PORT || 3001;
const NODE_ENV = process.env.NODE_ENV || 'development';

// ✅ SEGURO: Headers de seguridad (aplicar PRIMERO)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"], // 'unsafe-inline' necesario para frontend inline
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: NODE_ENV === 'production' ? [] : null // Solo en producción
    }
  },
  crossOriginEmbedderPolicy: false, // Deshabilitar para permitir scraping
  hsts: {
    maxAge: 31536000, // 1 año
    includeSubDomains: true,
    preload: NODE_ENV === 'production'
  }
}));

// ✅ SEGURO: Rate limiting general (aplicar ANTES de otras rutas)
app.use('/api/', generalLimiter);

// Middleware
app.use(cors());
app.use(express.json());

// API Routes (ANTES del static para evitar conflictos)
app.use('/api/scrape', scrapeRoutes);
app.use('/api/ai', aiRoutes);

// Servir archivos estáticos DESPUÉS de las rutas API
app.use(express.static(path.join(__dirname, '../frontend/public')));

// Servir frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/public/index.html'));
});

// Manejar rutas no encontradas en API
app.use('/api/*', (req, res) => {
  res.status(404).json({
    error: 'Ruta API no encontrada',
    path: req.path
  });
});

// Iniciar servidor
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Servidor iniciado en http://0.0.0.0:${PORT}`);
  console.log(`📱 Frontend disponible en http://localhost:${PORT}`);
  console.log(`🌍 Entorno: ${NODE_ENV}`);
  if (NODE_ENV === 'production') {
    console.log(`✅ Modo producción activado`);
  }
});

module.exports = app;

