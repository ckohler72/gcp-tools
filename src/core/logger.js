/**
 * Unified Logging System
 * 
 * Centralized logging with different levels and formatting
 */

import chalk from 'chalk';
import ora from 'ora';

export class Logger {
  constructor() {
    this.level = 'info';
    this.levels = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3
    };
  }

  /**
   * Set logging level
   * @param {string} level - Log level (error, warn, info, debug)
   */
  setLevel(level) {
    if (this.levels[level] !== undefined) {
      this.level = level;
    }
  }

  /**
   * Check if level should be logged
   * @param {string} level - Log level
   * @returns {boolean} Whether to log
   */
  shouldLog(level) {
    return this.levels[level] <= this.levels[this.level];
  }

  /**
   * Format timestamp
   * @returns {string} Formatted timestamp
   */
  getTimestamp() {
    return new Date().toISOString();
  }

  /**
   * Log error message
   * @param {string} message - Error message
   * @param {Error|Object} error - Error object or context
   * @param {Object} context - Additional context
   */
  error(message, error = null, context = {}) {
    if (!this.shouldLog('error')) return;

    const timestamp = this.getTimestamp();
    let output = chalk.red(`[ERROR] ${timestamp} ${message}`);

    if (error) {
      if (error instanceof Error) {
        output += `\n${chalk.red(error.stack)}`;
      } else {
        output += `\n${chalk.red(JSON.stringify(error, null, 2))}`;
      }
    }

    if (Object.keys(context).length > 0) {
      output += `\n${chalk.dim(JSON.stringify(context, null, 2))}`;
    }

    console.error(output);
  }

  /**
   * Log warning message
   * @param {string} message - Warning message
   * @param {Object} context - Additional context
   */
  warn(message, context = {}) {
    if (!this.shouldLog('warn')) return;

    const timestamp = this.getTimestamp();
    let output = chalk.yellow(`[WARN] ${timestamp} ${message}`);

    if (Object.keys(context).length > 0) {
      output += `\n${chalk.dim(JSON.stringify(context, null, 2))}`;
    }

    console.warn(output);
  }

  /**
   * Log info message
   * @param {string} message - Info message
   * @param {Object} context - Additional context
   */
  info(message, context = {}) {
    if (!this.shouldLog('info')) return;

    const timestamp = this.getTimestamp();
    let output = chalk.blue(`[INFO] ${timestamp} ${message}`);

    if (Object.keys(context).length > 0) {
      output += `\n${chalk.dim(JSON.stringify(context, null, 2))}`;
    }

    console.log(output);
  }

  /**
   * Log debug message
   * @param {string} message - Debug message
   * @param {Object} context - Additional context
   */
  debug(message, context = {}) {
    if (!this.shouldLog('debug')) return;

    const timestamp = this.getTimestamp();
    let output = chalk.gray(`[DEBUG] ${timestamp} ${message}`);

    if (Object.keys(context).length > 0) {
      output += `\n${chalk.dim(JSON.stringify(context, null, 2))}`;
    }

    console.log(output);
  }

  /**
   * Log success message
   * @param {string} message - Success message
   * @param {Object} context - Additional context
   */
  success(message, context = {}) {
    if (!this.shouldLog('info')) return;

    const timestamp = this.getTimestamp();
    let output = chalk.green(`[SUCCESS] ${timestamp} ${message}`);

    if (Object.keys(context).length > 0) {
      output += `\n${chalk.dim(JSON.stringify(context, null, 2))}`;
    }

    console.log(output);
  }

  /**
   * Create a spinner with message
   * @param {string} message - Spinner message
   * @returns {Object} Ora spinner instance
   */
  spinner(message) {
    return ora(message);
  }

  /**
   * Log with custom level and color
   * @param {string} level - Log level
   * @param {string} message - Message
   * @param {string} color - Chalk color function
   * @param {Object} context - Additional context
   */
  custom(level, message, color = chalk.white, context = {}) {
    if (!this.shouldLog(level)) return;

    const timestamp = this.getTimestamp();
    let output = color(`[${level.toUpperCase()}] ${timestamp} ${message}`);

    if (Object.keys(context).length > 0) {
      output += `\n${chalk.dim(JSON.stringify(context, null, 2))}`;
    }

    console.log(output);
  }

  /**
   * Log table data
   * @param {Array} data - Table data
   * @param {Object} options - Table options
   */
  table(data, options = {}) {
    if (!this.shouldLog('info')) return;

    // Simple table implementation
    if (data.length === 0) {
      this.info('No data to display');
      return;
    }

    const headers = Object.keys(data[0]);
    const colWidths = headers.map(header => 
      Math.max(header.length, ...data.map(row => String(row[header] || '').length))
    );

    // Print header
    const headerRow = headers.map((header, i) => 
      header.padEnd(colWidths[i])
    ).join(' | ');
    console.log(chalk.bold(headerRow));
    console.log(chalk.dim('-'.repeat(headerRow.length)));

    // Print rows
    data.forEach(row => {
      const dataRow = headers.map((header, i) => 
        String(row[header] || '').padEnd(colWidths[i])
      ).join(' | ');
      console.log(dataRow);
    });
  }

  /**
   * Log JSON data
   * @param {Object} data - JSON data
   * @param {string} title - Optional title
   */
  json(data, title = null) {
    if (!this.shouldLog('info')) return;

    if (title) {
      this.info(title);
    }

    console.log(JSON.stringify(data, null, 2));
  }
}
