import { FullConfig } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { getE2EEnvironment } from './utils/e2e-environment';

async function globalSetup(config: FullConfig) {
  const e2eEnvironment = getE2EEnvironment();

  // Create auth directory
  const authDir = path.resolve(__dirname, '..', 'playwright', '.auth');
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }
  
  // Check if baseURL is accessible
  const baseURL = String(config.projects[0].use?.baseURL || e2eEnvironment.baseURL);
  console.log(`Testing against: ${baseURL}`);
  
  // Verify the server is running
  try {
    const response = await fetch(baseURL);
    console.log(`Server responded with status: ${response.status}`);
  } catch {
    console.warn('Server not running, tests will start it via webServer config');
  }
}

export default globalSetup;
