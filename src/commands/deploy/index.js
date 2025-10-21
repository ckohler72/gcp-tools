/**
 * Deployment Commands
 * 
 * Unified deployment management for Firebase functions, hosting, and other services
 */

import { Command } from 'commander';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { TeamsNotifier } from '../../utils/teams.js';
import { LocalDeploymentTracker } from '../../utils/deploymentTracker.js';

const execAsync = promisify(exec);

const deployCommand = new Command('deploy');

// Helper function to run Firebase commands
const runFirebaseCommand = (args, showOutput = false) => {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    
    const firebaseProcess = spawn('firebase', args, {
      env: { ...process.env },
      stdio: showOutput ? ['inherit', 'pipe', 'pipe'] : ['pipe', 'pipe', 'pipe']
    });
    
    firebaseProcess.stdout.on('data', (data) => {
      const text = data.toString();
      stdout += text;
      if (showOutput) {
        process.stdout.write(text);
      }
    });
    
    firebaseProcess.stderr.on('data', (data) => {
      const text = data.toString();
      stderr += text;
      if (showOutput) {
        process.stderr.write(text);
      }
    });
    
    firebaseProcess.on('close', (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(stderr || `Command failed with exit code ${code}`));
      }
    });
    
    firebaseProcess.on('error', (error) => {
      reject(error);
    });
  });
};

// Deploy functions command
deployCommand
  .command('functions')
  .description('Deploy Firebase functions')
  .option('-e, --environment <env>', 'Environment (dev/prod)')
  .option('-f, --functions <functions>', 'Specific functions to deploy (comma-separated)')
  .option('--skip-tests', 'Skip function tests')
  .option('--force', 'Force deployment without confirmation')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      let environment = options.environment;
      
      if (!environment) {
        const { selectedEnv } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedEnv',
          message: 'Select environment:',
          choices: ['dev', 'prod']
        }]);
        environment = selectedEnv;
      }

      const project = config.getEnvironmentProject(environment);
      await auth.authenticate(project.projectId);

      logger.info(`Deploying functions to ${environment} environment...`);

      // Initialize deployment tracking
      const deploymentTracker = new LocalDeploymentTracker(config);
      const deploymentId = await deploymentTracker.initializeDeployment({
        environment,
        deployer: process.env.USER || 'Unknown',
        branch: 'unknown',
        projectId: project.projectId
      });

      // Get functions to deploy
      let functionsToDeploy = [];
      if (options.functions) {
        functionsToDeploy = options.functions.split(',');
      } else {
        // List available functions
        try {
          const functionsList = await runFirebaseCommand(['functions:list', '--json']);
          const functions = JSON.parse(functionsList);
          functionsToDeploy = functions.map(f => f.name);
        } catch (error) {
          logger.warn('Could not list functions, will deploy all');
        }
      }

      if (functionsToDeploy.length === 0) {
        logger.warn('No functions found to deploy');
        await deploymentTracker.finalizeDeployment(false, 'No functions found to deploy');
        return;
      }

      logger.info(`Functions to deploy: ${functionsToDeploy.join(', ')}`);

      if (!options.force) {
        const { confirm } = await inquirer.prompt([{
          type: 'confirm',
          name: 'confirm',
          message: `Deploy ${functionsToDeploy.length} functions to ${environment}?`,
          default: false
        }]);

        if (!confirm) {
          logger.info('Deployment cancelled');
          await deploymentTracker.finalizeDeployment(false, 'Deployment cancelled by user');
          return;
        }
      }

      // Log deployment start
      await deploymentTracker.logAction('deployment_started', {
        functions: functionsToDeploy,
        environment,
        projectId: project.projectId
      });

      // Send Teams notification
      const teams = new TeamsNotifier(config);
      await teams.initialize();
      await teams.sendDeploymentNotification({
        environment,
        deployer: process.env.USER || 'Unknown',
        branch: 'unknown',
        status: 'in_progress',
        message: `Starting functions deployment`,
        functions: functionsToDeploy
      });

      // Deploy functions
      const spinner = ora('Deploying functions...').start();
      
      try {
        const deployArgs = ['deploy', '--only', 'functions'];
        if (functionsToDeploy.length > 0) {
          deployArgs.push('--only', `functions:${functionsToDeploy.join(',')}`);
        }
        
        await runFirebaseCommand(deployArgs, true);
        
        spinner.succeed('Functions deployed successfully');
        
        // Track successful function deployments
        for (const funcName of functionsToDeploy) {
          await deploymentTracker.trackFunction(funcName, 'deployed', {
            environment,
            projectId: project.projectId
          });
        }

        // Log successful deployment
        await deploymentTracker.logAction('deployment_completed', {
          functions: functionsToDeploy,
          environment,
          projectId: project.projectId
        });

        // Finalize deployment tracking
        await deploymentTracker.finalizeDeployment(true, `Functions deployment completed successfully`);
        
        // Send success notification
        await teams.sendDeploymentNotification({
          environment,
          deployer: process.env.USER || 'Unknown',
          branch: 'unknown',
          status: 'success',
          message: `Functions deployment completed successfully`,
          functions: functionsToDeploy
        });

        logger.success('Functions deployment completed!');

      } catch (error) {
        spinner.fail('Functions deployment failed');
        
        // Track failed function deployments
        for (const funcName of functionsToDeploy) {
          await deploymentTracker.trackFunction(funcName, 'failed', {
            environment,
            projectId: project.projectId,
            error: error.message
          });
        }

        // Log error
        await deploymentTracker.logError(`Functions deployment failed: ${error.message}`, {
          functions: functionsToDeploy,
          environment,
          projectId: project.projectId
        });

        // Finalize deployment tracking
        await deploymentTracker.finalizeDeployment(false, `Functions deployment failed: ${error.message}`);
        
        // Send failure notification
        await teams.sendDeploymentNotification({
          environment,
          deployer: process.env.USER || 'Unknown',
          branch: 'unknown',
          status: 'failed',
          message: `Functions deployment failed: ${error.message}`,
          functions: functionsToDeploy,
          errors: [error.message]
        });

        throw error;
      }

    } catch (error) {
      logger.error('Deployment failed:', error);
      process.exit(1);
    }
  });

// Deploy hosting command
deployCommand
  .command('hosting')
  .description('Deploy Firebase hosting')
  .option('-e, --environment <env>', 'Environment (dev/prod)')
  .option('-m, --message <message>', 'Deployment message')
  .option('--channel <channel>', 'Deploy to specific channel')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      let environment = options.environment;
      
      if (!environment) {
        const { selectedEnv } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedEnv',
          message: 'Select environment:',
          choices: ['dev', 'prod']
        }]);
        environment = selectedEnv;
      }

      const project = config.getEnvironmentProject(environment);
      await auth.authenticate(project.projectId);

      let message = options.message;
      if (!message) {
        const { deployMessage } = await inquirer.prompt([{
          type: 'input',
          name: 'deployMessage',
          message: 'Enter deployment message:'
        }]);
        message = deployMessage;
      }

      logger.info(`Deploying hosting to ${environment} environment...`);

      // Send Teams notification
      const teams = new TeamsNotifier(config);
      await teams.initialize();
      await teams.sendDeploymentNotification({
        environment,
        deployer: process.env.USER || 'Unknown',
        branch: 'unknown',
        status: 'in_progress',
        message: `Starting hosting deployment: ${message}`
      });

      // Deploy hosting
      const spinner = ora('Deploying hosting...').start();
      
      try {
        const deployArgs = ['deploy', '--only', 'hosting', '-m', message];
        
        if (options.channel) {
          deployArgs.push('--only', `hosting:channel:deploy`, options.channel);
        }
        
        await runFirebaseCommand(deployArgs, true);
        
        spinner.succeed('Hosting deployed successfully');
        
        // Send success notification
        await teams.sendDeploymentNotification({
          environment,
          deployer: process.env.USER || 'Unknown',
          branch: 'unknown',
          status: 'success',
          message: `Hosting deployment completed: ${message}`
        });

        logger.success('Hosting deployment completed!');

      } catch (error) {
        spinner.fail('Hosting deployment failed');
        
        // Send failure notification
        await teams.sendDeploymentNotification({
          environment,
          deployer: process.env.USER || 'Unknown',
          branch: 'unknown',
          status: 'failed',
          message: `Hosting deployment failed: ${error.message}`,
          errors: [error.message]
        });

        throw error;
      }

    } catch (error) {
      logger.error('Hosting deployment failed:', error);
      process.exit(1);
    }
  });

// Deploy all command
deployCommand
  .command('all')
  .description('Deploy all Firebase services')
  .option('-e, --environment <env>', 'Environment (dev/prod)')
  .option('-m, --message <message>', 'Deployment message')
  .option('--skip-functions', 'Skip functions deployment')
  .option('--skip-hosting', 'Skip hosting deployment')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      let environment = options.environment;
      
      if (!environment) {
        const { selectedEnv } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedEnv',
          message: 'Select environment:',
          choices: ['dev', 'prod']
        }]);
        environment = selectedEnv;
      }

      const project = config.getEnvironmentProject(environment);
      await auth.authenticate(project.projectId);

      let message = options.message;
      if (!message) {
        const { deployMessage } = await inquirer.prompt([{
          type: 'input',
          name: 'deployMessage',
          message: 'Enter deployment message:'
        }]);
        message = deployMessage;
      }

      logger.info(`Deploying all services to ${environment} environment...`);

      // Send Teams notification
      const teams = new TeamsNotifier(config);
      await teams.initialize();
      await teams.sendDeploymentNotification({
        environment,
        deployer: process.env.USER || 'Unknown',
        branch: 'unknown',
        status: 'in_progress',
        message: `Starting full deployment: ${message}`
      });

      const services = [];
      const errors = [];

      // Deploy Firestore rules
      try {
        logger.info('Deploying Firestore rules...');
        await runFirebaseCommand(['deploy', '--only', 'firestore:rules'], true);
        services.push('Firestore rules');
      } catch (error) {
        logger.error('Failed to deploy Firestore rules:', error);
        errors.push(`Firestore rules: ${error.message}`);
      }

      // Deploy Storage rules
      try {
        logger.info('Deploying Storage rules...');
        await runFirebaseCommand(['deploy', '--only', 'storage'], true);
        services.push('Storage rules');
      } catch (error) {
        logger.error('Failed to deploy Storage rules:', error);
        errors.push(`Storage rules: ${error.message}`);
      }

      // Deploy Firestore indexes
      try {
        logger.info('Deploying Firestore indexes...');
        await runFirebaseCommand(['deploy', '--only', 'firestore:indexes'], true);
        services.push('Firestore indexes');
      } catch (error) {
        logger.error('Failed to deploy Firestore indexes:', error);
        errors.push(`Firestore indexes: ${error.message}`);
      }

      // Deploy functions (if not skipped)
      if (!options.skipFunctions) {
        try {
          logger.info('Deploying functions...');
          await runFirebaseCommand(['deploy', '--only', 'functions'], true);
          services.push('Functions');
        } catch (error) {
          logger.error('Failed to deploy functions:', error);
          errors.push(`Functions: ${error.message}`);
        }
      }

      // Deploy hosting (if not skipped)
      if (!options.skipHosting) {
        try {
          logger.info('Deploying hosting...');
          const deployArgs = ['deploy', '--only', 'hosting', '-m', message];
          await runFirebaseCommand(deployArgs, true);
          services.push('Hosting');
        } catch (error) {
          logger.error('Failed to deploy hosting:', error);
          errors.push(`Hosting: ${error.message}`);
        }
      }

      // Send final notification
      const status = errors.length === 0 ? 'success' : 'failed';
      await teams.sendDeploymentNotification({
        environment,
        deployer: process.env.USER || 'Unknown',
        branch: 'unknown',
        status,
        message: `Full deployment ${status}: ${message}`,
        functions: services,
        errors
      });

      if (errors.length === 0) {
        logger.success('Full deployment completed successfully!');
      } else {
        logger.warn(`Deployment completed with ${errors.length} errors`);
        errors.forEach(error => logger.error(error));
      }

    } catch (error) {
      logger.error('Full deployment failed:', error);
      process.exit(1);
    }
  });

// Deploy gateway command
deployCommand
  .command('gateway')
  .description('Deploy API Gateway')
  .option('-e, --environment <env>', 'Environment (dev/prod)')
  .option('--api-spec <path>', 'Path to OpenAPI spec file')
  .option('--force', 'Force deployment without confirmation')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      let environment = options.environment;
      
      if (!environment) {
        const { selectedEnv } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedEnv',
          message: 'Select environment:',
          choices: ['dev', 'prod']
        }]);
        environment = selectedEnv;
      }

      const project = config.getEnvironmentProject(environment);
      await auth.authenticate(project.projectId);

      logger.info(`Deploying API Gateway to ${environment} environment...`);

      // Send Teams notification
      const teams = new TeamsNotifier(config);
      await teams.initialize();
      await teams.sendDeploymentNotification({
        environment,
        deployer: process.env.USER || 'Unknown',
        branch: 'unknown',
        status: 'in_progress',
        message: `Starting API Gateway deployment`
      });

      const spinner = logger.spinner('Deploying API Gateway...');
      spinner.start();

      try {
        // Enable required services
        spinner.text = 'Enabling API Gateway service...';
        await execAsync('gcloud services enable apigateway.googleapis.com');

        // Generate API spec if not provided
        let apiSpecPath = options.apiSpec;
        if (!apiSpecPath) {
          spinner.text = 'Generating API specification...';
          // This would typically run a script to generate the OpenAPI spec
          // For now, we'll assume it exists or create a placeholder
          apiSpecPath = `./api/titanApiGatewaySpec-${environment}.json`;
        }

        // Create API config
        spinner.text = 'Creating API configuration...';
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const configName = `titan-api-config-${environment}-${timestamp}`;
        
        await execAsync(`gcloud api-gateway api-configs create ${configName} --api=titan-api --openapi-spec=${apiSpecPath} --project=${project.projectId}`);

        // Deploy gateway
        spinner.text = 'Deploying API Gateway...';
        const gatewayName = `titan-gateway-${environment}`;
        
        await execAsync(`gcloud api-gateway gateways create ${gatewayName} --api=titan-api --api-config=${configName} --location=${project.region} --project=${project.projectId}`);

        spinner.succeed('API Gateway deployed successfully');

        // Get gateway URL
        const gatewayInfo = await execAsync(`gcloud api-gateway gateways describe ${gatewayName} --location=${project.region} --project=${project.projectId} --format="value(defaultHostname)"`);
        const gatewayUrl = gatewayInfo.trim();

        // Send success notification
        await teams.sendDeploymentNotification({
          environment,
          deployer: process.env.USER || 'Unknown',
          branch: 'unknown',
          status: 'success',
          message: `API Gateway deployment completed successfully`,
          functions: [`Gateway URL: ${gatewayUrl}`]
        });

        logger.success('API Gateway deployment completed!');
        logger.info(`Gateway URL: ${gatewayUrl}`);

      } catch (error) {
        spinner.fail('API Gateway deployment failed');
        
        // Send failure notification
        await teams.sendDeploymentNotification({
          environment,
          deployer: process.env.USER || 'Unknown',
          branch: 'unknown',
          status: 'failed',
          message: `API Gateway deployment failed: ${error.message}`,
          errors: [error.message]
        });

        throw error;
      }

    } catch (error) {
      logger.error('Gateway deployment failed:', error);
      process.exit(1);
    }
  });

// Deploy Pub/Sub command
deployCommand
  .command('pubsub')
  .description('Deploy Pub/Sub topics')
  .option('-p, --project <projectId>', 'Project ID')
  .option('--topics <topics>', 'Specific topics to deploy (comma-separated)')
  .option('--force', 'Force deployment without confirmation')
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

      await auth.authenticate(projectId);

      logger.info(`Deploying Pub/Sub topics to project ${projectId}...`);

      // Send Teams notification
      const teams = new TeamsNotifier(config);
      await teams.initialize();
      await teams.sendDeploymentNotification({
        environment: projectId.includes('prod') ? 'prod' : 'dev',
        deployer: process.env.USER || 'Unknown',
        branch: 'unknown',
        status: 'in_progress',
        message: `Starting Pub/Sub topics deployment`
      });

      const spinner = logger.spinner('Deploying Pub/Sub topics...');
      spinner.start();

      try {
        // Default topics to deploy
        const defaultTopics = [
          'activate-workflow-manual-actions',
          'onenterpriseaccountchange',
          'onmigrationfilecreate',
          'ontransferfilecreate',
          'onwritemarket',
          'syncaccountplanwithmercury',
          'syncaccountpreferenceswithmercury'
        ];

        let topicsToDeploy = defaultTopics;
        if (options.topics) {
          topicsToDeploy = options.topics.split(',');
        }

        const results = {
          created: [],
          exists: [],
          failed: []
        };

        for (let i = 0; i < topicsToDeploy.length; i++) {
          const topicName = topicsToDeploy[i].trim();
          spinner.text = `Deploying topic ${i + 1}/${topicsToDeploy.length}: ${topicName}`;

          try {
            // Check if topic exists
            try {
              await execAsync(`gcloud pubsub topics describe ${topicName} --project=${projectId}`);
              results.exists.push(topicName);
            } catch (error) {
              // Topic doesn't exist, create it
              await execAsync(`gcloud pubsub topics create ${topicName} --project=${projectId}`);
              results.created.push(topicName);
            }
          } catch (error) {
            results.failed.push({ topic: topicName, error: error.message });
          }
        }

        spinner.succeed('Pub/Sub topics deployment completed');

        // Display results
        logger.info('Deployment Results:');
        logger.info(`  Created: ${results.created.length}`);
        logger.info(`  Already exists: ${results.exists.length}`);
        logger.info(`  Failed: ${results.failed.length}`);

        if (results.created.length > 0) {
          logger.info('Created topics:');
          results.created.forEach(topic => logger.info(`  - ${topic}`));
        }

        if (results.failed.length > 0) {
          logger.warn('Failed topics:');
          results.failed.forEach(f => logger.warn(`  - ${f.topic}: ${f.error}`));
        }

        // Send success notification
        await teams.sendDeploymentNotification({
          environment: projectId.includes('prod') ? 'prod' : 'dev',
          deployer: process.env.USER || 'Unknown',
          branch: 'unknown',
          status: 'success',
          message: `Pub/Sub topics deployment completed`,
          functions: [`Created: ${results.created.length}`, `Exists: ${results.exists.length}`, `Failed: ${results.failed.length}`]
        });

        logger.success('Pub/Sub topics deployment completed!');

      } catch (error) {
        spinner.fail('Pub/Sub topics deployment failed');
        
        // Send failure notification
        await teams.sendDeploymentNotification({
          environment: projectId.includes('prod') ? 'prod' : 'dev',
          deployer: process.env.USER || 'Unknown',
          branch: 'unknown',
          status: 'failed',
          message: `Pub/Sub topics deployment failed: ${error.message}`,
          errors: [error.message]
        });

        throw error;
      }

    } catch (error) {
      logger.error('Pub/Sub deployment failed:', error);
      process.exit(1);
    }
  });

export { deployCommand };
