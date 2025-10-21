/** @format */

import { Command } from 'commander';
import inquirer from 'inquirer';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import { Logger } from '../../core/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const initCommand = new Command('init');

initCommand
	.description('Initialize GCP Tools configuration')
	.option('-f, --force', 'Overwrite existing configuration')
	.action(async (options) => {
		const logger = new Logger();

		try {
			logger.info('🚀 Initializing GCP Tools...');

			// Determine config directory - use current project directory
			const configFile = path.join(process.cwd(), '.gcp-tools.json');

			// Check if config already exists
			let configExists = false;
			try {
				await fs.access(configFile);
				configExists = true;
			} catch (error) {
				// File doesn't exist, that's fine
			}

			if (configExists && !options.force) {
				const { overwrite } = await inquirer.prompt([
					{
						type: 'confirm',
						name: 'overwrite',
						message: `Configuration file already exists at ${configFile}. Overwrite?`,
						default: false,
					},
				]);

				if (!overwrite) {
					logger.info('Initialization cancelled.');
					return;
				}
			}

			// Collect project information
			logger.info("📋 Let's set up your GCP projects...");

			const answers = await inquirer.prompt([
				{
					type: 'input',
					name: 'devProjectId',
					message: 'Development project ID:',
					default: 'my-project-dev',
					validate: (input) =>
						input.trim().length > 0 || 'Project ID is required',
				},
				{
					type: 'input',
					name: 'devRegion',
					message: 'Development region:',
					default: 'us-central1',
				},
				{
					type: 'input',
					name: 'devServiceAccount',
					message: 'Development service account path:',
					default: '/path/to/dev-service-account.json',
					validate: (input) =>
						input.trim().length > 0 || 'Service account path is required',
				},
				{
					type: 'input',
					name: 'devFirebaseAlias',
					message: 'Development Firebase alias:',
					default: 'my-project-dev',
				},
				{
					type: 'separator',
					name: 'devSeparator',
					message: 'Production Configuration',
				},
				{
					type: 'input',
					name: 'prodProjectId',
					message: 'Production project ID:',
					default: 'my-project-prod',
					validate: (input) =>
						input.trim().length > 0 || 'Project ID is required',
				},
				{
					type: 'input',
					name: 'prodRegion',
					message: 'Production region:',
					default: 'us-central1',
				},
				{
					type: 'input',
					name: 'prodServiceAccount',
					message: 'Production service account path:',
					default: '/path/to/prod-service-account.json',
					validate: (input) =>
						input.trim().length > 0 || 'Service account path is required',
				},
				{
					type: 'input',
					name: 'prodFirebaseAlias',
					message: 'Production Firebase alias:',
					default: 'my-project-prod',
				},
				{
					type: 'separator',
					name: 'optionalSeparator',
					message: 'Optional Configuration',
				},
				{
					type: 'input',
					name: 'teamsWebhookUrl',
					message: 'Microsoft Teams webhook URL (optional):',
					default: '',
				},
				{
					type: 'confirm',
					name: 'setupAuth',
					message: 'Would you like to set up authentication now?',
					default: true,
				},
			]);

			// Create configuration object
			const config = {
				[answers.devProjectId]: {
					projectId: answers.devProjectId,
					region: answers.devRegion,
					serviceAccount: answers.devServiceAccount,
					firebaseAlias: answers.devFirebaseAlias,
					environment: 'development',
				},
				[answers.prodProjectId]: {
					projectId: answers.prodProjectId,
					region: answers.prodRegion,
					serviceAccount: answers.prodServiceAccount,
					firebaseAlias: answers.prodFirebaseAlias,
					environment: 'production',
				},
			};

			// Add Teams webhook if provided
			if (answers.teamsWebhookUrl.trim()) {
				config.teamsWebhookUrl = answers.teamsWebhookUrl.trim();
			}

			// Write configuration file
			await fs.writeFile(configFile, JSON.stringify(config, null, 2), 'utf8');

			logger.success(`✅ Configuration created at: ${configFile}`);

			// Show next steps
			logger.info('\n📋 Next steps:');
			logger.info(`1. Edit your configuration: ${configFile}`);
			logger.info('2. Set up authentication: gcp-tools auth setup-all');
			logger.info('3. Test the setup: gcp-tools auth status');
			logger.info('4. Start using GCP Tools: gcp-tools --help');

			// Set up authentication if requested
			if (answers.setupAuth) {
				logger.info('\n🔑 Setting up authentication...');
				try {
					const { exec } = await import('child_process');
					const { promisify } = await import('util');
					const execAsync = promisify(exec);

					// Set up dev project
					logger.info(
						`Setting up authentication for ${answers.devProjectId}...`
					);
					await execAsync(`gcloud config set project ${answers.devProjectId}`);
					await execAsync(`firebase use ${answers.devFirebaseAlias}`);

					// Set up prod project
					logger.info(
						`Setting up authentication for ${answers.prodProjectId}...`
					);
					await execAsync(`gcloud config set project ${answers.prodProjectId}`);
					await execAsync(`firebase use ${answers.prodFirebaseAlias}`);

					logger.success('✅ Authentication setup completed!');
				} catch (error) {
					logger.warn(
						'⚠️  Authentication setup failed. Please run "gcp-tools auth setup-all" manually.'
					);
				}
			}

			logger.success('\n🎉 GCP Tools initialization completed!');
		} catch (error) {
			logger.error('Initialization failed:', error);
			process.exit(1);
		}
	});

export { initCommand };
