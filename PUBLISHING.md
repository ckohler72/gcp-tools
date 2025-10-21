<!-- @format -->

# Publishing Guide for GCP Tools

This guide explains how to publish the GCP Tools package to npm.

## Prerequisites

1. **npm Account**: Create an account at [npmjs.com](https://www.npmjs.com/)
2. **Login**: `npm login` to authenticate with npm
3. **Package Name**: The package is scoped as `@ckohler72/gcp-tools`

## Publishing Steps

### 1. Prepare for Publishing

```bash
# Ensure all tests pass
npm test

# Lint the code
npm run lint

# Build the package
npm run build

# Verify the build
ls -la dist/
```

### 2. Configure for Public Access

```bash
# Make package public (for scoped packages)
npm publish --access public

# Or set default access for scoped packages
npm config set access public

# Verify access level
npm config get access
```

### 3. Version Management

```bash
# Patch version (1.0.0 -> 1.0.1)
npm run publish:patch

# Minor version (1.0.0 -> 1.1.0)
npm run publish:minor

# Major version (1.0.0 -> 2.0.0)
npm run publish:major
```

### 4. Manual Publishing

```bash
# Publish to npm (public)
npm publish --access public

# Publish with specific tag
npm publish --access public --tag beta

# Publish to specific registry
npm publish --access public --registry https://registry.npmjs.org/
```

### 4. Verify Publication

```bash
# Check package info
npm info @ckohler72/gcp-tools

# Test installation
npm install -g @ckohler72/gcp-tools@latest
gcp-tools --help
```

## Package Configuration

The package is configured with:

- **Scoped Name**: `@ckohler72/gcp-tools`
- **Binary**: `gcp-tools` (globally available)
- **Files**: Only `dist/`, `config/`, `scripts/`, `README.md`, `LICENSE`
- **Postinstall**: Automatic setup script
- **Engines**: Node.js 18+

## Scoped Package Considerations

Since this is a scoped package (`@ckohler72/gcp-tools`), it defaults to **private** access. To make it public:

```bash
# Set default access to public for scoped packages
npm config set access public

# Or specify access level during publish
npm publish --access public
```

**Important**: Scoped packages are private by default and require explicit public access configuration.

## Pre-publish Checklist

- [ ] All tests pass
- [ ] Code is linted
- [ ] README is updated
- [ ] Version is bumped
- [ ] Changelog is updated
- [ ] Package builds successfully
- [ ] Postinstall script works
- [ ] Binary is executable

## Post-publish Tasks

1. **Update Documentation**: Update any external documentation
2. **Announce Release**: Notify users of new features/fixes
3. **Monitor Issues**: Watch for installation or usage issues
4. **Update Dependencies**: Keep dependencies up to date

## Troubleshooting

### Common Issues

**Authentication Error**

```bash
npm login
# Enter username, password, email, and 2FA code
```

**Package Already Exists**

```bash
# Check if package exists
npm info @chriskohler/gcp-tools

# If exists, bump version
npm version patch
```

**Build Failures**

```bash
# Clean and rebuild
npm run clean
npm run build
```

**Permission Denied**

```bash
# Check npm permissions
npm whoami

# Ensure you own the package
npm owner ls @chriskohler/gcp-tools
```

## Package Structure

```
@chriskohler/gcp-tools/
├── dist/                    # Built source code
│   ├── cli.js              # Main CLI entry point
│   ├── core/               # Core modules
│   ├── commands/           # Command modules
│   ├── utils/              # Utility modules
│   ├── config/             # Configuration templates
│   └── scripts/            # Postinstall scripts
├── README.md               # Documentation
└── LICENSE                 # MIT License
```

## Version Strategy

- **Patch** (1.0.1): Bug fixes, minor improvements
- **Minor** (1.1.0): New features, backward compatible
- **Major** (2.0.0): Breaking changes, major rewrites

## Security Considerations

- Never commit API keys or secrets
- Use `.npmignore` to exclude sensitive files
- Regularly update dependencies
- Use `npm audit` to check for vulnerabilities

## Support

For publishing issues:

- Check npm status: [status.npmjs.org](https://status.npmjs.org/)
- Review npm documentation: [docs.npmjs.com](https://docs.npmjs.com/)
- Contact npm support if needed
