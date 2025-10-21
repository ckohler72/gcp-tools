#!/bin/bash

echo "Building GCP Tools..."
npm run build

echo "Publishing to npm..."
npm publish --access public

echo "Done! Version 1.1.6 published with dot file configuration and inquirer fix."
