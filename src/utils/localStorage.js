/**
 * Local Storage Manager
 * 
 * Comprehensive local JSON-based storage system to replace Firestore and Cloud Storage
 */

import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class LocalStorageManager {
  constructor(configManager) {
    this.config = configManager;
    this.storageDir = './logs/storage';
    this.collectionsDir = './logs/collections';
    this.rulesDir = './logs/rules';
    this.featureFlagsDir = './logs/feature-flags';
    this.migrationsDir = './logs/migrations';
  }

  /**
   * Initialize storage directories
   */
  async initialize() {
    const directories = [
      this.storageDir,
      this.collectionsDir,
      this.rulesDir,
      this.featureFlagsDir,
      this.migrationsDir
    ];

    for (const dir of directories) {
      try {
        await fs.mkdir(dir, { recursive: true });
      } catch (error) {
        // Directory might already exist
      }
    }
  }

  /**
   * Store collection data
   * @param {string} projectId - Project ID
   * @param {string} collectionName - Collection name
   * @param {Array} documents - Documents array
   */
  async storeCollection(projectId, collectionName, documents) {
    await this.initialize();
    
    const filepath = path.join(this.collectionsDir, `${projectId}-${collectionName}.json`);
    const data = {
      projectId,
      collectionName,
      timestamp: new Date().toISOString(),
      documentCount: documents.length,
      documents
    };
    
    await fs.writeFile(filepath, JSON.stringify(data, null, 2));
  }

  /**
   * Get collection data
   * @param {string} projectId - Project ID
   * @param {string} collectionName - Collection name
   * @returns {Promise<Array>} - Documents array
   */
  async getCollection(projectId, collectionName) {
    try {
      const filepath = path.join(this.collectionsDir, `${projectId}-${collectionName}.json`);
      const data = JSON.parse(await fs.readFile(filepath, 'utf8'));
      return data.documents || [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Compare collections between projects
   * @param {string} devProjectId - Development project ID
   * @param {string} prodProjectId - Production project ID
   * @param {string} collectionName - Collection name
   * @returns {Promise<Object>} - Comparison result
   */
  async compareCollections(devProjectId, prodProjectId, collectionName) {
    const devDocs = await this.getCollection(devProjectId, collectionName);
    const prodDocs = await this.getCollection(prodProjectId, collectionName);

    const devIds = new Set(devDocs.map(doc => doc.id));
    const prodIds = new Set(prodDocs.map(doc => doc.id));

    const missingInProd = devDocs.filter(doc => !prodIds.has(doc.id));
    const missingInDev = prodDocs.filter(doc => !devIds.has(doc.id));
    const commonDocs = devDocs.filter(doc => prodIds.has(doc.id));

    return {
      devCount: devDocs.length,
      prodCount: prodDocs.length,
      missingInProd,
      missingInDev,
      commonDocs,
      differences: this.findDocumentDifferences(commonDocs, prodDocs)
    };
  }

  /**
   * Find differences between common documents
   * @param {Array} devDocs - Development documents
   * @param {Array} prodDocs - Production documents
   * @returns {Array} - Differences array
   */
  findDocumentDifferences(devDocs, prodDocs) {
    const differences = [];
    
    for (const devDoc of devDocs) {
      const prodDoc = prodDocs.find(p => p.id === devDoc.id);
      if (prodDoc && JSON.stringify(devDoc.data) !== JSON.stringify(prodDoc.data)) {
        differences.push({
          id: devDoc.id,
          devData: devDoc.data,
          prodData: prodDoc.data
        });
      }
    }
    
    return differences;
  }

  /**
   * Store Firestore rules
   * @param {string} projectId - Project ID
   * @param {string} rules - Rules content
   */
  async storeFirestoreRules(projectId, rules) {
    await this.initialize();
    
    const filepath = path.join(this.rulesDir, `${projectId}-firestore-rules.json`);
    const data = {
      projectId,
      type: 'firestore',
      timestamp: new Date().toISOString(),
      rules
    };
    
    await fs.writeFile(filepath, JSON.stringify(data, null, 2));
  }

  /**
   * Store Storage rules
   * @param {string} projectId - Project ID
   * @param {string} rules - Rules content
   */
  async storeStorageRules(projectId, rules) {
    await this.initialize();
    
    const filepath = path.join(this.rulesDir, `${projectId}-storage-rules.json`);
    const data = {
      projectId,
      type: 'storage',
      timestamp: new Date().toISOString(),
      rules
    };
    
    await fs.writeFile(filepath, JSON.stringify(data, null, 2));
  }

  /**
   * Get Firestore rules
   * @param {string} projectId - Project ID
   * @returns {Promise<string>} - Rules content
   */
  async getFirestoreRules(projectId) {
    try {
      const filepath = path.join(this.rulesDir, `${projectId}-firestore-rules.json`);
      const data = JSON.parse(await fs.readFile(filepath, 'utf8'));
      return data.rules || '';
    } catch (error) {
      return '';
    }
  }

  /**
   * Get Storage rules
   * @param {string} projectId - Project ID
   * @returns {Promise<string>} - Rules content
   */
  async getStorageRules(projectId) {
    try {
      const filepath = path.join(this.rulesDir, `${projectId}-storage-rules.json`);
      const data = JSON.parse(await fs.readFile(filepath, 'utf8'));
      return data.rules || '';
    } catch (error) {
      return '';
    }
  }

  /**
   * Store feature flags
   * @param {string} projectId - Project ID
   * @param {Object} flags - Feature flags object
   */
  async storeFeatureFlags(projectId, flags) {
    await this.initialize();
    
    const filepath = path.join(this.featureFlagsDir, `${projectId}-feature-flags.json`);
    const data = {
      projectId,
      timestamp: new Date().toISOString(),
      flags
    };
    
    await fs.writeFile(filepath, JSON.stringify(data, null, 2));
  }

  /**
   * Get feature flags
   * @param {string} projectId - Project ID
   * @returns {Promise<Object>} - Feature flags object
   */
  async getFeatureFlags(projectId) {
    try {
      const filepath = path.join(this.featureFlagsDir, `${projectId}-feature-flags.json`);
      const data = JSON.parse(await fs.readFile(filepath, 'utf8'));
      return data.flags || {};
    } catch (error) {
      return {};
    }
  }

  /**
   * Compare feature flags between projects
   * @param {string} devProjectId - Development project ID
   * @param {string} prodProjectId - Production project ID
   * @returns {Promise<Object>} - Comparison result
   */
  async compareFeatureFlags(devProjectId, prodProjectId) {
    const devFlags = await this.getFeatureFlags(devProjectId);
    const prodFlags = await this.getFeatureFlags(prodProjectId);

    const devKeys = Object.keys(devFlags);
    const prodKeys = Object.keys(prodFlags);

    const missingInProd = devKeys.filter(key => !prodKeys.includes(key));
    const missingInDev = prodKeys.filter(key => !devKeys.includes(key));
    const commonKeys = devKeys.filter(key => prodKeys.includes(key));

    const differences = [];
    for (const key of commonKeys) {
      if (JSON.stringify(devFlags[key]) !== JSON.stringify(prodFlags[key])) {
        differences.push({
          key,
          devValue: devFlags[key],
          prodValue: prodFlags[key]
        });
      }
    }

    return {
      devCount: devKeys.length,
      prodCount: prodKeys.length,
      missingInProd,
      missingInDev,
      differences
    };
  }

  /**
   * Store migration data
   * @param {string} projectId - Project ID
   * @param {Array} migrations - Migrations array
   */
  async storeMigrations(projectId, migrations) {
    await this.initialize();
    
    const filepath = path.join(this.migrationsDir, `${projectId}-migrations.json`);
    const data = {
      projectId,
      timestamp: new Date().toISOString(),
      migrationCount: migrations.length,
      migrations
    };
    
    await fs.writeFile(filepath, JSON.stringify(data, null, 2));
  }

  /**
   * Get migrations
   * @param {string} projectId - Project ID
   * @returns {Promise<Array>} - Migrations array
   */
  async getMigrations(projectId) {
    try {
      const filepath = path.join(this.migrationsDir, `${projectId}-migrations.json`);
      const data = JSON.parse(await fs.readFile(filepath, 'utf8'));
      return data.migrations || [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Compare migrations between projects
   * @param {string} devProjectId - Development project ID
   * @param {string} prodProjectId - Production project ID
   * @returns {Promise<Object>} - Comparison result
   */
  async compareMigrations(devProjectId, prodProjectId) {
    const devMigrations = await this.getMigrations(devProjectId);
    const prodMigrations = await this.getMigrations(prodProjectId);

    const devIds = new Set(devMigrations.map(m => m.id));
    const prodIds = new Set(prodMigrations.map(m => m.id));

    const missingInProd = devMigrations.filter(m => !prodIds.has(m.id));
    const missingInDev = prodMigrations.filter(m => !devIds.has(m.id));

    return {
      devCount: devMigrations.length,
      prodCount: prodMigrations.length,
      missingInProd,
      missingInDev
    };
  }

  /**
   * Store function data
   * @param {string} projectId - Project ID
   * @param {Array} functions - Functions array
   */
  async storeFunctions(projectId, functions) {
    await this.initialize();
    
    const filepath = path.join(this.storageDir, `${projectId}-functions.json`);
    const data = {
      projectId,
      timestamp: new Date().toISOString(),
      functionCount: functions.length,
      functions
    };
    
    await fs.writeFile(filepath, JSON.stringify(data, null, 2));
  }

  /**
   * Get functions
   * @param {string} projectId - Project ID
   * @returns {Promise<Array>} - Functions array
   */
  async getFunctions(projectId) {
    try {
      const filepath = path.join(this.storageDir, `${projectId}-functions.json`);
      const data = JSON.parse(await fs.readFile(filepath, 'utf8'));
      return data.functions || [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Store extensions data
   * @param {string} projectId - Project ID
   * @param {Array} extensions - Extensions array
   */
  async storeExtensions(projectId, extensions) {
    await this.initialize();
    
    const filepath = path.join(this.storageDir, `${projectId}-extensions.json`);
    const data = {
      projectId,
      timestamp: new Date().toISOString(),
      extensionCount: extensions.length,
      extensions
    };
    
    await fs.writeFile(filepath, JSON.stringify(data, null, 2));
  }

  /**
   * Get extensions
   * @param {string} projectId - Project ID
   * @returns {Promise<Array>} - Extensions array
   */
  async getExtensions(projectId) {
    try {
      const filepath = path.join(this.storageDir, `${projectId}-extensions.json`);
      const data = JSON.parse(await fs.readFile(filepath, 'utf8'));
      return data.extensions || [];
    } catch (error) {
      return [];
    }
  }

  /**
   * Compare extensions between projects
   * @param {string} devProjectId - Development project ID
   * @param {string} prodProjectId - Production project ID
   * @returns {Promise<Object>} - Comparison result
   */
  async compareExtensions(devProjectId, prodProjectId) {
    const devExtensions = await this.getExtensions(devProjectId);
    const prodExtensions = await this.getExtensions(prodProjectId);

    const devIds = new Set(devExtensions.map(ext => ext.id));
    const prodIds = new Set(prodExtensions.map(ext => ext.id));

    const missingInProd = devExtensions.filter(ext => !prodIds.has(ext.id));
    const missingInDev = prodExtensions.filter(ext => !devIds.has(ext.id));

    return {
      devCount: devExtensions.length,
      prodCount: prodExtensions.length,
      missingInProd,
      missingInDev
    };
  }

  /**
   * Export all data for a project
   * @param {string} projectId - Project ID
   * @param {string} format - Export format (json/csv)
   * @returns {Promise<string>} - Export file path
   */
  async exportProjectData(projectId, format = 'json') {
    await this.initialize();
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    
    const data = {
      projectId,
      exportDate: new Date().toISOString(),
      collections: {},
      functions: await this.getFunctions(projectId),
      extensions: await this.getExtensions(projectId),
      featureFlags: await this.getFeatureFlags(projectId),
      migrations: await this.getMigrations(projectId),
      firestoreRules: await this.getFirestoreRules(projectId),
      storageRules: await this.getStorageRules(projectId)
    };

    // Get all collections
    try {
      const files = await fs.readdir(this.collectionsDir);
      for (const file of files) {
        if (file.startsWith(`${projectId}-`) && file.endsWith('.json')) {
          const collectionName = file.replace(`${projectId}-`, '').replace('.json', '');
          data.collections[collectionName] = await this.getCollection(projectId, collectionName);
        }
      }
    } catch (error) {
      // Collections directory might not exist
    }

    if (format === 'json') {
      const filepath = path.join(this.storageDir, `${projectId}-export-${timestamp}.json`);
      await fs.writeFile(filepath, JSON.stringify(data, null, 2));
      return filepath;
    } else if (format === 'csv') {
      const csvData = this.convertToCSV(data);
      const filepath = path.join(this.storageDir, `${projectId}-export-${timestamp}.csv`);
      await fs.writeFile(filepath, csvData);
      return filepath;
    }
  }

  /**
   * Convert data to CSV format
   * @param {Object} data - Data object
   * @returns {string} - CSV data
   */
  convertToCSV(data) {
    const rows = [];
    
    // Add metadata
    rows.push(['Type', 'Count', 'Details']);
    rows.push(['Functions', data.functions.length, '']);
    rows.push(['Extensions', data.extensions.length, '']);
    rows.push(['Feature Flags', Object.keys(data.featureFlags).length, '']);
    rows.push(['Migrations', data.migrations.length, '']);
    rows.push(['Collections', Object.keys(data.collections).length, '']);
    
    // Add collections details
    Object.entries(data.collections).forEach(([name, docs]) => {
      rows.push([`Collection: ${name}`, docs.length, '']);
    });
    
    return rows.map(row => 
      row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',')
    ).join('\n');
  }

  /**
   * Clean up old data
   * @param {number} daysToKeep - Number of days to keep data
   */
  async cleanupOldData(daysToKeep = 30) {
    await this.initialize();
    
    const cutoffDate = new Date(Date.now() - (daysToKeep * 24 * 60 * 60 * 1000));
    let deletedCount = 0;
    
    const directories = [
      this.storageDir,
      this.collectionsDir,
      this.rulesDir,
      this.featureFlagsDir,
      this.migrationsDir
    ];

    for (const dir of directories) {
      try {
        const files = await fs.readdir(dir);
        
        for (const file of files) {
          const filepath = path.join(dir, file);
          const stats = await fs.stat(filepath);
          
          if (stats.mtime < cutoffDate) {
            await fs.unlink(filepath);
            deletedCount++;
          }
        }
      } catch (error) {
        // Directory might not exist
      }
    }

    console.log(`Cleaned up ${deletedCount} old data files`);
    return deletedCount;
  }

  /**
   * Get storage statistics
   * @returns {Promise<Object>} - Storage statistics
   */
  async getStatistics() {
    await this.initialize();
    
    const stats = {
      totalFiles: 0,
      totalSize: 0,
      byType: {
        collections: 0,
        functions: 0,
        extensions: 0,
        featureFlags: 0,
        migrations: 0,
        rules: 0
      }
    };

    const directories = [
      { dir: this.collectionsDir, type: 'collections' },
      { dir: this.storageDir, type: 'functions' },
      { dir: this.storageDir, type: 'extensions' },
      { dir: this.featureFlagsDir, type: 'featureFlags' },
      { dir: this.migrationsDir, type: 'migrations' },
      { dir: this.rulesDir, type: 'rules' }
    ];

    for (const { dir, type } of directories) {
      try {
        const files = await fs.readdir(dir);
        stats.byType[type] = files.length;
        stats.totalFiles += files.length;
        
        for (const file of files) {
          const filepath = path.join(dir, file);
          const stats_file = await fs.stat(filepath);
          stats.totalSize += stats_file.size;
        }
      } catch (error) {
        // Directory might not exist
      }
    }

    return stats;
  }
}
