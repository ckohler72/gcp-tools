/**
 * Configuration Manager
 *
 * Centralized configuration management for GCP tools
 *
 * @format
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class ConfigManager {
	constructor() {
		this.config = null;
		this.configPath = null;
	}

	/**
	 * Load configuration from file
	 * @param {string} configPath - Path to configuration file
	 */
	async load(configPath = null) {
		try {
			// Use default path if none provided - look for .gcp-tools.json in current directory
			if (!configPath) {
				const currentDir = process.cwd();
				configPath = path.join(currentDir, '.gcp-tools.json');
			}

			this.configPath = path.resolve(configPath);
			const configData = await fs.readFile(this.configPath, 'utf8');
			this.config = JSON.parse(configData);

			// Validate required configuration
			this.validateConfig();

			return this.config;
		} catch (error) {
			throw new Error(
				`Failed to load configuration from ${configPath}: ${error.message}`
			);
		}
	}

	/**
	 * Validate configuration structure
	 */
	validateConfig() {
		if (!this.config) {
			throw new Error('Configuration not loaded');
		}

		// Check for required projects
		const projects = this.getProjectIds();
		if (projects.length === 0) {
			throw new Error('No projects configured');
		}

		// Validate each project configuration
		for (const projectId of projects) {
			const project = this.config[projectId];
			if (!project.projectId || !project.region) {
				throw new Error(`Invalid configuration for project ${projectId}`);
			}
		}
	}

	/**
	 * Get all configured project IDs
	 * @returns {string[]} Array of project IDs
	 */
	getProjectIds() {
		if (!this.config) return [];

		return Object.keys(this.config).filter(
			(key) =>
				key !== 'teamsWebhookUrl' &&
				key !== 'gitlabToken' &&
				key !== 'gitlabProjectId' &&
				key !== 'gitlabUrl' &&
				key !== 'openAiKey' &&
				key !== 'openAiOrg' &&
				key !== 'openAiModel' &&
				key !== 'jiraUrl' &&
				key !== 'jiraEmail' &&
				key !== 'jiraApiToken' &&
				key !== 'jiraDefaultProject' &&
				key !== 'jiraCustomFields' &&
				key !== 'jiraFieldDefaults' &&
				key !== 'jiraTransitions'
		);
	}

	/**
	 * Get project configuration
	 * @param {string} projectId - Project ID
	 * @returns {Object} Project configuration
	 */
	getProject(projectId) {
		if (!this.config) {
			throw new Error('Configuration not loaded');
		}

		const project = this.config[projectId];
		if (!project) {
			throw new Error(`Project ${projectId} not found in configuration`);
		}

		return project;
	}

	/**
	 * Get environment projects (dev/prod)
	 * @param {string} environment - Environment (dev/prod)
	 * @returns {Object} Project configuration
	 */
	getEnvironmentProject(environment) {
		const projects = this.getProjectIds();
		const envProject = projects.find(
			(id) =>
				this.config[id].environment === environment || id.includes(environment)
		);

		if (!envProject) {
			throw new Error(`No project found for environment: ${environment}`);
		}

		return this.getProject(envProject);
	}

	/**
	 * Get Teams webhook URL
	 * @returns {string} Teams webhook URL
	 */
	getTeamsWebhookUrl() {
		return this.config?.teamsWebhookUrl;
	}

	/**
	 * Get GitLab configuration
	 * @returns {Object} GitLab configuration
	 */
	getGitLabConfig() {
		return {
			token: this.config?.gitlabToken,
			projectId: this.config?.gitlabProjectId,
			url: this.config?.gitlabUrl,
		};
	}

	/**
	 * Get OpenAI configuration
	 * @returns {Object} OpenAI configuration
	 */
	getOpenAIConfig() {
		return {
			key: this.config?.openAiKey,
			org: this.config?.openAiOrg,
			model: this.config?.openAiModel,
		};
	}

	/**
	 * Get Jira configuration
	 * @returns {Object} Jira configuration
	 */
	getJiraConfig() {
		return {
			url: this.config?.jiraUrl,
			email: this.config?.jiraEmail,
			apiToken: this.config?.jiraApiToken,
			defaultProject: this.config?.jiraDefaultProject,
			customFields: this.config?.jiraCustomFields || {},
			fieldDefaults: this.config?.jiraFieldDefaults || {},
			transitions: this.config?.jiraTransitions || {},
		};
	}

	/**
	 * Update project configuration
	 * @param {string} projectId - Project ID
	 * @param {Object} updates - Configuration updates
	 */
	async updateProject(projectId, updates) {
		if (!this.config) {
			throw new Error('Configuration not loaded');
		}

		this.config[projectId] = { ...this.config[projectId], ...updates };
		await this.save();
	}

	/**
	 * Save configuration to file
	 */
	async save() {
		if (!this.configPath) {
			throw new Error('No configuration path set');
		}

		await fs.writeFile(this.configPath, JSON.stringify(this.config, null, 2));
	}

	/**
	 * Get configuration summary
	 * @returns {Object} Configuration summary
	 */
	getSummary() {
		if (!this.config) return {};

		const projects = this.getProjectIds();
		return {
			projects: projects.map((id) => ({
				id,
				environment: this.config[id].environment,
				region: this.config[id].region,
			})),
			integrations: {
				teams: !!this.config.teamsWebhookUrl,
				gitlab: !!this.config.gitlabToken,
				openai: !!this.config.openAiKey,
				jira: !!this.config.jiraUrl,
			},
		};
	}
}
