/** @format */

import { Command } from 'commander';
import inquirer from 'inquirer';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import { Logger } from '../../core/logger.js';
import { ConfigManager } from '../../core/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const setupCommand = new Command('setup');

setupCommand
	.description('Manage GCP Tools configuration and project settings')
	.action(() => {
		// Base command action, typically just shows help
	});

// View current configuration
setupCommand
	.command('view')
	.description('View current configuration')
	.option('-p, --project <projectId>', 'View specific project configuration')
	.action(async (options) => {
		const logger = new Logger();
		const config = new ConfigManager();

		try {
			await config.load();

			if (options.project) {
				// View specific project
				const projectConfig = config.getProject(options.project);
				if (!projectConfig) {
					logger.error(
						`Project '${options.project}' not found in configuration`
					);
					return;
				}

				logger.info(`Configuration for project: ${options.project}`);
				console.log(JSON.stringify(projectConfig, null, 2));
			} else {
				// View all configuration
				logger.info('Current GCP Tools Configuration:');
				console.log(JSON.stringify(config.config, null, 2));
			}
		} catch (error) {
			logger.error('Failed to view configuration:', error);
			process.exit(1);
		}
	});

// Add new project
setupCommand
	.command('add-project')
	.description('Add a new project to configuration')
	.action(async () => {
		const logger = new Logger();
		const config = new ConfigManager();

		try {
			await config.load();

			logger.info('📋 Adding new project to configuration...');

			const answers = await inquirer.prompt([
				{
					type: 'input',
					name: 'projectId',
					message: 'Project ID:',
					validate: (input) =>
						input.trim().length > 0 || 'Project ID is required',
				},
				{
					type: 'list',
					name: 'environment',
					message: 'Environment:',
					choices: ['development', 'production', 'staging', 'test'],
					default: 'development',
				},
				{
					type: 'input',
					name: 'region',
					message: 'Region:',
					default: 'us-central1',
				},
				{
					type: 'input',
					name: 'serviceAccount',
					message: 'Service account path:',
					default: `/path/to/${answers?.projectId || 'project'}-service-account.json`,
					validate: (input) =>
						input.trim().length > 0 || 'Service account path is required',
				},
				{
					type: 'input',
					name: 'firebaseAlias',
					message: 'Firebase alias:',
					default: (answers) => answers.projectId,
				},
				{
					type: 'confirm',
					name: 'setAsDefault',
					message: 'Set as default project for this environment?',
					default: false,
				},
			]);

			// Add project to configuration
			config.config[answers.projectId] = {
				projectId: answers.projectId,
				region: answers.region,
				serviceAccount: answers.serviceAccount,
				firebaseAlias: answers.firebaseAlias,
				environment: answers.environment,
			};

			// Save configuration
			const configPath = path.join(process.cwd(), '.gcp-tools.json');
			await fs.writeFile(
				configPath,
				JSON.stringify(config.config, null, 2),
				'utf8'
			);

			logger.success(
				`✅ Project '${answers.projectId}' added to configuration`
			);

			if (answers.setAsDefault) {
				logger.info(`Set as default ${answers.environment} project`);
			}
		} catch (error) {
			logger.error('Failed to add project:', error);
			process.exit(1);
		}
	});

// Edit existing project
setupCommand
	.command('edit-project')
	.description('Edit an existing project configuration')
	.action(async () => {
		const logger = new Logger();
		const config = new ConfigManager();

		try {
			await config.load();

			const projectIds = config.getProjectIds();
			if (projectIds.length === 0) {
				logger.warn(
					'No projects found in configuration. Run "gcp-tools setup add-project" first.'
				);
				return;
			}

			const { selectedProject } = await inquirer.prompt([
				{
					type: 'list',
					name: 'selectedProject',
					message: 'Select project to edit:',
					choices: projectIds,
				},
			]);

			const currentConfig = config.getProject(selectedProject);

			logger.info(`Editing project: ${selectedProject}`);

			const answers = await inquirer.prompt([
				{
					type: 'input',
					name: 'region',
					message: 'Region:',
					default: currentConfig.region,
				},
				{
					type: 'input',
					name: 'serviceAccount',
					message: 'Service account path:',
					default: currentConfig.serviceAccount,
					validate: (input) =>
						input.trim().length > 0 || 'Service account path is required',
				},
				{
					type: 'input',
					name: 'firebaseAlias',
					message: 'Firebase alias:',
					default: currentConfig.firebaseAlias,
				},
				{
					type: 'list',
					name: 'environment',
					message: 'Environment:',
					choices: ['development', 'production', 'staging', 'test'],
					default: currentConfig.environment || 'development',
				},
			]);

			// Update project configuration
			config.config[selectedProject] = {
				...currentConfig,
				region: answers.region,
				serviceAccount: answers.serviceAccount,
				firebaseAlias: answers.firebaseAlias,
				environment: answers.environment,
			};

			// Save configuration
			const configPath = path.join(process.cwd(), '.gcp-tools.json');
			await fs.writeFile(
				configPath,
				JSON.stringify(config.config, null, 2),
				'utf8'
			);

			logger.success(`✅ Project '${selectedProject}' updated successfully`);
		} catch (error) {
			logger.error('Failed to edit project:', error);
			process.exit(1);
		}
	});

// Remove project
setupCommand
	.command('remove-project')
	.description('Remove a project from configuration')
	.action(async () => {
		const logger = new Logger();
		const config = new ConfigManager();

		try {
			await config.load();

			const projectIds = config.getProjectIds();
			if (projectIds.length === 0) {
				logger.warn('No projects found in configuration.');
				return;
			}

			const { selectedProject } = await inquirer.prompt([
				{
					type: 'list',
					name: 'selectedProject',
					message: 'Select project to remove:',
					choices: projectIds,
				},
			]);

			const { confirm } = await inquirer.prompt([
				{
					type: 'confirm',
					name: 'confirm',
					message: `Are you sure you want to remove project '${selectedProject}'?`,
					default: false,
				},
			]);

			if (!confirm) {
				logger.info('Project removal cancelled.');
				return;
			}

			// Remove project from configuration
			delete config.config[selectedProject];

			// Save configuration
			const configPath = path.join(process.cwd(), '.gcp-tools.json');
			await fs.writeFile(
				configPath,
				JSON.stringify(config.config, null, 2),
				'utf8'
			);

			logger.success(
				`✅ Project '${selectedProject}' removed from configuration`
			);
		} catch (error) {
			logger.error('Failed to remove project:', error);
			process.exit(1);
		}
	});

// Configure Teams webhook
setupCommand
	.command('teams')
	.description('Configure Microsoft Teams webhook URL')
	.action(async () => {
		const logger = new Logger();
		const config = new ConfigManager();

		try {
			await config.load();

			const currentWebhook = config.config.teamsWebhookUrl || '';

			logger.info('🔔 Configuring Microsoft Teams webhook...');

			const answers = await inquirer.prompt([
				{
					type: 'input',
					name: 'teamsWebhookUrl',
					message: 'Microsoft Teams webhook URL:',
					default: currentWebhook,
					validate: (input) => {
						if (!input.trim()) return true; // Optional
						return (
							input.includes('webhook') || 'Please enter a valid webhook URL'
						);
					},
				},
			]);

			// Update Teams webhook
			if (answers.teamsWebhookUrl.trim()) {
				config.config.teamsWebhookUrl = answers.teamsWebhookUrl.trim();
			} else {
				delete config.config.teamsWebhookUrl;
			}

			// Save configuration
			const configPath = path.join(process.cwd(), '.gcp-tools.json');
			await fs.writeFile(
				configPath,
				JSON.stringify(config.config, null, 2),
				'utf8'
			);

			if (answers.teamsWebhookUrl.trim()) {
				logger.success('✅ Teams webhook URL configured');
			} else {
				logger.success('✅ Teams webhook URL removed');
			}
		} catch (error) {
			logger.error('Failed to configure Teams webhook:', error);
			process.exit(1);
		}
	});

// Validate configuration
setupCommand
	.command('validate')
	.description('Validate current configuration')
	.action(async () => {
		const logger = new Logger();
		const config = new ConfigManager();

		try {
			await config.load();

			logger.info('🔍 Validating configuration...');

			const issues = [];
			const projectIds = config.getProjectIds();

			// Check if any projects exist
			if (projectIds.length === 0) {
				issues.push('No projects configured');
			}

			// Validate each project
			for (const projectId of projectIds) {
				const projectConfig = config.getProject(projectId);

				if (!projectConfig.projectId) {
					issues.push(`${projectId}: Missing projectId`);
				}
				if (!projectConfig.region) {
					issues.push(`${projectId}: Missing region`);
				}
				if (!projectConfig.serviceAccount) {
					issues.push(`${projectId}: Missing service account path`);
				}
				if (!projectConfig.firebaseAlias) {
					issues.push(`${projectId}: Missing Firebase alias`);
				}
				if (!projectConfig.environment) {
					issues.push(`${projectId}: Missing environment`);
				}

				// Check if service account file exists
				try {
					await fs.access(projectConfig.serviceAccount);
				} catch (error) {
					issues.push(
						`${projectId}: Service account file not found: ${projectConfig.serviceAccount}`
					);
				}
			}

			// Check Teams webhook
			if (config.config.teamsWebhookUrl) {
				if (!config.config.teamsWebhookUrl.includes('webhook')) {
					issues.push('Teams webhook URL appears invalid');
				}
			}

			// Report results
			if (issues.length === 0) {
				logger.success('✅ Configuration is valid');
			} else {
				logger.warn('⚠️  Configuration issues found:');
				issues.forEach((issue) => logger.warn(`  - ${issue}`));
			}

			logger.info(`\n📊 Configuration Summary:`);
			logger.info(`  - Projects: ${projectIds.length}`);
			logger.info(
				`  - Teams webhook: ${config.config.teamsWebhookUrl ? 'Configured' : 'Not configured'}`
			);
		} catch (error) {
			logger.error('Failed to validate configuration:', error);
			process.exit(1);
		}
	});

export { setupCommand };
