#!/usr/bin/env node
/** @format */

import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import path from 'path';
import { ConfigManager } from './core/config.js';
import { AuthManager } from './core/auth.js';
import { Logger } from './core/logger.js';

// Import command modules
import { secretsCommand } from './commands/secrets/index.js';
import { deployCommand } from './commands/deploy/index.js';
import { monitorCommand } from './commands/monitor/index.js';
import { checkCommand } from './commands/check/index.js';
import { authCommand } from './commands/auth/index.js';
import { gitlabCommand } from './commands/gitlab/index.js';
import { storageCommand } from './commands/storage/index.js';
import { initCommand } from './commands/init/index.js';
import { setupCommand } from './commands/setup/index.js';

const program = new Command();

// Initialize core systems
const config = new ConfigManager();
const auth = new AuthManager(config);
const logger = new Logger();

// Make core systems globally available
global.gcpTools = {
	config,
	auth,
	logger,
};

// Program configuration
program
	.name('gcp-tools')
	.description(
		'Unified CLI for managing Google Cloud Platform and Firebase projects'
	)
	.version('1.0.0')
	.option(
		'-c, --config <path>',
		'Path to configuration file',
		path.join(process.cwd(), '.gcp-tools.json')
	)
	.option('-v, --verbose', 'Enable verbose logging')
	.option('--no-color', 'Disable colored output');

// Global error handling
program.configureOutput({
	writeErr: (str) => process.stderr.write(str),
	writeOut: (str) => process.stdout.write(str),
});

// Handle uncaught errors
process.on('uncaughtException', (error) => {
	logger.error('Uncaught Exception:', error);
	process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
	logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
	process.exit(1);
});

// Add command groups
program.addCommand(secretsCommand);
program.addCommand(deployCommand);
program.addCommand(monitorCommand);
program.addCommand(checkCommand);
program.addCommand(authCommand);
program.addCommand(gitlabCommand);
program.addCommand(storageCommand);
program.addCommand(initCommand);
program.addCommand(setupCommand);

// Main action
program.action(async (options) => {
	try {
		// Load configuration
		await config.load(options.config);

		// Set verbose mode if requested
		if (options.verbose) {
			process.env.GCP_TOOLS_VERBOSE = 'true';
		}

		// If no command provided, show help
		if (process.argv.length <= 2) {
			program.help();
		}
	} catch (error) {
		logger.error('Failed to initialize GCP Tools:', error);
		process.exit(1);
	}
});

// Parse command line arguments
program.parse();
