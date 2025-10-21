#!/bin/bash
# Activate nvm and run gcp-tools CLI

# Load nvm
source ~/.nvm/nvm.sh

# Use the Node.js version specified in .nvmrc
nvm use

# Run the CLI with all passed arguments
node src/cli.js "$@"
