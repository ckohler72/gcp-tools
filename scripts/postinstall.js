#!/usr/bin/env node
/** @format */

// GCP Tools Post-Installation Script
// This script runs after npm installation to help users set up the tool

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import chalk from 'chalk';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log(chalk.blue('🚀 GCP Tools Setup'));
console.log(chalk.blue('=================='));

// Check if Node.js is installed
try {
	const nodeVersion = process.version;
	console.log(chalk.green(`✅ Node.js ${nodeVersion} detected`));
} catch (error) {
	console.log(
		chalk.red('❌ Node.js is not installed. Please install Node.js 18+ first.')
	);
	process.exit(1);
}

// Check if gcloud is installed
try {
	execSync('gcloud --version', { stdio: 'pipe' });
	console.log(chalk.green('✅ Google Cloud SDK detected'));
} catch (error) {
	console.log(chalk.yellow('⚠️  Google Cloud SDK (gcloud) is not installed.'));
	console.log(
		chalk.yellow(
			'   Please install it from: https://cloud.google.com/sdk/docs/install'
		)
	);
}

// Check if Firebase CLI is installed
try {
	execSync('firebase --version', { stdio: 'pipe' });
	console.log(chalk.green('✅ Firebase CLI detected'));
} catch (error) {
	console.log(chalk.yellow('⚠️  Firebase CLI is not installed.'));
	console.log(
		chalk.yellow('   Please install it with: npm install -g firebase-tools')
	);
}

// Create config directory
const configDir = path.join(process.cwd(), '.gcp-tools');
if (!fs.existsSync(configDir)) {
	fs.mkdirSync(configDir, { recursive: true });
}

// Create example configuration
const configFile = path.join(process.cwd(), '.gcp-tools.json');
if (!fs.existsSync(configFile)) {
	const exampleConfig = {
		'example-dev': {
			projectId: 'your-dev-project-id',
			region: 'us-central1',
			serviceAccount: '/path/to/dev-service-account.json',
			firebaseAlias: 'your-dev-project-id',
			environment: 'development',
		},
		'example-prod': {
			projectId: 'your-prod-project-id',
			region: 'us-central1',
			serviceAccount: '/path/to/prod-service-account.json',
			firebaseAlias: 'your-prod-project-id',
			environment: 'production',
		},
		teamsWebhookUrl: 'https://your-teams-webhook-url',
	};

	fs.writeFileSync(configFile, JSON.stringify(exampleConfig, null, 2));
	console.log(chalk.green(`✅ Configuration file created at: ${configFile}`));
} else {
	console.log(
		chalk.green(`✅ Configuration file already exists at: ${configFile}`)
	);
}

console.log('');
console.log(chalk.green('🎉 Setup Complete!'));
console.log('');
console.log(chalk.cyan('Next steps:'));
console.log(
	chalk.white('1. Initialize configuration: ') +
		chalk.blue('npx gcp-tools init')
);
console.log(
	chalk.white('2. Set up authentication: ') +
		chalk.blue('npx gcp-tools auth setup-all')
);
console.log(
	chalk.white('3. Test the installation: ') + chalk.blue('npx gcp-tools --help')
);
console.log('');
console.log(
	chalk.white('For more information, visit: ') +
		chalk.blue('https://github.com/ckohler72/gcp-tools')
);
