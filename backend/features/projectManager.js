/**
 * GESTIÓN DE PROYECTOS E HISTÓRICO
 * Gestiona proyectos de scraping con histórico
 * Permite reanudar, comparar, exportar proyectos
 */

const path = require('path');
const fs = require('fs').promises;

class ProjectManager {
  constructor(baseDir = null) {
    this.baseDir = baseDir || path.join(process.cwd(), 'output');
    this.projectsDir = path.join(this.baseDir, '.projects');
  }

  /**
   * Inicializa directorio de proyectos
   */
  async initialize() {
    await fs.mkdir(this.projectsDir, { recursive: true });
  }

  /**
   * Crea o actualiza un proyecto
   */
  async saveProject(projectName, metadata) {
    await this.initialize();

    const projectFile = path.join(this.projectsDir, `${projectName}.json`);
    
    let project = {
      name: projectName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      runs: [],
      ...metadata
    };

    // Cargar proyecto existente si existe
    try {
      const existing = await fs.readFile(projectFile, 'utf-8');
      const existingProject = JSON.parse(existing);
      project = {
        ...existingProject,
        ...metadata,
        updatedAt: new Date().toISOString()
      };
    } catch {
      // Proyecto nuevo
    }

    await fs.writeFile(projectFile, JSON.stringify(project, null, 2), 'utf-8');

    return project;
  }

  /**
   * Registra una ejecución de scraping
   */
  async recordRun(projectName, runData) {
    await this.initialize();

    const projectFile = path.join(this.projectsDir, `${projectName}.json`);
    
    let project = { name: projectName, runs: [] };

    try {
      const existing = await fs.readFile(projectFile, 'utf-8');
      project = JSON.parse(existing);
    } catch {
      // Proyecto nuevo
    }

    const run = {
      id: `run-${Date.now()}`,
      timestamp: new Date().toISOString(),
      ...runData
    };

    project.runs = project.runs || [];
    project.runs.push(run);
    project.updatedAt = new Date().toISOString();

    // Mantener solo últimas 50 ejecuciones
    if (project.runs.length > 50) {
      project.runs = project.runs.slice(-50);
    }

    await fs.writeFile(projectFile, JSON.stringify(project, null, 2), 'utf-8');

    return run;
  }

  /**
   * Obtiene historial de un proyecto
   */
  async getProjectHistory(projectName) {
    try {
      const projectFile = path.join(this.projectsDir, `${projectName}.json`);
      const content = await fs.readFile(projectFile, 'utf-8');
      const project = JSON.parse(content);
      return project.runs || [];
    } catch {
      return [];
    }
  }

  /**
   * Lista todos los proyectos
   */
  async listProjects() {
    await this.initialize();

    try {
      const files = await fs.readdir(this.projectsDir);
      const projects = [];

      for (const file of files) {
        if (file.endsWith('.json')) {
          try {
            const content = await fs.readFile(
              path.join(this.projectsDir, file),
              'utf-8'
            );
            const project = JSON.parse(content);
            projects.push({
              name: project.name,
              createdAt: project.createdAt,
              updatedAt: project.updatedAt,
              runCount: (project.runs || []).length
            });
          } catch {
            // Ignorar archivos corruptos
          }
        }
      }

      return projects.sort((a, b) => 
        new Date(b.updatedAt) - new Date(a.updatedAt)
      );
    } catch {
      return [];
    }
  }

  /**
   * Obtiene estadísticas de un proyecto
   */
  async getProjectStats(projectName) {
    const history = await this.getProjectHistory(projectName);

    if (history.length === 0) {
      return null;
    }

    const stats = {
      totalRuns: history.length,
      totalPages: history.reduce((sum, run) => sum + (run.totalPages || 0), 0),
      lastRun: history[history.length - 1],
      averagePages: 0,
      successRate: 0
    };

    if (history.length > 0) {
      stats.averagePages = stats.totalPages / history.length;
      const successful = history.filter(run => run.success !== false).length;
      stats.successRate = (successful / history.length) * 100;
    }

    return stats;
  }
}

module.exports = ProjectManager;

