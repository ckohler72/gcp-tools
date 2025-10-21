/**
 * Secrets Management Commands
 *
 * Unified secrets management for GCP Secret Manager
 *
 * @format
 */

import { Command } from 'commander';
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { TeamsNotifier } from '../../utils/teams.js';

const secretsCommand = new Command('secrets');

// Helper function to get current date
const getCurrentDate = () => {
	const now = new Date();
	const month = String(now.getMonth() + 1).padStart(2, '0');
	const day = String(now.getDate()).padStart(2, '0');
	const year = now.getFullYear();
	return `${month}-${day}-${year}`;
};

// Helper function to create secret manager client
const createSecretManagerClient = () => {
	return new SecretManagerServiceClient();
};

// List secrets command
secretsCommand
	.command('list')
	.description('List all secrets in a project')
	.option('-p, --project <projectId>', 'Project ID')
	.option('--path <path>', 'Filter by path (base, function, test, secret)')
	.action(async (options) => {
		const { config, auth, logger } = global.gcpTools;

		try {
			let projectId = options.project;

			if (!projectId) {
				const { selectedProject } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedProject',
						message: 'Select project:',
						choices: config.getProjectIds(),
					},
				]);
				projectId = selectedProject;
			}

			await auth.authenticate(projectId);

			const client = createSecretManagerClient();
			const [secrets] = await client.listSecrets({
				parent: `projects/${projectId}`,
			});

			if (secrets.length === 0) {
				logger.info('No secrets found in this project');
				return;
			}

			const secretsData = secrets.map((secret) => {
				const secretId = secret.name.split('/').pop();
				const labels = secret.labels || {};
				return {
					name: secretId,
					path: labels.path || 'unknown',
					developer: labels.developer || 'unknown',
					created: labels.created || 'unknown',
					updated: labels.updated || 'never',
				};
			});

			// Filter by path if specified
			let filteredSecrets = secretsData;
			if (options.path) {
				filteredSecrets = secretsData.filter(
					(secret) => secret.path === options.path
				);
			}

			logger.info(`Found ${filteredSecrets.length} secrets`);
			logger.table(filteredSecrets);
		} catch (error) {
			logger.error('Failed to list secrets:', error);
			process.exit(1);
		}
	});

// Compare secrets command
secretsCommand
	.command('compare')
	.description('Compare secrets between dev and prod projects')
	.action(async () => {
		const { config, auth, logger } = global.gcpTools;

		try {
			const devProject = config.getEnvironmentProject('dev');
			const prodProject = config.getEnvironmentProject('prod');

			logger.info('Collecting secrets from development project...');
			await auth.authenticate(devProject.projectId);
			const devClient = createSecretManagerClient();
			const [devSecrets] = await devClient.listSecrets({
				parent: `projects/${devProject.projectId}`,
			});

			logger.info('Collecting secrets from production project...');
			await auth.authenticate(prodProject.projectId);
			const prodClient = createSecretManagerClient();
			const [prodSecrets] = await prodClient.listSecrets({
				parent: `projects/${prodProject.projectId}`,
			});

			const devSecretNames = devSecrets.map((secret) =>
				secret.name.split('/').pop()
			);
			const prodSecretNames = prodSecrets.map((secret) =>
				secret.name.split('/').pop()
			);

			const missingSecrets = devSecretNames.filter(
				(secret) => !prodSecretNames.includes(secret)
			);

			if (missingSecrets.length === 0) {
				logger.success('All secrets in development exist in production');
			} else {
				logger.warn(
					`Found ${missingSecrets.length} secrets missing in production:`
				);
				missingSecrets.forEach((secret) => logger.info(`  - ${secret}`));
			}
		} catch (error) {
			logger.error('Failed to compare secrets:', error);
			process.exit(1);
		}
	});

// Update secret command
secretsCommand
	.command('update')
	.description('Update a secret value or labels')
	.option('-p, --project <projectId>', 'Project ID')
	.option('-s, --secret <secretName>', 'Secret name')
	.option('-v, --value <value>', 'New secret value')
	.option('--path <path>', 'Update path label')
	.option('--developer <developer>', 'Update developer label')
	.action(async (options) => {
		const { config, auth, logger } = global.gcpTools;

		try {
			let projectId = options.project;
			let secretName = options.secret;

			if (!projectId) {
				const { selectedProject } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedProject',
						message: 'Select project:',
						choices: config.getProjectIds(),
					},
				]);
				projectId = selectedProject;
			}

			await auth.authenticate(projectId);
			const client = createSecretManagerClient();

			if (!secretName) {
				// List secrets and let user select
				const [secrets] = await client.listSecrets({
					parent: `projects/${projectId}`,
				});

				const secretChoices = secrets.map((secret) => ({
					name: secret.name.split('/').pop(),
					value: secret.name.split('/').pop(),
				}));

				const { selectedSecret } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedSecret',
						message: 'Select secret to update:',
						choices: secretChoices,
					},
				]);
				secretName = selectedSecret;
			}

			const secretPath = `projects/${projectId}/secrets/${secretName}`;

			// Get current secret info
			const [secret] = await client.getSecret({ name: secretPath });

			logger.info(`Current secret info:`);
			logger.info(`  Name: ${secretName}`);
			logger.info(`  Path: ${secret.labels?.path || 'unknown'}`);
			logger.info(`  Developer: ${secret.labels?.developer || 'unknown'}`);

			// Determine what to update
			const updateOptions = await inquirer.prompt([
				{
					type: 'confirm',
					name: 'updateValue',
					message: 'Update secret value?',
					default: false,
				},
				{
					type: 'confirm',
					name: 'updatePath',
					message: 'Update path label?',
					default: false,
				},
				{
					type: 'confirm',
					name: 'updateDeveloper',
					message: 'Update developer label?',
					default: false,
				},
			]);

			let newValue = options.value;
			let newPath = options.path;
			let newDeveloper = options.developer;

			if (updateOptions.updateValue && !newValue) {
				const { value } = await inquirer.prompt([
					{
						type: 'password',
						name: 'value',
						message: 'Enter new secret value:',
						mask: '*',
					},
				]);
				newValue = value;
			}

			if (updateOptions.updatePath && !newPath) {
				const { path } = await inquirer.prompt([
					{
						type: 'list',
						name: 'path',
						message: 'Select new path:',
						choices: ['base', 'function', 'test', 'secret'],
					},
				]);
				newPath = path;
			}

			if (updateOptions.updateDeveloper && !newDeveloper) {
				const { developer } = await inquirer.prompt([
					{
						type: 'input',
						name: 'developer',
						message: 'Enter developer name:',
						default: secret.labels?.developer || '',
					},
				]);
				newDeveloper = developer.toLowerCase().replace(/ /g, '_');
			}

			// Perform updates
			if (newValue) {
				await client.addSecretVersion({
					parent: secretPath,
					payload: {
						data: Buffer.from(newValue, 'utf8'),
					},
				});
				logger.success('Secret value updated');
			}

			if (newPath || newDeveloper) {
				const currentLabels = secret.labels || {};
				const updatedLabels = {
					...currentLabels,
					...(newPath && { path: newPath }),
					...(newDeveloper && { developer: newDeveloper }),
					updated: getCurrentDate(),
				};

				await client.updateSecret({
					secret: {
						name: secretPath,
						labels: updatedLabels,
					},
					updateMask: {
						paths: ['labels'],
					},
				});
				logger.success('Secret labels updated');
			}

			// Send Teams notification
			const teams = new TeamsNotifier(config);
			await teams.initialize();
			await teams.sendSecretNotification({
				action: 'update',
				secretName,
				projectId,
				developer: newDeveloper || secret.labels?.developer || 'unknown',
				success: true,
			});

			logger.success(`Secret ${secretName} updated successfully!`);
		} catch (error) {
			logger.error('Failed to update secret:', error);
			process.exit(1);
		}
	});

// Add new secret command
secretsCommand
	.command('add')
	.description('Add a new secret')
	.option('-p, --project <projectId>', 'Project ID')
	.option('-n, --name <name>', 'Secret name')
	.option('-v, --value <value>', 'Secret value')
	.option('--path <path>', 'Path label (base, function, test, secret)')
	.option('--developer <developer>', 'Developer name')
	.action(async (options) => {
		const { config, auth, logger } = global.gcpTools;

		try {
			let projectId = options.project;
			let secretName = options.name;
			let secretValue = options.value;
			let path = options.path;
			let developer = options.developer;

			if (!projectId) {
				const { selectedProject } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedProject',
						message: 'Select project:',
						choices: config.getProjectIds(),
					},
				]);
				projectId = selectedProject;
			}

			await auth.authenticate(projectId);
			const client = createSecretManagerClient();

			// Prompt for missing values
			if (!secretName) {
				const { name } = await inquirer.prompt([
					{
						type: 'input',
						name: 'name',
						message: 'Enter secret name:',
					},
				]);
				secretName = name;
			}

			if (!secretValue) {
				const { value } = await inquirer.prompt([
					{
						type: 'password',
						name: 'value',
						message: 'Enter secret value:',
						mask: '*',
					},
				]);
				secretValue = value;
			}

			if (!path) {
				const { selectedPath } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedPath',
						message: 'Select path:',
						choices: ['base', 'function', 'test', 'secret'],
					},
				]);
				path = selectedPath;
			}

			if (!developer) {
				const { dev } = await inquirer.prompt([
					{
						type: 'input',
						name: 'dev',
						message: 'Enter developer name:',
					},
				]);
				developer = dev.toLowerCase().replace(/ /g, '_');
			}

			const secretPath = `projects/${projectId}/secrets/${secretName}`;

			// Create secret
			await client.createSecret({
				parent: `projects/${projectId}`,
				secretId: secretName,
				secret: {
					replication: {
						automatic: {},
					},
					labels: {
						path,
						developer,
						created: getCurrentDate(),
					},
				},
			});

			// Add secret version
			await client.addSecretVersion({
				parent: secretPath,
				payload: {
					data: Buffer.from(secretValue, 'utf8'),
				},
			});

			// Send Teams notification
			const teams = new TeamsNotifier(config);
			await teams.initialize();
			await teams.sendSecretNotification({
				action: 'create',
				secretName,
				projectId,
				developer,
				success: true,
			});

			logger.success(`Secret ${secretName} created successfully!`);
		} catch (error) {
			logger.error('Failed to add secret:', error);
			process.exit(1);
		}
	});

// Delete secret command
secretsCommand
	.command('delete')
	.description('Delete a secret')
	.option('-p, --project <projectId>', 'Project ID')
	.option('-s, --secret <secretName>', 'Secret name')
	.option('--force', 'Skip confirmation')
	.action(async (options) => {
		const { config, auth, logger } = global.gcpTools;

		try {
			let projectId = options.project;
			let secretName = options.secret;

			if (!projectId) {
				const { selectedProject } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedProject',
						message: 'Select project:',
						choices: config.getProjectIds(),
					},
				]);
				projectId = selectedProject;
			}

			await auth.authenticate(projectId);
			const client = createSecretManagerClient();

			if (!secretName) {
				const [secrets] = await client.listSecrets({
					parent: `projects/${projectId}`,
				});

				const secretChoices = secrets.map((secret) => ({
					name: secret.name.split('/').pop(),
					value: secret.name.split('/').pop(),
				}));

				const { selectedSecret } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedSecret',
						message: 'Select secret to delete:',
						choices: secretChoices,
					},
				]);
				secretName = selectedSecret;
			}

			if (!options.force) {
				const { confirm } = await inquirer.prompt([
					{
						type: 'confirm',
						name: 'confirm',
						message: `Are you sure you want to delete secret ${secretName}?`,
						default: false,
					},
				]);

				if (!confirm) {
					logger.info('Deletion cancelled');
					return;
				}
			}

			const secretPath = `projects/${projectId}/secrets/${secretName}`;
			await client.deleteSecret({ name: secretPath });

			// Send Teams notification
			const teams = new TeamsNotifier(config);
			await teams.initialize();
			await teams.sendSecretNotification({
				action: 'delete',
				secretName,
				projectId,
				developer: 'unknown',
				success: true,
			});

			logger.success(`Secret ${secretName} deleted successfully!`);
		} catch (error) {
			logger.error('Failed to delete secret:', error);
			process.exit(1);
		}
	});

// Backup secrets command
secretsCommand
	.command('backup')
	.description('Backup all secrets from a project')
	.option('-p, --project <projectId>', 'Project ID')
	.option('--no-values', 'Exclude secret values (metadata only)')
	.option('-o, --output <directory>', 'Output directory', './backups')
	.action(async (options) => {
		const { config, auth, logger } = global.gcpTools;

		try {
			let projectId = options.project;

			if (!projectId) {
				const { selectedProject } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedProject',
						message: 'Select project to backup:',
						choices: config.getProjectIds(),
					},
				]);
				projectId = selectedProject;
			}

			await auth.authenticate(projectId);
			const client = createSecretManagerClient();

			const includeValues = !options.noValues;
			logger.info(
				`Starting backup for project ${projectId} (${includeValues ? 'with' : 'without'} values)...`
			);

			// Get all secrets
			const [secrets] = await client.listSecrets({
				parent: `projects/${projectId}`,
			});

			if (secrets.length === 0) {
				logger.info('No secrets found to backup');
				return;
			}

			logger.info(`Found ${secrets.length} secrets`);

			const backupData = {
				metadata: {
					projectId,
					backupDate: new Date().toISOString(),
					backupDateFormatted: getCurrentDate(),
					secretCount: secrets.length,
					includesValues: includeValues,
					version: '1.0.0',
				},
				secrets: [],
			};

			// Process each secret
			const spinner = logger.spinner('Backing up secrets...');
			spinner.start();

			for (let i = 0; i < secrets.length; i++) {
				const secret = secrets[i];
				const secretId = secret.name.split('/').pop();

				spinner.text = `Backing up secret ${i + 1}/${secrets.length}: ${secretId}`;

				const secretData = {
					secretId,
					name: secret.name,
					labels: secret.labels || {},
					replication: secret.replication,
					createTime: secret.createTime,
				};

				if (includeValues) {
					try {
						const [version] = await client.accessSecretVersion({
							name: `${secret.name}/versions/latest`,
						});
						secretData.value = version.payload.data.toString('utf8');
					} catch (error) {
						logger.warn(
							`Could not access value for secret ${secretId}: ${error.message}`
						);
						secretData.value = null;
					}
				}

				backupData.secrets.push(secretData);
			}

			// Save backup to file
			const fs = await import('fs/promises');
			const path = await import('path');

			// Ensure backup directory exists
			try {
				await fs.mkdir(options.output, { recursive: true });
			} catch (error) {
				// Directory might already exist
			}

			const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
			const filename = `secrets-backup-${projectId}-${timestamp}.json`;
			const filepath = path.join(options.output, filename);

			await fs.writeFile(filepath, JSON.stringify(backupData, null, 2));

			spinner.succeed(`Backup completed: ${filepath}`);

			// Send Teams notification
			const teams = new TeamsNotifier(config);
			await teams.initialize();
			await teams.sendSecretNotification({
				action: 'backup',
				secretName: 'all',
				projectId,
				developer: process.env.USER || 'unknown',
				success: true,
			});

			logger.success(`Backup saved to: ${filepath}`);
			logger.info(`Backed up ${secrets.length} secrets`);

			if (includeValues) {
				logger.warn('⚠️  SECURITY REMINDER:');
				logger.warn('   - This backup contains sensitive secret values');
				logger.warn('   - Store in a secure location');
				logger.warn('   - Do not commit to version control');
				logger.warn('   - Consider encrypting the backup file');
				logger.warn('   - Delete when no longer needed');
			}
		} catch (error) {
			logger.error('Failed to backup secrets:', error);
			process.exit(1);
		}
	});

// Restore secrets command
secretsCommand
	.command('restore')
	.description('Restore secrets from backup')
	.option('-f, --file <filepath>', 'Backup file path')
	.option('-p, --project <projectId>', 'Target project ID')
	.option('-m, --mode <mode>', 'Restore mode (skip/update/fail)', 'skip')
	.option('--path <path>', 'Filter by path label')
	.option('--force', 'Skip confirmation')
	.action(async (options) => {
		const { config, auth, logger } = global.gcpTools;

		try {
			let backupFile = options.file;

			if (!backupFile) {
				const { filePath } = await inquirer.prompt([
					{
						type: 'input',
						name: 'filePath',
						message: 'Enter backup file path:',
						validate: (input) => {
							if (!input) return 'Backup file path is required';
							return true;
						},
					},
				]);
				backupFile = filePath;
			}

			// Load backup file
			const fs = await import('fs/promises');
			const backupData = JSON.parse(await fs.readFile(backupFile, 'utf8'));

			logger.info(`Loaded backup from: ${backupFile}`);
			logger.info(`Project: ${backupData.metadata.projectId}`);
			logger.info(`Date: ${backupData.metadata.backupDateFormatted}`);
			logger.info(`Secrets: ${backupData.metadata.secretCount}`);
			logger.info(`Includes values: ${backupData.metadata.includesValues}`);

			let targetProjectId = options.project;
			let mode = options.mode;
			let filter = options.path;

			if (!targetProjectId) {
				const { selectedProject } = await inquirer.prompt([
					{
						type: 'list',
						name: 'selectedProject',
						message: 'Select target project:',
						choices: config.getProjectIds(),
					},
				]);
				targetProjectId = selectedProject;
			}

			if (!options.force) {
				const answers = await inquirer.prompt([
					{
						type: 'list',
						name: 'mode',
						message: 'Select restore mode:',
						choices: [
							{
								name: 'Skip - Skip secrets that already exist (safest)',
								value: 'skip',
							},
							{
								name: 'Update - Update existing secrets with backup values',
								value: 'update',
							},
							{
								name: 'Fail - Fail if any secret already exists',
								value: 'fail',
							},
						],
						default: mode,
					},
					{
						type: 'list',
						name: 'filter',
						message: 'Filter secrets by path label?',
						choices: [
							{ name: 'All secrets (no filter)', value: null },
							...new Set(
								backupData.secrets.map((s) => s.labels?.path).filter(Boolean)
							).map((path) => ({ name: `path=${path}`, value: path })),
						],
						default: filter,
					},
					{
						type: 'confirm',
						name: 'confirm',
						message: `Restore ${backupData.metadata.secretCount} secrets to ${targetProjectId}?`,
						default: false,
					},
				]);

				if (!answers.confirm) {
					logger.info('Restore cancelled');
					return;
				}

				mode = answers.mode;
				filter = answers.filter;
			}

			await auth.authenticate(targetProjectId);
			const client = createSecretManagerClient();

			// Filter secrets if specified
			let secretsToRestore = backupData.secrets;
			if (filter) {
				secretsToRestore = secretsToRestore.filter(
					(s) => s.labels?.path === filter
				);
				logger.info(
					`Filtered to ${secretsToRestore.length} secrets with path=${filter}`
				);
			}

			const results = {
				created: [],
				updated: [],
				skipped: [],
				failed: [],
			};

			const spinner = logger.spinner('Restoring secrets...');
			spinner.start();

			for (let i = 0; i < secretsToRestore.length; i++) {
				const secretData = secretsToRestore[i];
				spinner.text = `Restoring secret ${i + 1}/${secretsToRestore.length}: ${secretData.secretId}`;

				try {
					const secretName = `projects/${targetProjectId}/secrets/${secretData.secretId}`;

					// Check if secret exists
					let secretExists = false;
					try {
						await client.getSecret({ name: secretName });
						secretExists = true;
					} catch (error) {
						if (error.code !== 5) throw error; // 5 = NOT_FOUND
					}

					if (secretExists) {
						if (mode === 'skip') {
							results.skipped.push(secretData.secretId);
							continue;
						} else if (mode === 'fail') {
							results.failed.push({
								secretId: secretData.secretId,
								error: 'Secret already exists',
							});
							continue;
						}
					}

					// Create secret if it doesn't exist
					if (!secretExists) {
						await client.createSecret({
							parent: `projects/${targetProjectId}`,
							secretId: secretData.secretId,
							secret: {
								replication: secretData.replication || { automatic: {} },
								labels: {
									...secretData.labels,
									restored: getCurrentDate(),
									restoredBy: process.env.USER || 'unknown',
								},
							},
						});
						results.created.push(secretData.secretId);
					} else {
						results.updated.push(secretData.secretId);
					}

					// Add secret version if value exists
					if (secretData.value) {
						await client.addSecretVersion({
							parent: secretName,
							payload: {
								data: Buffer.from(secretData.value, 'utf8'),
							},
						});
					}
				} catch (error) {
					results.failed.push({
						secretId: secretData.secretId,
						error: error.message,
					});
				}
			}

			spinner.succeed('Restore completed');

			// Display results
			logger.info('Restore Results:');
			logger.info(`  Created: ${results.created.length}`);
			logger.info(`  Updated: ${results.updated.length}`);
			logger.info(`  Skipped: ${results.skipped.length}`);
			logger.info(`  Failed: ${results.failed.length}`);

			if (results.failed.length > 0) {
				logger.warn('Failed secrets:');
				results.failed.forEach((f) =>
					logger.warn(`  - ${f.secretId}: ${f.error}`)
				);
			}

			// Send Teams notification
			const teams = new TeamsNotifier(config);
			await teams.initialize();
			await teams.sendSecretNotification({
				action: 'restore',
				secretName: 'all',
				projectId: targetProjectId,
				developer: process.env.USER || 'unknown',
				success: results.failed.length === 0,
			});

			logger.success('Restore operation completed!');
		} catch (error) {
			logger.error('Failed to restore secrets:', error);
			process.exit(1);
		}
	});

export { secretsCommand };
