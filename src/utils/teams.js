/**
 * Unified Teams Notification System
 * 
 * Centralized Microsoft Teams integration for all GCP tools
 */

import fetch from 'node-fetch';
import chalk from 'chalk';

export class TeamsNotifier {
  constructor(configManager) {
    this.config = configManager;
    this.webhookUrl = null;
  }

  /**
   * Initialize Teams notifier
   */
  async initialize() {
    this.webhookUrl = this.config.getTeamsWebhookUrl();
    
    if (!this.webhookUrl) {
      throw new Error('Teams webhook URL not configured');
    }
  }

  /**
   * Send a simple text message to Teams
   * @param {string} message - Message to send
   * @param {Object} options - Additional options
   */
  async sendMessage(message, options = {}) {
    if (!this.webhookUrl) {
      console.warn(chalk.yellow('Teams webhook not configured, skipping notification'));
      return;
    }

    const payload = {
      '@type': 'MessageCard',
      '@context': 'https://schema.org/extensions',
      text: message,
      ...options
    };

    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Teams API error: ${response.statusText} - ${errorText}`);
      }

      return true;
    } catch (error) {
      console.error(chalk.red(`Failed to send Teams notification: ${error.message}`));
      return false;
    }
  }

  /**
   * Send deployment notification
   * @param {Object} deployment - Deployment information
   */
  async sendDeploymentNotification(deployment) {
    const {
      environment,
      deployer,
      branch,
      status,
      message,
      functions = [],
      errors = []
    } = deployment;

    const color = status === 'success' ? '00ff00' : status === 'failed' ? 'ff0000' : 'ffff00';
    const statusIcon = status === 'success' ? '✅' : status === 'failed' ? '❌' : '⚠️';

    const payload = {
      '@type': 'MessageCard',
      '@context': 'https://schema.org/extensions',
      themeColor: color,
      summary: `Deployment ${status} - ${environment}`,
      sections: [{
        activityTitle: `${statusIcon} Deployment ${status}`,
        activitySubtitle: `${environment.toUpperCase()} environment`,
        facts: [
          { name: 'Deployer', value: deployer },
          { name: 'Branch', value: branch },
          { name: 'Status', value: status },
          { name: 'Time', value: new Date().toISOString() }
        ],
        text: message || 'No additional message provided'
      }]
    };

    if (functions.length > 0) {
      payload.sections[0].facts.push({
        name: 'Functions Deployed',
        value: functions.join(', ')
      });
    }

    if (errors.length > 0) {
      payload.sections.push({
        activityTitle: 'Errors',
        text: errors.join('\n')
      });
    }

    return await this.sendMessage('', payload);
  }

  /**
   * Send secrets management notification
   * @param {Object} secretInfo - Secret information
   */
  async sendSecretNotification(secretInfo) {
    const {
      action,
      secretName,
      projectId,
      developer,
      success,
      error
    } = secretInfo;

    const color = success ? '00ff00' : 'ff0000';
    const icon = success ? '🔐' : '❌';

    const payload = {
      '@type': 'MessageCard',
      '@context': 'https://schema.org/extensions',
      themeColor: color,
      summary: `Secret ${action} - ${success ? 'Success' : 'Failed'}`,
      sections: [{
        activityTitle: `${icon} Secret ${action}`,
        facts: [
          { name: 'Secret', value: secretName },
          { name: 'Project', value: projectId },
          { name: 'Developer', value: developer },
          { name: 'Status', value: success ? 'Success' : 'Failed' },
          { name: 'Time', value: new Date().toISOString() }
        ]
      }]
    };

    if (error) {
      payload.sections[0].text = error;
    }

    return await this.sendMessage('', payload);
  }

  /**
   * Send monitoring alert
   * @param {Object} alert - Alert information
   */
  async sendMonitoringAlert(alert) {
    const {
      type,
      severity,
      message,
      projectId,
      resource,
      metrics = {}
    } = alert;

    const color = severity === 'critical' ? 'ff0000' : 
                  severity === 'warning' ? 'ffff00' : '00ff00';
    const icon = severity === 'critical' ? '🚨' : 
                 severity === 'warning' ? '⚠️' : 'ℹ️';

    const payload = {
      '@type': 'MessageCard',
      '@context': 'https://schema.org/extensions',
      themeColor: color,
      summary: `${severity.toUpperCase()} Alert - ${type}`,
      sections: [{
        activityTitle: `${icon} ${type} Alert`,
        activitySubtitle: `${severity.toUpperCase()} severity`,
        facts: [
          { name: 'Project', value: projectId },
          { name: 'Resource', value: resource },
          { name: 'Time', value: new Date().toISOString() }
        ],
        text: message
      }]
    };

    if (Object.keys(metrics).length > 0) {
      const metricsText = Object.entries(metrics)
        .map(([key, value]) => `${key}: ${value}`)
        .join('\n');
      
      payload.sections.push({
        activityTitle: 'Metrics',
        text: metricsText
      });
    }

    return await this.sendMessage('', payload);
  }

  /**
   * Send pre-deployment check results
   * @param {Object} checkResults - Check results
   */
  async sendPreDeployCheckResults(checkResults) {
    const {
      environment,
      criticalIssues = [],
      warnings = [],
      infoMessages = [],
      summary
    } = checkResults;

    const hasIssues = criticalIssues.length > 0;
    const color = hasIssues ? 'ff0000' : '00ff00';
    const icon = hasIssues ? '❌' : '✅';

    const payload = {
      '@type': 'MessageCard',
      '@context': 'https://schema.org/extensions',
      themeColor: color,
      summary: `Pre-deployment Check - ${hasIssues ? 'Issues Found' : 'All Clear'}`,
      sections: [{
        activityTitle: `${icon} Pre-deployment Check Results`,
        activitySubtitle: `${environment.toUpperCase()} environment`,
        facts: [
          { name: 'Critical Issues', value: criticalIssues.length.toString() },
          { name: 'Warnings', value: warnings.length.toString() },
          { name: 'Info Messages', value: infoMessages.length.toString() },
          { name: 'Time', value: new Date().toISOString() }
        ],
        text: summary || 'Pre-deployment check completed'
      }]
    };

    if (criticalIssues.length > 0) {
      payload.sections.push({
        activityTitle: 'Critical Issues',
        text: criticalIssues.join('\n')
      });
    }

    if (warnings.length > 0) {
      payload.sections.push({
        activityTitle: 'Warnings',
        text: warnings.join('\n')
      });
    }

    return await this.sendMessage('', payload);
  }

  /**
   * Test Teams integration
   */
  async testConnection() {
    try {
      const success = await this.sendMessage('GCP Tools integration test - connection successful!');
      return success;
    } catch (error) {
      throw new Error(`Teams connection test failed: ${error.message}`);
    }
  }
}
