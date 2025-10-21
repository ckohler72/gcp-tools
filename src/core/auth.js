/**
 * Authentication Manager
 * 
 * Centralized authentication management for GCP services
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import chalk from 'chalk';
import ora from 'ora';

const execAsync = promisify(exec);

export class AuthManager {
  constructor(configManager) {
    this.config = configManager;
    this.currentProject = null;
  }

  /**
   * Authenticate with a specific project
   * @param {string} projectId - Project ID to authenticate with
   * @param {Object} options - Authentication options
   */
  async authenticate(projectId, options = {}) {
    const spinner = ora(`Authenticating with project ${projectId}`).start();
    
    try {
      const project = this.config.getProject(projectId);
      
      // Set service account credentials
      if (project.serviceAccount) {
        process.env.GOOGLE_APPLICATION_CREDENTIALS = project.serviceAccount;
      }

      // Set gcloud project
      await this.setGcloudProject(projectId);
      
      // Set Firebase project
      await this.setFirebaseProject(project.firebaseAlias || projectId);
      
      // Validate authentication
      await this.validateAuthentication(projectId);
      
      this.currentProject = projectId;
      
      spinner.succeed(chalk.green(`Successfully authenticated with ${projectId}`));
      
      return true;
    } catch (error) {
      spinner.fail(chalk.red(`Authentication failed for ${projectId}: ${error.message}`));
      throw error;
    }
  }

  /**
   * Switch to a different project
   * @param {string} projectId - Project ID to switch to
   */
  async switchProject(projectId) {
    if (this.currentProject === projectId) {
      return; // Already authenticated with this project
    }

    await this.authenticate(projectId);
  }

  /**
   * Set gcloud project
   * @param {string} projectId - Project ID
   */
  async setGcloudProject(projectId) {
    try {
      await execAsync(`gcloud config set project ${projectId}`);
    } catch (error) {
      throw new Error(`Failed to set gcloud project: ${error.message}`);
    }
  }

  /**
   * Set Firebase project
   * @param {string} alias - Firebase project alias
   */
  async setFirebaseProject(alias) {
    try {
      await execAsync(`firebase use ${alias}`);
    } catch (error) {
      // Firebase use might fail if alias doesn't exist, try with project ID
      try {
        await execAsync(`firebase use ${alias} --project ${alias}`);
      } catch (fallbackError) {
        throw new Error(`Failed to set Firebase project: ${fallbackError.message}`);
      }
    }
  }

  /**
   * Validate current authentication
   * @param {string} projectId - Project ID to validate
   */
  async validateAuthentication(projectId) {
    try {
      // Test gcloud authentication
      await execAsync('gcloud auth list --filter=status:ACTIVE --format="value(account)"');
      
      // Test ADC authentication
      await execAsync('gcloud auth application-default print-access-token');
      
      // Test Firebase authentication
      await execAsync('firebase projects:list --json');
      
    } catch (error) {
      throw new Error(`Authentication validation failed: ${error.message}`);
    }
  }

  /**
   * Check if authentication is needed
   * @param {string} projectId - Project ID to check
   */
  async needsAuthentication(projectId) {
    try {
      await this.validateAuthentication(projectId);
      return false;
    } catch {
      return true;
    }
  }

  /**
   * Get current authenticated project
   * @returns {string|null} Current project ID
   */
  getCurrentProject() {
    return this.currentProject;
  }

  /**
   * Re-authenticate current project
   */
  async reauthenticate() {
    if (!this.currentProject) {
      throw new Error('No current project to re-authenticate');
    }

    await this.authenticate(this.currentProject);
  }

  /**
   * Authenticate with environment (dev/prod)
   * @param {string} environment - Environment (dev/prod)
   */
  async authenticateEnvironment(environment) {
    const project = this.config.getEnvironmentProject(environment);
    await this.authenticate(project.projectId);
  }

  /**
   * Setup authentication for all projects
   */
  async setupAllProjects() {
    const projects = this.config.getProjectIds();
    const results = [];

    for (const projectId of projects) {
      try {
        await this.authenticate(projectId);
        results.push({ projectId, success: true });
      } catch (error) {
        results.push({ projectId, success: false, error: error.message });
      }
    }

    return results;
  }

  /**
   * Get authentication status for all projects
   */
  async getAuthenticationStatus() {
    const projects = this.config.getProjectIds();
    const status = [];

    for (const projectId of projects) {
      const needsAuth = await this.needsAuthentication(projectId);
      status.push({
        projectId,
        authenticated: !needsAuth,
        current: this.currentProject === projectId
      });
    }

    return status;
  }
}
