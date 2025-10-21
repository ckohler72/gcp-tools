/**
 * Storage Management Commands
 * 
 * Commands for managing local storage operations
 */

import { Command } from 'commander';
import inquirer from 'inquirer';
import { Logger } from '../../core/logger.js';
import { LocalStorageManager } from '../../utils/localStorage.js';

const storageCommand = new Command('storage');

// Storage status command
storageCommand
  .command('status')
  .description('Show local storage status and statistics')
  .action(async () => {
    const { config, logger } = global.gcpTools;
    
    try {
      const localStorage = new LocalStorageManager(config);
      await localStorage.initialize();

      logger.info('Local Storage Status:');
      
      const stats = await localStorage.getStatistics();
      
      logger.info(`Total Files: ${stats.totalFiles}`);
      logger.info(`Total Size: ${Math.round(stats.totalSize / 1024)} KB`);
      logger.info('');
      
      logger.info('Files by Type:');
      Object.entries(stats.byType).forEach(([type, count]) => {
        if (count > 0) {
          logger.info(`  ${type}: ${count} files`);
        }
      });

    } catch (error) {
      logger.error('Failed to get storage status:', error);
      process.exit(1);
    }
  });

// Storage export command
storageCommand
  .command('export')
  .description('Export project data from local storage')
  .option('-p, --project <projectId>', 'Project ID')
  .option('-f, --format <format>', 'Export format (json/csv)', 'json')
  .option('-o, --output <path>', 'Output file path')
  .action(async (options) => {
    const { config, logger } = global.gcpTools;
    
    try {
      let projectId = options.project;
      
      if (!projectId) {
        const { selectedProject } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedProject',
          message: 'Select project to export:',
          choices: config.getProjectIds()
        }]);
        projectId = selectedProject;
      }

      const localStorage = new LocalStorageManager(config);
      await localStorage.initialize();

      logger.info(`Exporting data for project ${projectId}...`);

      const exportPath = await localStorage.exportProjectData(projectId, options.format);
      
      if (exportPath) {
        logger.success(`Data exported to: ${exportPath}`);
      } else {
        logger.error('Export failed');
        process.exit(1);
      }

    } catch (error) {
      logger.error('Export failed:', error);
      process.exit(1);
    }
  });

// Storage cleanup command
storageCommand
  .command('cleanup')
  .description('Clean up old data files')
  .option('-d, --days <days>', 'Number of days to keep data', '30')
  .option('--dry-run', 'Show what would be deleted without actually deleting')
  .action(async (options) => {
    const { logger } = global.gcpTools;
    
    try {
      const localStorage = new LocalStorageManager();
      await localStorage.initialize();

      const daysToKeep = parseInt(options.days);
      
      if (options.dryRun) {
        logger.info(`Dry run: Would clean up data older than ${daysToKeep} days`);
        // In a real implementation, you'd show what would be deleted
        logger.info('Dry run completed - no files were deleted');
      } else {
        logger.info(`Cleaning up data older than ${daysToKeep} days...`);
        
        const deletedCount = await localStorage.cleanupOldData(daysToKeep);
        
        logger.success(`Cleaned up ${deletedCount} old data files`);
      }

    } catch (error) {
      logger.error('Cleanup failed:', error);
      process.exit(1);
    }
  });

// Storage compare command
storageCommand
  .command('compare')
  .description('Compare data between projects')
  .option('-t, --type <type>', 'Data type to compare (collections/extensions/feature-flags/migrations)', 'collections')
  .action(async (options) => {
    const { config, logger } = global.gcpTools;
    
    try {
      const devProject = config.getEnvironmentProject('dev');
      const prodProject = config.getEnvironmentProject('prod');

      const localStorage = new LocalStorageManager(config);
      await localStorage.initialize();

      logger.info(`Comparing ${options.type} between dev and prod...`);

      let comparison;
      switch (options.type) {
        case 'collections':
          comparison = await localStorage.compareCollections(devProject.projectId, prodProject.projectId, 'collections');
          break;
        case 'extensions':
          comparison = await localStorage.compareExtensions(devProject.projectId, prodProject.projectId);
          break;
        case 'feature-flags':
          comparison = await localStorage.compareFeatureFlags(devProject.projectId, prodProject.projectId);
          break;
        case 'migrations':
          comparison = await localStorage.compareMigrations(devProject.projectId, prodProject.projectId);
          break;
        default:
          logger.error(`Unknown comparison type: ${options.type}`);
          process.exit(1);
      }

      // Display comparison results
      logger.info(`Dev ${options.type}: ${comparison.devCount}`);
      logger.info(`Prod ${options.type}: ${comparison.prodCount}`);
      
      if (comparison.missingInProd && comparison.missingInProd.length > 0) {
        logger.warn(`Missing in prod: ${comparison.missingInProd.length}`);
        comparison.missingInProd.forEach(item => {
          logger.warn(`  - ${item.id || item.name || item}`);
        });
      }
      
      if (comparison.missingInDev && comparison.missingInDev.length > 0) {
        logger.warn(`Missing in dev: ${comparison.missingInDev.length}`);
        comparison.missingInDev.forEach(item => {
          logger.warn(`  - ${item.id || item.name || item}`);
        });
      }
      
      if (comparison.differences && comparison.differences.length > 0) {
        logger.warn(`Differences: ${comparison.differences.length}`);
        comparison.differences.forEach(diff => {
          logger.warn(`  - ${diff.key || diff.id}: different values`);
        });
      }

      if ((!comparison.missingInProd || comparison.missingInProd.length === 0) &&
          (!comparison.missingInDev || comparison.missingInDev.length === 0) &&
          (!comparison.differences || comparison.differences.length === 0)) {
        logger.success(`${options.type} are synchronized between environments`);
      }

    } catch (error) {
      logger.error('Comparison failed:', error);
      process.exit(1);
    }
  });

// Storage sync command
storageCommand
  .command('sync')
  .description('Sync data between environments')
  .option('-t, --type <type>', 'Data type to sync (collections/extensions/feature-flags/migrations)', 'collections')
  .option('-s, --source <env>', 'Source environment (dev/prod)', 'dev')
  .option('-d, --destination <env>', 'Destination environment (dev/prod)', 'prod')
  .option('--dry-run', 'Show what would be synced without actually syncing')
  .action(async (options) => {
    const { config, logger } = global.gcpTools;
    
    try {
      const sourceProject = config.getEnvironmentProject(options.source);
      const destProject = config.getEnvironmentProject(options.destination);

      const localStorage = new LocalStorageManager(config);
      await localStorage.initialize();

      logger.info(`Syncing ${options.type} from ${options.source} to ${options.destination}...`);

      if (options.dryRun) {
        logger.info('Dry run mode - no actual sync will be performed');
        
        let comparison;
        switch (options.type) {
          case 'collections':
            comparison = await localStorage.compareCollections(sourceProject.projectId, destProject.projectId, 'collections');
            break;
          case 'extensions':
            comparison = await localStorage.compareExtensions(sourceProject.projectId, destProject.projectId);
            break;
          case 'feature-flags':
            comparison = await localStorage.compareFeatureFlags(sourceProject.projectId, destProject.projectId);
            break;
          case 'migrations':
            comparison = await localStorage.compareMigrations(sourceProject.projectId, destProject.projectId);
            break;
        }

        if (comparison.missingInProd && comparison.missingInProd.length > 0) {
          logger.info(`Would sync ${comparison.missingInProd.length} items to ${options.destination}`);
        } else {
          logger.info('No items need to be synced');
        }
      } else {
        // Actual sync implementation would go here
        logger.info('Sync functionality not yet implemented - use dry-run to preview changes');
      }

    } catch (error) {
      logger.error('Sync failed:', error);
      process.exit(1);
    }
  });

export { storageCommand };
