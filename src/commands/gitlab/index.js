/**
 * GitLab Integration Commands
 * 
 * GitLab integration for commit tracking and CI/CD
 */

import { Command } from 'commander';
import fetch from 'node-fetch';
import inquirer from 'inquirer';
import chalk from 'chalk';
import ora from 'ora';

const gitlabCommand = new Command('gitlab');

// Collect commits command
gitlabCommand
  .command('commits')
  .description('Collect GitLab commits for deployment tracking')
  .option('-b, --branch <branch>', 'Branch name')
  .option('-e, --environment <env>', 'Environment (dev/prod)')
  .option('--since <date>', 'Since date (YYYY-MM-DD)')
  .option('--until <date>', 'Until date (YYYY-MM-DD)')
  .action(async (options) => {
    const { config, logger } = global.gcpTools;
    
    try {
      const gitlabConfig = config.getGitLabConfig();
      
      if (!gitlabConfig.token || !gitlabConfig.projectId) {
        logger.error('GitLab configuration not found. Please configure GitLab settings in config/projects.json');
        process.exit(1);
      }

      let branch = options.branch;
      let environment = options.environment;

      if (!branch) {
        const { selectedBranch } = await inquirer.prompt([{
          type: 'input',
          name: 'selectedBranch',
          message: 'Enter branch name:',
          default: 'main'
        }]);
        branch = selectedBranch;
      }

      if (!environment) {
        const { selectedEnv } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedEnv',
          message: 'Select environment:',
          choices: ['dev', 'prod']
        }]);
        environment = selectedEnv;
      }

      logger.info(`Collecting commits from branch ${branch} for ${environment} environment...`);

      const spinner = logger.spinner('Collecting commits...');
      spinner.start();

      try {
        // Calculate date range
        const until = options.until || new Date().toISOString().split('T')[0];
        const since = options.since || new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        // Fetch commits from GitLab API
        const url = `${gitlabConfig.url}/api/v4/projects/${gitlabConfig.projectId}/repository/commits`;
        const params = new URLSearchParams({
          ref_name: branch,
          since: `${since}T00:00:00Z`,
          until: `${until}T23:59:59Z`,
          per_page: '100'
        });

        const response = await fetch(`${url}?${params}`, {
          headers: {
            'PRIVATE-TOKEN': gitlabConfig.token
          }
        });

        if (!response.ok) {
          throw new Error(`GitLab API error: ${response.status} ${response.statusText}`);
        }

        const commits = await response.json();

        spinner.succeed(`Collected ${commits.length} commits`);

        // Display commits
        if (commits.length > 0) {
          logger.info(`Commits from ${since} to ${until}:`);
          commits.forEach(commit => {
            const date = new Date(commit.created_at).toLocaleDateString();
            const author = commit.author_name || 'Unknown';
            const message = commit.message.split('\n')[0]; // First line only
            logger.info(`  ${date} - ${author}: ${message}`);
          });
        } else {
          logger.info('No commits found in the specified date range');
        }

        // Save commits to file for deployment tracking
        const fs = await import('fs/promises');
        const path = await import('path');
        
        const commitsData = {
          branch,
          environment,
          dateRange: { since, until },
          commitCount: commits.length,
          commits: commits.map(commit => ({
            id: commit.id,
            short_id: commit.short_id,
            title: commit.message.split('\n')[0],
            message: commit.message,
            author_name: commit.author_name,
            author_email: commit.author_email,
            created_at: commit.created_at,
            web_url: commit.web_url
          }))
        };

        const filename = `gitlab-commits-${branch}-${environment}-${Date.now()}.json`;
        const filepath = path.join('./logs', filename);
        
        // Ensure logs directory exists
        try {
          await fs.mkdir('./logs', { recursive: true });
        } catch (error) {
          // Directory might already exist
        }

        await fs.writeFile(filepath, JSON.stringify(commitsData, null, 2));

        logger.success(`Commits data saved to: ${filepath}`);

      } catch (error) {
        spinner.fail('Failed to collect commits');
        throw error;
      }

    } catch (error) {
      logger.error('Failed to collect GitLab commits:', error);
      process.exit(1);
    }
  });

// List projects command
gitlabCommand
  .command('projects')
  .description('List GitLab projects')
  .action(async () => {
    const { config, logger } = global.gcpTools;
    
    try {
      const gitlabConfig = config.getGitLabConfig();
      
      if (!gitlabConfig.token) {
        logger.error('GitLab token not configured. Please configure GitLab settings in config/projects.json');
        process.exit(1);
      }

      logger.info('Fetching GitLab projects...');

      const spinner = logger.spinner('Loading projects...');
      spinner.start();

      try {
        const url = `${gitlabConfig.url}/api/v4/projects`;
        const params = new URLSearchParams({
          membership: 'true',
          per_page: '100'
        });

        const response = await fetch(`${url}?${params}`, {
          headers: {
            'PRIVATE-TOKEN': gitlabConfig.token
          }
        });

        if (!response.ok) {
          throw new Error(`GitLab API error: ${response.status} ${response.statusText}`);
        }

        const projects = await response.json();

        spinner.succeed(`Found ${projects.length} projects`);

        // Display projects
        const projectData = projects.map(project => ({
          id: project.id,
          name: project.name,
          path: project.path,
          web_url: project.web_url,
          last_activity_at: project.last_activity_at ? new Date(project.last_activity_at).toLocaleDateString() : 'Never'
        }));

        logger.table(projectData);

      } catch (error) {
        spinner.fail('Failed to fetch projects');
        throw error;
      }

    } catch (error) {
      logger.error('Failed to list GitLab projects:', error);
      process.exit(1);
    }
  });

// Test connection command
gitlabCommand
  .command('test')
  .description('Test GitLab connection')
  .action(async () => {
    const { config, logger } = global.gcpTools;
    
    try {
      const gitlabConfig = config.getGitLabConfig();
      
      if (!gitlabConfig.token || !gitlabConfig.url) {
        logger.error('GitLab configuration incomplete. Please configure GitLab settings in config/projects.json');
        process.exit(1);
      }

      logger.info('Testing GitLab connection...');

      const spinner = logger.spinner('Testing connection...');
      spinner.start();

      try {
        const url = `${gitlabConfig.url}/api/v4/user`;
        
        const response = await fetch(url, {
          headers: {
            'PRIVATE-TOKEN': gitlabConfig.token
          }
        });

        if (!response.ok) {
          throw new Error(`GitLab API error: ${response.status} ${response.statusText}`);
        }

        const user = await response.json();

        spinner.succeed('Connection successful');

        logger.success('GitLab connection test passed!');
        logger.info(`Connected as: ${user.name} (${user.username})`);
        logger.info(`Email: ${user.email}`);
        logger.info(`GitLab URL: ${gitlabConfig.url}`);

      } catch (error) {
        spinner.fail('Connection failed');
        throw error;
      }

    } catch (error) {
      logger.error('GitLab connection test failed:', error);
      process.exit(1);
    }
  });

export { gitlabCommand };
