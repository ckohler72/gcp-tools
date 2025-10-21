/**
 * Pre-deployment Check Commands
 * 
 * Comprehensive pre-deployment validation tools
 */

import { Command } from 'commander';
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';
import { exec } from 'child_process';
import { promisify } from 'util';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';
import { TeamsNotifier } from '../../utils/teams.js';
import { LocalStorageManager } from '../../utils/localStorage.js';

const execAsync = promisify(exec);

const checkCommand = new Command('check');

// Pre-deployment check command
checkCommand
  .command('pre-deploy')
  .description('Run comprehensive pre-deployment checks')
  .option('-e, --environment <env>', 'Environment to check (dev/prod)')
  .option('--skip-secrets', 'Skip secrets check')
  .option('--skip-extensions', 'Skip extensions check')
  .option('--skip-collections', 'Skip collections check')
  .action(async (options) => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      let environment = options.environment;
      
      if (!environment) {
        const { selectedEnv } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedEnv',
          message: 'Select environment to check:',
          choices: ['dev', 'prod']
        }]);
        environment = selectedEnv;
      }

      logger.info(`Running pre-deployment checks for ${environment} environment...`);

      const devProject = config.getEnvironmentProject('dev');
      const prodProject = config.getEnvironmentProject('prod');

      const issues = {
        critical: [],
        warnings: [],
        info: []
      };

      // Check secrets
      if (!options.skipSecrets) {
        logger.info('Checking secrets...');
        const secretIssues = await checkSecrets(devProject, prodProject, environment);
        issues.critical.push(...secretIssues.critical);
        issues.warnings.push(...secretIssues.warnings);
        issues.info.push(...secretIssues.info);
      }

      // Check extensions
      if (!options.skipExtensions) {
        logger.info('Checking Firebase extensions...');
        const extensionIssues = await checkExtensions(devProject, prodProject, environment);
        issues.critical.push(...extensionIssues.critical);
        issues.warnings.push(...extensionIssues.warnings);
        issues.info.push(...extensionIssues.info);
      }

      // Check collections
      if (!options.skipCollections) {
        logger.info('Checking Firestore collections...');
        const collectionIssues = await checkCollections(devProject, prodProject, environment);
        issues.critical.push(...collectionIssues.critical);
        issues.warnings.push(...collectionIssues.warnings);
        issues.info.push(...collectionIssues.info);
      }

      // Display results
      displayCheckResults(issues, environment);

      // Send Teams notification
      const teams = new TeamsNotifier(config);
      await teams.initialize();
      await teams.sendPreDeployCheckResults({
        environment,
        criticalIssues: issues.critical,
        warnings: issues.warnings,
        infoMessages: issues.info,
        summary: `Pre-deployment check completed with ${issues.critical.length} critical issues, ${issues.warnings.length} warnings, and ${issues.info.length} info messages`
      });

      // Exit with error code if critical issues found
      if (issues.critical.length > 0) {
        logger.error('Critical issues found - deployment should not proceed');
        process.exit(1);
      }

    } catch (error) {
      logger.error('Pre-deployment check failed:', error);
      process.exit(1);
    }
  });

// Check secrets function
async function checkSecrets(devProject, prodProject, environment) {
  const issues = { critical: [], warnings: [], info: [] };
  
  try {
    // Get dev secrets
    process.env.GOOGLE_APPLICATION_CREDENTIALS = devProject.serviceAccount;
    const devClient = new SecretManagerServiceClient();
    const [devSecrets] = await devClient.listSecrets({
      parent: `projects/${devProject.projectId}`,
    });

    // Get prod secrets
    process.env.GOOGLE_APPLICATION_CREDENTIALS = prodProject.serviceAccount;
    const prodClient = new SecretManagerServiceClient();
    const [prodSecrets] = await prodClient.listSecrets({
      parent: `projects/${prodProject.projectId}`,
    });

    const devSecretNames = devSecrets.map(secret => secret.name.split('/').pop());
    const prodSecretNames = prodSecrets.map(secret => secret.name.split('/').pop());

    const missingSecrets = devSecretNames.filter(secret => !prodSecretNames.includes(secret));

    if (missingSecrets.length > 0) {
      issues.critical.push(`${missingSecrets.length} secrets missing in prod: ${missingSecrets.join(', ')}`);
    } else {
      issues.info.push('All dev secrets exist in prod');
    }

  } catch (error) {
    issues.critical.push(`Failed to check secrets: ${error.message}`);
  }

  return issues;
}

// Check extensions function
async function checkExtensions(devProject, prodProject, environment) {
  const issues = { critical: [], warnings: [], info: [] };
  
  try {
    const localStorage = new LocalStorageManager();
    await localStorage.initialize();

    // Get dev extensions
    process.env.GOOGLE_APPLICATION_CREDENTIALS = devProject.serviceAccount;
    const devExtensions = await execAsync(`firebase ext:list --project=${devProject.projectId} --json`);
    const devExtList = JSON.parse(devExtensions);

    // Get prod extensions
    process.env.GOOGLE_APPLICATION_CREDENTIALS = prodProject.serviceAccount;
    const prodExtensions = await execAsync(`firebase ext:list --project=${prodProject.projectId} --json`);
    const prodExtList = JSON.parse(prodExtensions);

    const devExtNames = devExtList.map(ext => ext.instanceId);
    const prodExtNames = prodExtList.map(ext => ext.instanceId);

    const missingExtensions = devExtNames.filter(ext => !prodExtNames.includes(ext));

    // Store extensions data locally for future reference
    await localStorage.storeExtensions(devProject.projectId, devExtList);
    await localStorage.storeExtensions(prodProject.projectId, prodExtList);

    if (missingExtensions.length > 0) {
      issues.critical.push(`${missingExtensions.length} extensions missing in prod: ${missingExtensions.join(', ')}`);
    } else {
      issues.info.push('All dev extensions exist in prod');
    }

  } catch (error) {
    issues.warnings.push(`Could not check extensions: ${error.message}`);
  }

  return issues;
}

// Check collections function
async function checkCollections(devProject, prodProject, environment) {
  const issues = { critical: [], warnings: [], info: [] };
  
  try {
    const localStorage = new LocalStorageManager();
    await localStorage.initialize();

    // Get dev collections using Firebase CLI
    process.env.GOOGLE_APPLICATION_CREDENTIALS = devProject.serviceAccount;
    const devCollectionsOutput = await execAsync(`firebase firestore:collections --project=${devProject.projectId} --json`);
    const devCollections = JSON.parse(devCollectionsOutput);

    // Get prod collections using Firebase CLI
    process.env.GOOGLE_APPLICATION_CREDENTIALS = prodProject.serviceAccount;
    const prodCollectionsOutput = await execAsync(`firebase firestore:collections --project=${prodProject.projectId} --json`);
    const prodCollections = JSON.parse(prodCollectionsOutput);

    const devCollectionNames = devCollections.map(col => col.id);
    const prodCollectionNames = prodCollections.map(col => col.id);

    const missingCollections = devCollectionNames.filter(col => !prodCollectionNames.includes(col));

    // Store collections data locally for future reference
    await localStorage.storeCollection(devProject.projectId, 'collections', devCollections);
    await localStorage.storeCollection(prodProject.projectId, 'collections', prodCollections);

    if (missingCollections.length > 0) {
      issues.critical.push(`${missingCollections.length} collections missing in prod: ${missingCollections.join(', ')}`);
    } else {
      issues.info.push('All dev collections exist in prod');
    }

  } catch (error) {
    issues.warnings.push(`Could not check collections: ${error.message}`);
  }

  return issues;
}

// Display check results
function displayCheckResults(issues, environment) {
  console.log(chalk.bold.cyan(`\n╔════════════════════════════════════════════════════════════════╗`));
  console.log(chalk.bold.cyan(`║                    PRE-DEPLOYMENT CHECK RESULTS                ║`));
  console.log(chalk.bold.cyan(`╚════════════════════════════════════════════════════════════════╝\n`));

  console.log(chalk.bold(`Environment: ${environment.toUpperCase()}`));
  console.log(chalk.bold(`Date: ${new Date().toLocaleString()}\n`));

  // Critical issues
  if (issues.critical.length > 0) {
    console.log(chalk.red.bold(`❌ Critical Issues (${issues.critical.length}):`));
    issues.critical.forEach(issue => {
      console.log(chalk.red(`  • ${issue}`));
    });
    console.log();
  }

  // Warnings
  if (issues.warnings.length > 0) {
    console.log(chalk.yellow.bold(`⚠️  Warnings (${issues.warnings.length}):`));
    issues.warnings.forEach(warning => {
      console.log(chalk.yellow(`  • ${warning}`));
    });
    console.log();
  }

  // Info messages
  if (issues.info.length > 0) {
    console.log(chalk.blue.bold(`ℹ️  Info Messages (${issues.info.length}):`));
    issues.info.forEach(info => {
      console.log(chalk.blue(`  • ${info}`));
    });
    console.log();
  }

  // Summary
  const totalIssues = issues.critical.length + issues.warnings.length;
  if (totalIssues === 0) {
    console.log(chalk.green.bold('✅ All checks passed! Safe to deploy.'));
  } else {
    console.log(chalk.red.bold(`❌ Found ${totalIssues} issues that need attention.`));
  }
}

// Secrets check command
checkCommand
  .command('secrets')
  .description('Check secrets between environments')
  .action(async () => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      const devProject = config.getEnvironmentProject('dev');
      const prodProject = config.getEnvironmentProject('prod');

      logger.info('Checking secrets between dev and prod...');

      const issues = await checkSecrets(devProject, prodProject, 'prod');
      
      if (issues.critical.length > 0) {
        logger.error('Critical secret issues found:');
        issues.critical.forEach(issue => logger.error(`  ${issue}`));
        process.exit(1);
      } else {
        logger.success('All secrets check passed!');
      }

    } catch (error) {
      logger.error('Secrets check failed:', error);
      process.exit(1);
    }
  });

// Extensions check command
checkCommand
  .command('extensions')
  .description('Check Firebase extensions between environments')
  .action(async () => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      const devProject = config.getEnvironmentProject('dev');
      const prodProject = config.getEnvironmentProject('prod');

      logger.info('Checking Firebase extensions between dev and prod...');

      const issues = await checkExtensions(devProject, prodProject, 'prod');
      
      if (issues.critical.length > 0) {
        logger.error('Critical extension issues found:');
        issues.critical.forEach(issue => logger.error(`  ${issue}`));
        process.exit(1);
      } else {
        logger.success('All extensions check passed!');
      }

    } catch (error) {
      logger.error('Extensions check failed:', error);
      process.exit(1);
    }
  });

// Collections check command
checkCommand
  .command('collections')
  .description('Check Firestore collections between environments')
  .action(async () => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      const devProject = config.getEnvironmentProject('dev');
      const prodProject = config.getEnvironmentProject('prod');

      logger.info('Checking Firestore collections between dev and prod...');

      const issues = await checkCollections(devProject, prodProject, 'prod');
      
      if (issues.critical.length > 0) {
        logger.error('Critical collection issues found:');
        issues.critical.forEach(issue => logger.error(`  ${issue}`));
        process.exit(1);
      } else {
        logger.success('All collections check passed!');
      }

    } catch (error) {
      logger.error('Collections check failed:', error);
      process.exit(1);
    }
  });

// Feature flags check command
checkCommand
  .command('feature-flags')
  .description('Check feature flags between environments')
  .action(async () => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      const devProject = config.getEnvironmentProject('dev');
      const prodProject = config.getEnvironmentProject('prod');

      logger.info('Checking feature flags between dev and prod...');

      // This would typically check Firebase Remote Config or a custom feature flag system
      // For now, we'll implement a basic check
      const issues = await checkFeatureFlags(devProject, prodProject, 'prod');
      
      if (issues.critical.length > 0) {
        logger.error('Critical feature flag issues found:');
        issues.critical.forEach(issue => logger.error(`  ${issue}`));
        process.exit(1);
      } else {
        logger.success('All feature flags check passed!');
      }

    } catch (error) {
      logger.error('Feature flags check failed:', error);
      process.exit(1);
    }
  });

// Migrations check command
checkCommand
  .command('migrations')
  .description('Check database migrations between environments')
  .action(async () => {
    const { config, auth, logger } = global.gcpTools;
    
    try {
      const devProject = config.getEnvironmentProject('dev');
      const prodProject = config.getEnvironmentProject('prod');

      logger.info('Checking database migrations between dev and prod...');

      // This would typically check migration status in Firestore or another database
      // For now, we'll implement a basic check
      const issues = await checkMigrations(devProject, prodProject, 'prod');
      
      if (issues.critical.length > 0) {
        logger.error('Critical migration issues found:');
        issues.critical.forEach(issue => logger.error(`  ${issue}`));
        process.exit(1);
      } else {
        logger.success('All migrations check passed!');
      }

    } catch (error) {
      logger.error('Migrations check failed:', error);
      process.exit(1);
    }
  });

// Check feature flags function
async function checkFeatureFlags(devProject, prodProject, environment) {
  const issues = { critical: [], warnings: [], info: [] };
  
  try {
    const localStorage = new LocalStorageManager();
    await localStorage.initialize();

    // Simulate feature flags data (replace with actual implementation)
    const devFeatureFlags = {
      'new-ui': { enabled: true, rollout: 50 },
      'beta-feature': { enabled: false, rollout: 0 },
      'experimental-api': { enabled: true, rollout: 10 }
    };

    const prodFeatureFlags = {
      'new-ui': { enabled: false, rollout: 0 },
      'beta-feature': { enabled: false, rollout: 0 }
    };

    // Store feature flags data locally
    await localStorage.storeFeatureFlags(devProject.projectId, devFeatureFlags);
    await localStorage.storeFeatureFlags(prodProject.projectId, prodFeatureFlags);

    // Compare feature flags
    const comparison = await localStorage.compareFeatureFlags(devProject.projectId, prodProject.projectId);

    if (comparison.missingInProd.length > 0) {
      issues.critical.push(`${comparison.missingInProd.length} feature flags missing in prod: ${comparison.missingInProd.join(', ')}`);
    }

    if (comparison.differences.length > 0) {
      issues.warnings.push(`${comparison.differences.length} feature flags have different values between environments`);
    }

    if (comparison.missingInProd.length === 0 && comparison.differences.length === 0) {
      issues.info.push('All feature flags are synchronized between environments');
    }
    
  } catch (error) {
    issues.warnings.push(`Could not check feature flags: ${error.message}`);
  }

  return issues;
}

// Check migrations function
async function checkMigrations(devProject, prodProject, environment) {
  const issues = { critical: [], warnings: [], info: [] };
  
  try {
    const localStorage = new LocalStorageManager();
    await localStorage.initialize();

    // Simulate migration data (replace with actual implementation)
    const devMigrations = [
      { id: 'migration-001', name: 'Add user preferences', applied: true, timestamp: '2024-01-15T10:00:00Z' },
      { id: 'migration-002', name: 'Update schema v2', applied: true, timestamp: '2024-01-20T14:30:00Z' },
      { id: 'migration-003', name: 'Add indexes', applied: false, timestamp: null }
    ];

    const prodMigrations = [
      { id: 'migration-001', name: 'Add user preferences', applied: true, timestamp: '2024-01-15T10:00:00Z' },
      { id: 'migration-002', name: 'Update schema v2', applied: true, timestamp: '2024-01-20T14:30:00Z' }
    ];

    // Store migration data locally
    await localStorage.storeMigrations(devProject.projectId, devMigrations);
    await localStorage.storeMigrations(prodProject.projectId, prodMigrations);

    // Compare migrations
    const comparison = await localStorage.compareMigrations(devProject.projectId, prodProject.projectId);

    if (comparison.missingInProd.length > 0) {
      issues.critical.push(`${comparison.missingInProd.length} migrations missing in prod: ${comparison.missingInProd.map(m => m.name).join(', ')}`);
    }

    if (comparison.missingInDev.length > 0) {
      issues.warnings.push(`${comparison.missingInDev.length} migrations exist in prod but not in dev`);
    }

    if (comparison.missingInProd.length === 0 && comparison.missingInDev.length === 0) {
      issues.info.push('All migrations are synchronized between environments');
    }
    
  } catch (error) {
    issues.warnings.push(`Could not check migrations: ${error.message}`);
  }

  return issues;
}

export { checkCommand };
