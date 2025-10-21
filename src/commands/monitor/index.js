/**
 * Monitoring Commands
 * 
 * Unified monitoring and inspection for Firebase functions and deployments
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import { Logger } from '../../core/logger.js';
import { LocalDeploymentTracker } from '../../utils/deploymentTracker.js';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const monitorCommand = new Command('monitor');

// Monitor functions command
monitorCommand
  .command('functions')
  .description('Monitor Firebase functions status')
  .option('-p, --project <projectId>', 'Project ID')
  .option('--watch', 'Watch mode - continuously monitor')
  .option('--function <functionName>', 'Specific function to monitor')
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

      logger.info(`Monitoring functions in project ${projectId}...`);

      const monitorFunctions = async () => {
        try {
          // Get function list
          const { stdout: functionsList } = await execAsync(`firebase functions:list --project=${projectId} --json`);
          const functions = JSON.parse(functionsList);

          if (functions.length === 0) {
            logger.info('No functions found');
            return;
          }

          logger.info(`Found ${functions.length} functions:`);
          
          for (const func of functions) {
            const status = func.status || 'Unknown';
            const statusColor = status === 'ACTIVE' ? 'green' : status === 'ERROR' ? 'red' : 'yellow';
            
            logger.info(`  ${func.name}: ${status}`);
            
            if (options.function && func.name === options.function) {
              // Get detailed info for specific function
              try {
                const { stdout: functionInfo } = await execAsync(`firebase functions:describe ${func.name} --project=${projectId} --json`);
                const details = JSON.parse(functionInfo);
                
                logger.info(`    Runtime: ${details.runtime || 'Unknown'}`);
                logger.info(`    Memory: ${details.availableMemoryMb || 'Unknown'}MB`);
                logger.info(`    Timeout: ${details.timeout || 'Unknown'}s`);
                logger.info(`    Region: ${details.region || 'Unknown'}`);
              } catch (error) {
                logger.warn(`    Could not get details for ${func.name}`);
              }
            }
          }

        } catch (error) {
          logger.error('Failed to monitor functions:', error);
        }
      };

      if (options.watch) {
        logger.info('Starting watch mode (press Ctrl+C to stop)...');
        await monitorFunctions();
        
        const interval = setInterval(async () => {
          console.log('\n--- Refreshing function status ---');
          await monitorFunctions();
        }, 30000); // Refresh every 30 seconds

        // Handle Ctrl+C
        process.on('SIGINT', () => {
          clearInterval(interval);
          logger.info('\nStopped monitoring');
          process.exit(0);
        });
      } else {
        await monitorFunctions();
      }

    } catch (error) {
      logger.error('Function monitoring failed:', error);
      process.exit(1);
    }
  });

// Monitor logs command
monitorCommand
  .command('logs')
  .description('Check Firebase function logs')
  .option('-p, --project <projectId>', 'Project ID')
  .option('-f, --function <functionName>', 'Function name')
  .option('--lines <number>', 'Number of log lines to show', '50')
  .option('--follow', 'Follow logs in real-time')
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

      let functionName = options.function;
      if (!functionName) {
        const { selectedFunction } = await inquirer.prompt([{
          type: 'input',
          name: 'selectedFunction',
          message: 'Enter function name:'
        }]);
        functionName = selectedFunction;
      }

      logger.info(`Checking logs for function ${functionName} in project ${projectId}...`);

      const logCommand = `firebase functions:log ${functionName} --project=${projectId} --lines=${options.lines}`;
      
      if (options.follow) {
        logger.info('Following logs (press Ctrl+C to stop)...');
        const { spawn } = await import('child_process');
        
        const logProcess = spawn('firebase', ['functions:log', functionName, '--project', projectId, '--follow'], {
          stdio: 'inherit'
        });

        logProcess.on('close', (code) => {
          logger.info('Log following stopped');
        });

        // Handle Ctrl+C
        process.on('SIGINT', () => {
          logProcess.kill();
          logger.info('\nStopped following logs');
          process.exit(0);
        });
      } else {
        const { stdout } = await execAsync(logCommand);
        console.log(stdout);
      }

    } catch (error) {
      logger.error('Log monitoring failed:', error);
      process.exit(1);
    }
  });

// Monitor status command
monitorCommand
  .command('status')
  .description('Check overall project status')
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

      await auth.authenticate(projectId);

      logger.info(`Checking project status for ${projectId}...`);

      // Check Firebase project status
      try {
        const { stdout: projectInfo } = await execAsync(`firebase projects:list --json`);
        const projects = JSON.parse(projectInfo);
        const currentProject = projects.find(p => p.projectId === projectId);
        
        if (currentProject) {
          logger.info(`Firebase Project: ${currentProject.displayName} (${currentProject.projectId})`);
          logger.info(`Status: ${currentProject.state || 'Active'}`);
        }
      } catch (error) {
        logger.warn('Could not get Firebase project info');
      }

      // Check gcloud project
      try {
        const { stdout: gcloudProject } = await execAsync('gcloud config get-value project');
        logger.info(`gcloud Project: ${gcloudProject.trim()}`);
      } catch (error) {
        logger.warn('Could not get gcloud project info');
      }

      // Check functions status
      try {
        const { stdout: functionsList } = await execAsync(`firebase functions:list --project=${projectId} --json`);
        const functions = JSON.parse(functionsList);
        
        logger.info(`Functions: ${functions.length} total`);
        
        const activeFunctions = functions.filter(f => f.status === 'ACTIVE').length;
        const errorFunctions = functions.filter(f => f.status === 'ERROR').length;
        
        logger.info(`  Active: ${activeFunctions}`);
        logger.info(`  Errors: ${errorFunctions}`);
        
        if (errorFunctions > 0) {
          logger.warn('Functions with errors:');
          functions.filter(f => f.status === 'ERROR').forEach(f => {
            logger.warn(`  - ${f.name}`);
          });
        }
      } catch (error) {
        logger.warn('Could not get functions status');
      }

      // Check hosting status
      try {
        const { stdout: hostingInfo } = await execAsync(`firebase hosting:sites:list --project=${projectId} --json`);
        const sites = JSON.parse(hostingInfo);
        
        logger.info(`Hosting Sites: ${sites.length} total`);
        sites.forEach(site => {
          logger.info(`  - ${site.siteId}: ${site.defaultUrl || 'No URL'}`);
        });
      } catch (error) {
        logger.warn('Could not get hosting status');
      }

      logger.success('Project status check completed');

    } catch (error) {
      logger.error('Status check failed:', error);
      process.exit(1);
    }
  });

// Monitor deployments command
monitorCommand
  .command('deployments')
  .description('View deployment history')
  .option('-p, --project <projectId>', 'Project ID')
  .option('--limit <number>', 'Number of deployments to show', '10')
  .option('--environment <env>', 'Filter by environment')
  .option('--status <status>', 'Filter by status (completed/failed/in_progress)')
  .option('--export <format>', 'Export format (json/csv)')
  .action(async (options) => {
    const { config, logger } = global.gcpTools;
    
    try {
      const deploymentTracker = new LocalDeploymentTracker(config);
      
      const listOptions = {
        limit: parseInt(options.limit),
        environment: options.environment,
        status: options.status
      };

      logger.info('Loading deployment history...');
      
      const deployments = await deploymentTracker.listDeployments(listOptions);
      
      if (deployments.length === 0) {
        logger.info('No deployments found');
        return;
      }

      if (options.export) {
        const exportPath = await deploymentTracker.exportDeployments(options.export, listOptions);
        if (exportPath) {
          logger.success(`Deployments exported to: ${exportPath}`);
        }
        return;
      }

      logger.info(`Found ${deployments.length} deployments:`);
      console.log('');

      deployments.forEach((deployment, index) => {
        const startTime = new Date(deployment.startTime).toLocaleString();
        const duration = deployment.duration ? `${Math.round(deployment.duration / 1000)}s` : 'N/A';
        const statusIcon = deployment.status === 'completed' ? '✅' : 
                          deployment.status === 'failed' ? '❌' : '🔄';
        
        console.log(`${index + 1}. ${statusIcon} ${deployment.id}`);
        console.log(`   Environment: ${deployment.environment}`);
        console.log(`   Deployer: ${deployment.deployer}`);
        console.log(`   Project: ${deployment.projectId}`);
        console.log(`   Started: ${startTime}`);
        console.log(`   Duration: ${duration}`);
        console.log(`   Status: ${deployment.status}`);
        
        if (deployment.functions && deployment.functions.deployed.length > 0) {
          console.log(`   Deployed: ${deployment.functions.deployed.length} functions`);
        }
        
        if (deployment.functions && deployment.functions.failed.length > 0) {
          console.log(`   Failed: ${deployment.functions.failed.length} functions`);
        }
        
        if (deployment.finalMessage) {
          console.log(`   Message: ${deployment.finalMessage}`);
        }
        
        console.log('');
      });

      // Show statistics
      const stats = await deploymentTracker.getStatistics();
      if (stats) {
        logger.info('Deployment Statistics:');
        logger.info(`  Total: ${stats.total}`);
        logger.info(`  Completed: ${stats.completed}`);
        logger.info(`  Failed: ${stats.failed}`);
        logger.info(`  In Progress: ${stats.inProgress}`);
        
        if (stats.averageDuration > 0) {
          logger.info(`  Average Duration: ${Math.round(stats.averageDuration / 1000)}s`);
        }
        
        if (Object.keys(stats.environments).length > 0) {
          logger.info('  By Environment:');
          Object.entries(stats.environments).forEach(([env, envStats]) => {
            logger.info(`    ${env}: ${envStats.completed}/${envStats.total} completed`);
          });
        }
      }

    } catch (error) {
      logger.error('Failed to load deployment history:', error);
      process.exit(1);
    }
  });

// Monitor failures command
monitorCommand
  .command('failures')
  .description('Monitor deployment failures')
  .option('-p, --project <projectId>', 'Project ID')
  .option('--days <number>', 'Number of days to look back', '7')
  .action(async (options) => {
    const { config, logger } = global.gcpTools;
    
    try {
      const deploymentTracker = new LocalDeploymentTracker(config);
      
      logger.info('Loading recent deployment failures...');
      
      const deployments = await deploymentTracker.listDeployments({
        status: 'failed',
        limit: 50
      });
      
      if (deployments.length === 0) {
        logger.info('No recent failures found');
        return;
      }

      logger.info(`Found ${deployments.length} recent failures:`);
      console.log('');

      deployments.forEach((deployment, index) => {
        const startTime = new Date(deployment.startTime).toLocaleString();
        
        console.log(`${index + 1}. ❌ ${deployment.id}`);
        console.log(`   Environment: ${deployment.environment}`);
        console.log(`   Deployer: ${deployment.deployer}`);
        console.log(`   Project: ${deployment.projectId}`);
        console.log(`   Started: ${startTime}`);
        console.log(`   Message: ${deployment.finalMessage || 'No message'}`);
        
        if (deployment.functions && deployment.functions.failed.length > 0) {
          console.log(`   Failed Functions:`);
          deployment.functions.failed.forEach(func => {
            console.log(`     - ${func.name}: ${func.details.error || 'Unknown error'}`);
          });
        }
        
        // Show recent actions/errors
        const recentActions = deployment.actions.slice(-3);
        if (recentActions.length > 0) {
          console.log(`   Recent Actions:`);
          recentActions.forEach(action => {
            const time = new Date(action.timestamp).toLocaleTimeString();
            console.log(`     [${time}] ${action.action}`);
          });
        }
        
        console.log('');
      });

    } catch (error) {
      logger.error('Failed to load deployment failures:', error);
      process.exit(1);
    }
  });

export { monitorCommand };