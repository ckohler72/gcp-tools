<!-- @format -->

# GCP Tools - Unified Firebase/GCP Management CLI

A comprehensive command-line interface for managing Google Cloud Platform and Firebase projects with unified secrets management, deployment tracking, monitoring, and pre-deployment checks.

## 🚀 What This Tool Does

GCP Tools replaces **50+ individual scripts** with a single, unified CLI that provides:

- 🔐 **Complete Secrets Management** - Create, update, delete, backup, restore, and compare secrets across environments
- 🚀 **Comprehensive Deployment** - Deploy functions, hosting, API Gateway, Pub/Sub topics, and all services with tracking
- 📊 **Advanced Monitoring** - Monitor function status, logs, deployment history, and real-time metrics
- 🔍 **Pre-deployment Validation** - Comprehensive checks for secrets, extensions, collections, feature flags, and migrations
- 🔑 **Authentication Management** - Unified authentication with project switching and status monitoring
- 🔗 **GitLab Integration** - Automated commit collection and project management
- 🔔 **Teams Integration** - Automated notifications for all operations with rich formatting
- ⚙️ **Centralized Configuration** - Single configuration file for all projects and environments
- 🛡️ **Security Features** - Secure defaults, encrypted backups, and audit trails
- 📈 **Progress Tracking** - Real-time progress indicators and comprehensive logging
- 💾 **Local Storage** - All data stored locally in JSON format for portability and offline access

## 📋 Prerequisites

- **Node.js 20+** (managed via nvm)
- **pnpm** package manager
- **Google Cloud SDK** (`gcloud` CLI)
- **Firebase CLI**
- **GCP Service Account** credentials
- **Microsoft Teams Webhook** (optional, for notifications)

## 🛠️ Installation

### Option 1: Install as Project Dependency (Recommended)

```bash
# Install as a dev dependency in your project
npm install --save-dev @ckohler72/gcp-tools

# Or with pnpm
pnpm add -D @ckohler72/gcp-tools

# Or with yarn
yarn add -D @ckohler72/gcp-tools
```

### Option 2: Install Globally (Alternative)

```bash
# Install globally (if you prefer global access)
npm install -g @ckohler72/gcp-tools
```

### Option 3: Install from Source

```bash
# Clone the repository
git clone https://github.com/ckohler72/gcp-tools.git
cd gcp-tools

# Install dependencies
npm install

# Build the package
npm run build

# Link globally (optional)
npm link
```

### 3. Configure Projects

After installation, run the initialization command in your project directory:

```bash
# Navigate to your project directory
cd /path/to/your/project

# Initialize GCP Tools for this project
pnpm exec gcp-tools init
```

This creates a `.gcp-tools.json` file in your project directory with your configuration.

**Note:** Add `.gcp-tools.json` to your `.gitignore` file to keep sensitive configuration out of version control.

```json
{
	"my-project-dev": {
		"projectId": "my-project-dev",
		"region": "us-central1",
		"serviceAccount": "/path/to/dev-service-account.json",
		"firebaseAlias": "my-project-dev",
		"environment": "development"
	},
	"my-project-prod": {
		"projectId": "my-project-prod",
		"region": "us-central1",
		"serviceAccount": "/path/to/prod-service-account.json",
		"firebaseAlias": "my-project-prod",
		"environment": "production"
	},
	"teamsWebhookUrl": "https://your-teams-webhook-url"
}
```

### 4. Test Installation

```bash
# Use the run script (recommended)
pnpm exec gcp-tools --help

# Or manually activate nvm and run
source ~/.nvm/nvm.sh && nvm use 20 && node src/cli.js --help
```

## 🎯 Quick Start

### First Time Setup

```bash
# 1. Install as dev dependency in your project
npm install --save-dev @ckohler72/gcp-tools

# 2. Initialize configuration
pnpm exec gcp-tools init

# 3. View your configuration
pnpm exec gcp-tools setup view

# 4. Add more projects (optional)
pnpm exec gcp-tools setup add-project

# 5. Validate configuration
pnpm exec gcp-tools setup validate

# 6. Setup authentication for all projects
pnpm exec gcp-tools auth setup-all

# 7. Check authentication status
pnpm exec gcp-tools auth status

# 8. Run a quick secrets comparison
pnpm exec gcp-tools secrets compare
```

### Daily Workflow Examples

```bash
# Deploy to production
pnpm exec gcp-tools check pre-deploy --environment prod
pnpm exec gcp-tools deploy all --environment prod --message "Release v2.0"

# Manage secrets
pnpm exec gcp-tools secrets list --project my-project-dev
pnpm exec gcp-tools secrets update --project my-project-prod --secret API_KEY --value "new-value"

# Monitor deployments
pnpm exec gcp-tools monitor deployments --project my-project-prod --limit 10
```

## 📚 Complete Command Reference

### 🔧 Initialization Commands

| Command        | Description                            | Example                            |
| -------------- | -------------------------------------- | ---------------------------------- |
| `init`         | Initialize GCP Tools configuration     | `pnpm exec gcp-tools init`         |
| `init --force` | Force overwrite existing configuration | `pnpm exec gcp-tools init --force` |

### ⚙️ Setup Commands

| Command                     | Description                         | Example                                               |
| --------------------------- | ----------------------------------- | ----------------------------------------------------- |
| `setup view`                | View current configuration          | `pnpm exec gcp-tools setup view`                      |
| `setup view --project <id>` | View specific project config        | `pnpm exec gcp-tools setup view --project my-project` |
| `setup add-project`         | Add new project to configuration    | `pnpm exec gcp-tools setup add-project`               |
| `setup edit-project`        | Edit existing project configuration | `pnpm exec gcp-tools setup edit-project`              |
| `setup remove-project`      | Remove project from configuration   | `pnpm exec gcp-tools setup remove-project`            |
| `setup teams`               | Configure Teams webhook URL         | `pnpm exec gcp-tools setup teams`                     |
| `setup validate`            | Validate current configuration      | `pnpm exec gcp-tools setup validate`                  |

### 🔐 Secrets Management

| Command           | Description                | Example                                                                                              |
| ----------------- | -------------------------- | ---------------------------------------------------------------------------------------------------- |
| `secrets list`    | List all secrets           | `pnpm exec gcp-tools secrets list --project my-project-dev`                                          |
| `secrets compare` | Compare dev/prod secrets   | `pnpm exec gcp-tools secrets compare`                                                                |
| `secrets update`  | Update secret value/labels | `pnpm exec gcp-tools secrets update --project my-project-prod --secret API_KEY --value "new-value"`  |
| `secrets add`     | Add new secret             | `pnpm exec gcp-tools secrets add --project my-project-dev --name NEW_SECRET --value "secret-value"`  |
| `secrets delete`  | Delete secret              | `pnpm exec gcp-tools secrets delete --project my-project-prod --secret OLD_SECRET`                   |
| `secrets backup`  | Backup all secrets         | `pnpm exec gcp-tools secrets backup --project my-project-dev --output ./backups`                     |
| `secrets restore` | Restore from backup        | `pnpm exec gcp-tools secrets restore --file ./backups/secrets-backup.json --project my-project-prod` |

### 🚀 Deployment Commands

| Command            | Description           | Example                                                                                    |
| ------------------ | --------------------- | ------------------------------------------------------------------------------------------ |
| `deploy all`       | Deploy all services   | `pnpm exec gcp-tools deploy all --environment prod --message "Release v1.2.3"`             |
| `deploy functions` | Deploy functions only | `pnpm exec gcp-tools deploy functions --environment dev --functions "function1,function2"` |
| `deploy hosting`   | Deploy hosting only   | `pnpm exec gcp-tools deploy hosting --environment prod --message "UI updates"`             |
| `deploy gateway`   | Deploy API Gateway    | `pnpm exec gcp-tools deploy gateway --environment prod --api-spec ./api/spec.json`         |
| `deploy pubsub`    | Deploy Pub/Sub topics | `pnpm exec gcp-tools deploy pubsub --project my-project-prod --topics "topic1,topic2"`     |

### 📊 Monitoring Commands

| Command               | Description                 | Example                                                                            |
| --------------------- | --------------------------- | ---------------------------------------------------------------------------------- |
| `monitor functions`   | Monitor function status     | `pnpm exec gcp-tools monitor functions --project my-project-dev`                   |
| `monitor logs`        | Check function logs         | `pnpm exec gcp-tools monitor logs --project my-project-prod --function myFunction` |
| `monitor status`      | Check function status       | `pnpm exec gcp-tools monitor status --project my-project-dev`                      |
| `monitor deployments` | View deployment history     | `pnpm exec gcp-tools monitor deployments --project my-project-dev --limit 20`      |
| `monitor failures`    | Monitor deployment failures | `pnpm exec gcp-tools monitor failures --project my-project-dev --days 7`           |

### 🔍 Pre-deployment Checks

| Command               | Description                   | Example                                                   |
| --------------------- | ----------------------------- | --------------------------------------------------------- |
| `check pre-deploy`    | Run all pre-deployment checks | `pnpm exec gcp-tools check pre-deploy --environment prod` |
| `check secrets`       | Check secrets only            | `pnpm exec gcp-tools check secrets`                       |
| `check extensions`    | Check extensions only         | `pnpm exec gcp-tools check extensions`                    |
| `check collections`   | Check collections only        | `pnpm exec gcp-tools check collections`                   |
| `check feature-flags` | Check feature flags only      | `pnpm exec gcp-tools check feature-flags`                 |
| `check migrations`    | Check migrations only         | `pnpm exec gcp-tools check migrations`                    |

### 🔑 Authentication Commands

| Command          | Description             | Example                                                     |
| ---------------- | ----------------------- | ----------------------------------------------------------- |
| `auth login`     | Authenticate with GCP   | `pnpm exec gcp-tools auth login --project my-project-dev`   |
| `auth reauth`    | Re-authenticate project | `pnpm exec gcp-tools auth reauth --project my-project-prod` |
| `auth status`    | Check auth status       | `pnpm exec gcp-tools auth status`                           |
| `auth switch`    | Switch project          | `pnpm exec gcp-tools auth switch --project my-project-prod` |
| `auth setup-all` | Setup all projects      | `pnpm exec gcp-tools auth setup-all`                        |

### 🔗 GitLab Integration

| Command           | Description     | Example                                                               |
| ----------------- | --------------- | --------------------------------------------------------------------- |
| `gitlab commits`  | Collect commits | `pnpm exec gcp-tools gitlab commits --branch main --environment prod` |
| `gitlab projects` | List projects   | `pnpm exec gcp-tools gitlab projects`                                 |
| `gitlab test`     | Test connection | `pnpm exec gcp-tools gitlab test`                                     |

### 💾 Storage Management

| Command           | Description                       | Example                                                                     |
| ----------------- | --------------------------------- | --------------------------------------------------------------------------- |
| `storage status`  | Show local storage status         | `pnpm exec gcp-tools storage status`                                        |
| `storage export`  | Export project data               | `pnpm exec gcp-tools storage export --project my-project-dev --format json` |
| `storage compare` | Compare data between environments | `pnpm exec gcp-tools storage compare --type collections`                    |
| `storage cleanup` | Clean up old data files           | `pnpm exec gcp-tools storage cleanup --days 30`                             |
| `storage sync`    | Sync data between environments    | `pnpm exec gcp-tools storage sync --type collections --dry-run`             |

## 🔄 Common Workflows

### Complete Deployment Workflow

```bash
# 1. Check authentication status
pnpm exec gcp-tools auth status

# 2. Run pre-deployment checks
pnpm exec gcp-tools check pre-deploy --environment prod

# 3. Collect GitLab commits for tracking
pnpm exec gcp-tools gitlab commits --branch main --environment prod

# 4. Deploy all services
pnpm exec gcp-tools deploy all --environment prod --message "Release v2.0"

# 5. Monitor deployment status
pnpm exec gcp-tools monitor deployments --project my-project-prod --limit 10
```

### Secrets Management Workflow

```bash
# 1. Compare secrets between environments
pnpm exec gcp-tools secrets compare

# 2. Backup production secrets
pnpm exec gcp-tools secrets backup --project my-project-prod --output ./backups

# 3. Update secrets in development
pnpm exec gcp-tools secrets update --project my-project-dev --secret API_KEY --value "new-value"

# 4. Restore secrets to staging
pnpm exec gcp-tools secrets restore --file ./backups/prod-backup.json --project my-project-staging --mode skip
```

### Authentication Setup Workflow

```bash
# 1. Setup authentication for all projects
pnpm exec gcp-tools auth setup-all

# 2. Verify authentication status
pnpm exec gcp-tools auth status

# 3. Switch to production project
pnpm exec gcp-tools auth switch --project my-project-prod

# 4. Test deployment capabilities
pnpm exec gcp-tools deploy functions --environment prod --functions "test-function"
```

## 🏗️ Architecture Overview

### Project Structure

```
src/
├── cli.js                 # Main CLI entry point
├── core/
│   ├── config.js          # Configuration management
│   ├── auth.js            # Authentication management
│   └── logger.js          # Unified logging
├── commands/
│   ├── secrets/           # Secrets management commands
│   ├── deploy/            # Deployment commands
│   ├── monitor/           # Monitoring commands
│   ├── check/             # Pre-deployment check commands
│   ├── auth/              # Authentication commands
│   ├── gitlab/            # GitLab integration commands
│   └── storage/           # Local storage management commands
└── utils/
    ├── teams.js           # Teams notification system
    ├── deploymentTracker.js # Local deployment tracking
    └── localStorage.js    # Local storage management
```

### Local Storage System

All data is stored locally in JSON format for portability and offline access:

```
logs/
├── deployments/          # Deployment tracking data
├── storage/              # General project data
├── collections/          # Firestore collections data
├── rules/                # Firestore/Storage rules
├── feature-flags/        # Feature flags data
└── migrations/           # Database migrations data
```

## 🔄 Migration from Legacy Tools

This unified CLI replaces **50+ legacy tools**. Here's the migration mapping:

### Secrets Management

- `checkSecrets.mjs` → `pnpm exec gcp-tools secrets compare`
- `updateSecret.mjs` → `pnpm exec gcp-tools secrets update`
- `addNewSecret.mjs` → `pnpm exec gcp-tools secrets add`
- `deleteSecret.mjs` → `pnpm exec gcp-tools secrets delete`
- `backupSecrets.mjs` → `pnpm exec gcp-tools secrets backup`
- `restoreSecrets.mjs` → `pnpm exec gcp-tools secrets restore`

### Deployment

- `deployFunctions.mjs` → `pnpm exec gcp-tools deploy functions`
- `deployGateway.mjs` → `pnpm exec gcp-tools deploy gateway`
- `deployPubSub.mjs` → `pnpm exec gcp-tools deploy pubsub`
- `deploy.sh` → `pnpm exec gcp-tools deploy all`

### Monitoring

- `inspectCloudFunctions.mjs` → `pnpm exec gcp-tools monitor functions`
- `viewFunctionDeployments.mjs` → `pnpm exec gcp-tools monitor deployments`
- `quick-function-check.sh` → `pnpm exec gcp-tools monitor status`

### Pre-deployment Checks

- `preDeployCheck.mjs` → `pnpm exec gcp-tools check pre-deploy`
- `checkCollections.mjs` → `pnpm exec gcp-tools check collections`
- `checkExtensions.mjs` → `pnpm exec gcp-tools check extensions`
- `checkFeatureFlags.mjs` → `pnpm exec gcp-tools check feature-flags`
- `checkMigrations.mjs` → `pnpm exec gcp-tools check migrations`

### Authentication

- `auth.sh` → `pnpm exec gcp-tools auth login`
- `gcloud-reauth.sh` → `pnpm exec gcp-tools auth reauth`
- `setCreds.js` → Integrated into authentication system

### GitLab Integration

- `collect-gitlab-commits.mjs` → `pnpm exec gcp-tools gitlab commits`
- `gitlab-commits.mjs` → `pnpm exec gcp-tools gitlab commits`

## 🛠️ Troubleshooting

### Common Issues

**Authentication Errors**

```bash
# Check authentication status
pnpm exec gcp-tools auth status

# Re-authenticate if needed
pnpm exec gcp-tools auth reauth --project my-project-dev
```

**Configuration Issues**

```bash
# Verify configuration
pnpm exec gcp-tools --config ./config/projects.json --help

# Check if projects are configured
cat config/projects.json
```

**Teams Notifications Not Working**

```bash
# Test Teams connection
pnpm exec gcp-tools gitlab test  # This will also test Teams integration

# Check Teams webhook URL in config
grep teamsWebhookUrl config/projects.json
```

**Deployment Failures**

```bash
# Check function status
pnpm exec gcp-tools monitor status --project my-project-dev

# View function logs
pnpm exec gcp-tools monitor logs --project my-project-dev --function function-name

# Run pre-deployment checks
pnpm exec gcp-tools check pre-deploy --environment dev
```

### Getting Help

- Run `pnpm exec gcp-tools <command> --help` for specific command help
- Check the logs directory for detailed operation logs
- Use `--verbose` flag for detailed debugging information
- Review Teams notifications for operation status

## 🎯 Key Benefits

### **1. Unified Interface**

- **Single CLI**: One tool instead of 50+ individual scripts
- **Consistent Commands**: Standardized syntax and options across all operations
- **Integrated Help**: Comprehensive help system with examples

### **2. Enhanced Reliability**

- **Error Handling**: Robust error management with detailed error messages
- **Progress Feedback**: Real-time progress indicators for long operations
- **Validation**: Comprehensive input validation and configuration checking

### **3. Better User Experience**

- **Interactive Prompts**: Smart defaults and guided workflows
- **Teams Notifications**: Automatic notifications for all operations
- **Detailed Logging**: Multi-level logging with timestamps and context

### **4. Improved Security**

- **Centralized Auth**: Unified authentication management
- **Secure Defaults**: Safe default behaviors and confirmation prompts
- **Audit Trail**: Complete operation tracking and logging

### **5. Enhanced Maintainability**

- **Modular Architecture**: Clean separation of concerns
- **Consistent Patterns**: Standardized code patterns across all commands
- **Comprehensive Testing**: Built-in validation and error handling

### **6. Local Storage Benefits**

- **Portability**: No external database dependencies
- **Performance**: Faster data access (local files vs network)
- **Transparency**: Data stored in human-readable JSON format
- **Offline Support**: Works without internet connection

## 📈 Development

### Adding New Commands

1. Create command file in appropriate directory under `src/commands/`
2. Export command using Commander.js
3. Import and add to main CLI in `src/cli.js`

### Testing

```bash
# Test individual commands
pnpm exec gcp-tools secrets list --help
pnpm exec gcp-tools deploy functions --help

# Test with verbose logging
pnpm exec gcp-tools secrets compare --verbose
```

### Linting

```bash
# Run linting
pnpm run lint

# Fix linting issues
pnpm run lint:fix
```

## 📝 License

MIT License - see LICENSE file for details

---

## 🎉 Summary

The unified GCP tools provide a comprehensive, maintainable solution for managing Firebase/GCP projects. With **50+ legacy tools** successfully migrated into **7 command categories** with **30+ individual commands**, the new architecture offers:

- **Better Developer Experience**: Single CLI with consistent interface
- **Enhanced Reliability**: Robust error handling and validation
- **Improved Security**: Centralized authentication and secure defaults
- **Complete Integration**: Teams notifications and GitLab integration
- **Future-Proof Architecture**: Modular design for easy extension
- **Local Storage**: Portable, offline-capable data management

The unified GCP tools are production-ready and will significantly improve your Firebase/GCP project management workflow!
