/**
 * Authentication Commands
 * 
 * Unified authentication management for GCP services
 */

import { Command } from 'commander';
import { exec } from 'child_process';
import { promisify } from 'util';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';

const execAsync = promisify(exec);

const authCommand = new Command('auth');

// Authenticate command
authCommand
  .command('login')
  .description('Authenticate with GCP services')
  .option('-p, --project <projectId>', 'Project ID')
  .option('--account <email>', 'Account email')
  .option('--service-account <path>', 'Service account key path')
  .option('--skip-revoke', 'Skip revoking existing credentials')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      let projectId = options.project;
      
      if (!projectId) {
        const { selectedProject } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedProject',
          message: 'Select project:',
          choices: config.getProjectIds()
        }]);
        projectId = selectedProject;
      }

      logger.info(`Authenticating with project ${projectId}...`);

      const spinner = logger.spinner('Authenticating...');
      spinner.start();

      try {
        // Revoke existing credentials if not skipped
        if (!options.skipRevoke) {
          spinner.text = 'Revoking existing credentials...';
          try {
            await execAsync('gcloud auth revoke --all');
            await execAsync('yes | gcloud auth application-default revoke');
          } catch (error) {
            // Ignore errors - credentials might not exist
          }
        }

        // Authenticate gcloud
        spinner.text = 'Authenticating gcloud...';
        if (options.serviceAccount) {
          process.env.GOOGLE_APPLICATION_CREDENTIALS = options.serviceAccount;
          await execAsync(`gcloud auth activate-service-account --key-file=${options.serviceAccount}`);
        } else {
          await execAsync('gcloud auth login --update-adc');
          if (options.account) {
            await execAsync(`gcloud config set account ${options.account}`);
          }
        }

        // Set project
        spinner.text = 'Setting project...';
        await execAsync(`gcloud config set project ${projectId}`);

        // Authenticate ADC
        spinner.text = 'Setting up Application Default Credentials...';
        if (!options.serviceAccount) {
          await execAsync('gcloud auth application-default login');
        }
        await execAsync(`gcloud auth application-default set-quota-project ${projectId}`);

        // Authenticate Firebase
        spinner.text = 'Authenticating Firebase...';
        try {
          await execAsync('firebase login --reauth');
          await execAsync(`firebase use ${projectId}`);
        } catch (error) {
          logger.warn('Firebase authentication failed - continuing anyway');
        }

        spinner.succeed('Authentication completed successfully');

        // Verify authentication
        logger.info('Verifying authentication...');
        await execAsync('gcloud auth list');
        await execAsync('gcloud config list');
        await execAsync('gcloud auth application-default print-access-token');

        logger.success(`Successfully authenticated with project ${projectId}`);

      } catch (error) {
        spinner.fail('Authentication failed');
        throw error;
      }

    } catch (error) {
      logger.error('Authentication failed:', error);
      process.exit(1);
    }
  });

// Re-authenticate command
authCommand
  .command('reauth')
  .description('Re-authenticate current project')
  .option('-p, --project <projectId>', 'Project ID')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      let projectId = options.project;
      
      if (!projectId) {
        const { selectedProject } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedProject',
          message: 'Select project:',
          choices: config.getProjectIds()
        }]);
        projectId = selectedProject;
      }

      logger.info(`Re-authenticating with project ${projectId}...`);

      const spinner = logger.spinner('Re-authenticating...');
      spinner.start();

      try {
        // Revoke existing credentials
        spinner.text = 'Revoking existing credentials...';
        try {
          await execAsync('gcloud auth revoke --all');
          await execAsync('yes | gcloud auth application-default revoke');
        } catch (error) {
          // Ignore errors
        }

        // Re-authenticate
        spinner.text = 'Re-authenticating...';
        await execAsync('gcloud auth login --update-adc');
        await execAsync(`gcloud config set project ${projectId}`);
        await execAsync('gcloud auth application-default login');
        await execAsync(`gcloud auth application-default set-quota-project ${projectId}`);

        // Re-authenticate Firebase
        spinner.text = 'Re-authenticating Firebase...';
        try {
          await execAsync('firebase login --reauth');
          await execAsync(`firebase use ${projectId}`);
        } catch (error) {
          logger.warn('Firebase re-authentication failed - continuing anyway');
        }

        spinner.succeed('Re-authentication completed successfully');

        logger.success(`Successfully re-authenticated with project ${projectId}`);

      } catch (error) {
        spinner.fail('Re-authentication failed');
        throw error;
      }

    } catch (error) {
      logger.error('Re-authentication failed:', error);
      process.exit(1);
    }
  });

// Status command
authCommand
  .command('status')
  .description('Check authentication status for all projects')
  .action(async () => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      logger.info('Checking authentication status...');

      const projects = config.getProjectIds();
      const status = [];

      for (const projectId of projects) {
        const project = config.getProject(projectId);
        
        try {
          // Check gcloud authentication
          await execAsync('gcloud auth list --filter=status:ACTIVE --format="value(account)"');
          
          // Check ADC authentication
          await execAsync('gcloud auth application-default print-access-token');
          
          // Check Firebase authentication
          try {
            await execAsync('firebase projects:list --json');
            status.push({
              projectId,
              environment: project.environment,
              authenticated: true,
              current: false
            });
          } catch (error) {
            status.push({
              projectId,
              environment: project.environment,
              authenticated: false,
              current: false,
              error: 'Firebase authentication failed'
            });
          }

        } catch (error) {
          status.push({
            projectId,
            environment: project.environment,
            authenticated: false,
            current: false,
            error: error.message
          });
        }
      }

      // Display status
      logger.table(status);

      const authenticatedCount = status.filter(s => s.authenticated).length;
      const totalCount = status.length;

      if (authenticatedCount === totalCount) {
        logger.success(`All ${totalCount} projects are authenticated`);
      } else {
        logger.warn(`${authenticatedCount}/${totalCount} projects are authenticated`);
      }

    } catch (error) {
      logger.error('Failed to check authentication status:', error);
      process.exit(1);
    }
  });

// Switch project command
authCommand
  .command('switch')
  .description('Switch to a different project')
  .option('-p, --project <projectId>', 'Project ID')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      let projectId = options.project;
      
      if (!projectId) {
        const { selectedProject } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedProject',
          message: 'Select project to switch to:',
          choices: config.getProjectIds()
        }]);
        projectId = selectedProject;
      }

      logger.info(`Switching to project ${projectId}...`);

      await auth.switchProject(projectId);

      logger.success(`Successfully switched to project ${projectId}`);

    } catch (error) {
      logger.error('Failed to switch project:', error);
      process.exit(1);
    }
  });

// Setup all projects command
authCommand
  .command('setup-all')
  .description('Setup authentication for all projects')
  .option('--skip-existing', 'Skip projects that are already authenticated')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      logger.info('Setting up authentication for all projects...');

      const results = await auth.setupAllProjects();

      // Display results
      logger.info('Setup Results:');
      results.forEach(result => {
        if (result.success) {
          logger.success(`✅ ${result.projectId}`);
        } else {
          logger.error(`❌ ${result.projectId}: ${result.error}`);
        }
      });

      const successCount = results.filter(r => r.success).length;
      const totalCount = results.length;

      if (successCount === totalCount) {
        logger.success(`All ${totalCount} projects are now authenticated`);
      } else {
        logger.warn(`${successCount}/${totalCount} projects are authenticated`);
      }

    } catch (error) {
      logger.error('Failed to setup authentication:', error);
      process.exit(1);
    }
  });

export { authCommand };
