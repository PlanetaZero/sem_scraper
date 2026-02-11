/**
 * Rutas para funcionalidades de IA
 * Endpoints para verificar estado y configurar IA
 */

const express = require('express');
const router = express.Router();
const AIAdvisor = require('../ai/aiAdvisor');

/**
 * GET /api/ai/status
 * Verifica si la IA está disponible
 */
router.get('/status', (req, res) => {
  const advisor = new AIAdvisor();
  
  res.json({
    available: advisor.isAvailable(),
    provider: advisor.provider,
    enabled: process.env.AI_ENABLED !== 'false'
  });
});

/**
 * POST /api/ai/analyze
 * Analiza una URL y recomienda estrategia (sin ejecutar scraping)
 */
router.post('/analyze', async (req, res) => {
  try {
    const { url, html } = req.body;

    if (!url) {
      return res.status(400).json({
        error: 'Se requiere URL'
      });
    }

    const advisor = new AIAdvisor();

    if (!advisor.isAvailable()) {
      return res.status(503).json({
        error: 'IA no disponible. Configura OPENAI_API_KEY en .env',
        fallback: advisor.basicTechnologyDetection(html)
      });
    }

    const analysis = await advisor.recommendStrategy({
      url,
      html,
      previousAttempts: []
    });

    res.json({
      success: true,
      recommendation: analysis,
      aiEnhanced: analysis.aiEnhanced || false
    });

  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;

