/**
 * Local Deployment Tracker
 * 
 * Local JSON-based deployment tracking system
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class LocalDeploymentTracker {
  constructor(configManager) {
    this.config = configManager;
    this.storageDir = './logs/deployments';
    this.currentDeploymentId = null;
    this.deploymentData = null;
  }

  /**
   * Initialize deployment tracking
   * @param {Object} deployData - Deployment data
   * @returns {Promise<string>} - Deployment ID
   */
  async initializeDeployment(deployData) {
    try {
      // Ensure storage directory exists
      await fs.mkdir(this.storageDir, { recursive: true });

      // Generate deployment ID
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      this.currentDeploymentId = `deploy-${deployData.environment}-${timestamp}`;

      // Create deployment data structure
      this.deploymentData = {
        id: this.currentDeploymentId,
        environment: deployData.environment,
        deployer: deployData.deployer,
        branch: deployData.branch,
        projectId: deployData.projectId,
        startTime: new Date().toISOString(),
        status: 'in_progress',
        actions: [],
        functions: {
          deployed: [],
          failed: [],
          skipped: []
        },
        options: {},
        errorOccurred: false,
        endTime: null,
        duration: null
      };

      // Save initial deployment data
      await this.saveDeploymentData();

      console.log(`Deployment tracking initialized with ID: ${this.currentDeploymentId}`);
      return this.currentDeploymentId;

    } catch (error) {
      console.error('Error initializing deployment tracking:', error);
      return null;
    }
  }

  /**
   * Log an action
   * @param {string} action - Action type
   * @param {Object} details - Action details
   */
  async logAction(action, details = {}) {
    if (!this.deploymentData) {
      console.warn('No active deployment to log action to');
      return;
    }

    const actionEntry = {
      timestamp: new Date().toISOString(),
      action,
      details
    };

    this.deploymentData.actions.push(actionEntry);
    await this.saveDeploymentData();
  }

  /**
   * Log an error
   * @param {string} message - Error message
   * @param {Object} details - Error details
   */
  async logError(message, details = {}) {
    if (!this.deploymentData) {
      console.warn('No active deployment to log error to');
      return;
    }

    const errorEntry = {
      timestamp: new Date().toISOString(),
      message,
      details
    };

    this.deploymentData.actions.push({
      timestamp: new Date().toISOString(),
      action: 'error',
      details: errorEntry
    });

    this.deploymentData.errorOccurred = true;
    await this.saveDeploymentData();
  }

  /**
   * Track function deployment
   * @param {string} name - Function name
   * @param {string} status - Deployment status
   * @param {Object} details - Function details
   */
  async trackFunction(name, status, details = {}) {
    if (!this.deploymentData) {
      console.warn('No active deployment to track function to');
      return;
    }

    const functionEntry = {
      name,
      status,
      timestamp: new Date().toISOString(),
      details
    };

    if (status === 'deployed') {
      this.deploymentData.functions.deployed.push(functionEntry);
    } else if (status === 'failed') {
      this.deploymentData.functions.failed.push(functionEntry);
    } else if (status === 'skipped') {
      this.deploymentData.functions.skipped.push(functionEntry);
    }

    await this.saveDeploymentData();
  }

  /**
   * Set deployment options
   * @param {Object} options - Deployment options
   */
  async setOptions(options) {
    if (!this.deploymentData) {
      console.warn('No active deployment to set options for');
      return;
    }

    this.deploymentData.options = { ...this.deploymentData.options, ...options };
    await this.saveDeploymentData();
  }

  /**
   * Finalize deployment
   * @param {boolean} success - Whether deployment was successful
   * @param {string} message - Final message
   */
  async finalizeDeployment(success, message) {
    if (!this.deploymentData) {
      console.warn('No active deployment to finalize');
      return;
    }

    const endTime = new Date();
    const startTime = new Date(this.deploymentData.startTime);
    const duration = endTime.getTime() - startTime.getTime();

    this.deploymentData.status = success ? 'completed' : 'failed';
    this.deploymentData.endTime = endTime.toISOString();
    this.deploymentData.duration = duration;
    this.deploymentData.finalMessage = message;

    await this.saveDeploymentData();

    // Reset current deployment
    this.currentDeploymentId = null;
    this.deploymentData = null;
  }

  /**
   * Save deployment data to file
   */
  async saveDeploymentData() {
    if (!this.deploymentData) return;

    const filepath = path.join(this.storageDir, `${this.currentDeploymentId}.json`);
    await fs.writeFile(filepath, JSON.stringify(this.deploymentData, null, 2));
  }

  /**
   * Get deployment by ID
   * @param {string} deploymentId - Deployment ID
   * @returns {Promise<Object|null>} - Deployment data
   */
  async getDeployment(deploymentId) {
    try {
      const filepath = path.join(this.storageDir, `${deploymentId}.json`);
      const data = await fs.readFile(filepath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      return null;
    }
  }

  /**
   * List all deployments
   * @param {Object} options - List options
   * @returns {Promise<Array>} - List of deployments
   */
  async listDeployments(options = {}) {
    try {
      const files = await fs.readdir(this.storageDir);
      const deployments = [];

      for (const file of files) {
        if (file.endsWith('.json')) {
          const deploymentId = file.replace('.json', '');
          const deployment = await this.getDeployment(deploymentId);
          
          if (deployment) {
            // Apply filters
            if (options.environment && deployment.environment !== options.environment) {
              continue;
            }
            if (options.status && deployment.status !== options.status) {
              continue;
            }
            if (options.limit && deployments.length >= options.limit) {
              break;
            }

            deployments.push(deployment);
          }
        }
      }

      // Sort by start time (newest first)
      deployments.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));

      return deployments;

    } catch (error) {
      console.error('Error listing deployments:', error);
      return [];
    }
  }

  /**
   * Get deployment statistics
   * @returns {Promise<Object>} - Deployment statistics
   */
  async getStatistics() {
    try {
      const deployments = await this.listDeployments();
      
      const stats = {
        total: deployments.length,
        completed: deployments.filter(d => d.status === 'completed').length,
        failed: deployments.filter(d => d.status === 'failed').length,
        inProgress: deployments.filter(d => d.status === 'in_progress').length,
        environments: {},
        deployers: {},
        averageDuration: 0
      };

      // Calculate environment stats
      deployments.forEach(deployment => {
        const env = deployment.environment;
        if (!stats.environments[env]) {
          stats.environments[env] = { total: 0, completed: 0, failed: 0 };
        }
        stats.environments[env].total++;
        if (deployment.status === 'completed') stats.environments[env].completed++;
        if (deployment.status === 'failed') stats.environments[env].failed++;
      });

      // Calculate deployer stats
      deployments.forEach(deployment => {
        const deployer = deployment.deployer;
        if (!stats.deployers[deployer]) {
          stats.deployers[deployer] = 0;
        }
        stats.deployers[deployer]++;
      });

      // Calculate average duration
      const completedDeployments = deployments.filter(d => d.duration);
      if (completedDeployments.length > 0) {
        const totalDuration = completedDeployments.reduce((sum, d) => sum + d.duration, 0);
        stats.averageDuration = Math.round(totalDuration / completedDeployments.length);
      }

      return stats;

    } catch (error) {
      console.error('Error getting deployment statistics:', error);
      return null;
    }
  }

  /**
   * Clean up old deployments
   * @param {number} daysToKeep - Number of days to keep deployments
   */
  async cleanupOldDeployments(daysToKeep = 30) {
    try {
      const deployments = await this.listDeployments();
      const cutoffDate = new Date(Date.now() - (daysToKeep * 24 * 60 * 60 * 1000));
      
      let deletedCount = 0;
      
      for (const deployment of deployments) {
        const deploymentDate = new Date(deployment.startTime);
        if (deploymentDate < cutoffDate) {
          const filepath = path.join(this.storageDir, `${deployment.id}.json`);
          await fs.unlink(filepath);
          deletedCount++;
        }
      }

      console.log(`Cleaned up ${deletedCount} old deployment records`);
      return deletedCount;

    } catch (error) {
      console.error('Error cleaning up old deployments:', error);
      return 0;
    }
  }

  /**
   * Export deployment data
   * @param {string} format - Export format (json, csv)
   * @param {Object} options - Export options
   */
  async exportDeployments(format = 'json', options = {}) {
    try {
      const deployments = await this.listDeployments(options);
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      
      if (format === 'json') {
        const filepath = path.join(this.storageDir, `deployments-export-${timestamp}.json`);
        await fs.writeFile(filepath, JSON.stringify(deployments, null, 2));
        return filepath;
      } else if (format === 'csv') {
        const csvData = this.convertToCSV(deployments);
        const filepath = path.join(this.storageDir, `deployments-export-${timestamp}.csv`);
        await fs.writeFile(filepath, csvData);
        return filepath;
      }

    } catch (error) {
      console.error('Error exporting deployments:', error);
      return null;
    }
  }

  /**
   * Convert deployments to CSV format
   * @param {Array} deployments - Deployments array
   * @returns {string} - CSV data
   */
  convertToCSV(deployments) {
    const headers = [
      'ID', 'Environment', 'Deployer', 'Branch', 'Project ID', 
      'Start Time', 'End Time', 'Duration (ms)', 'Status', 'Final Message'
    ];

    const rows = deployments.map(deployment => [
      deployment.id,
      deployment.environment,
      deployment.deployer,
      deployment.branch,
      deployment.projectId,
      deployment.startTime,
      deployment.endTime || '',
      deployment.duration || '',
      deployment.status,
      deployment.finalMessage || ''
    ]);

    return [headers, ...rows].map(row => 
      row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')
    ).join('\n');
  }

  /**
   * Get current deployment ID
   * @returns {string|null} - Current deployment ID
   */
  getCurrentDeploymentId() {
    return this.currentDeploymentId;
  }

  /**
   * Get current deployment data
   * @returns {Object|null} - Current deployment data
   */
  getCurrentDeployment() {
    return this.deploymentData;
  }
}
