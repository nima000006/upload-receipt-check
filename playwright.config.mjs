import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const chosen = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || (existsSync('/usr/lib/chromium/chromium') ? '/usr/bin/chromium' : undefined);
export default defineConfig({
  testDir:'./tests', workers:1,
  use:{baseURL:'http://127.0.0.1:4779', ...(chosen ? {launchOptions:{executablePath:chosen}}:{})},
  webServer:{command:'node server.mjs',url:'http://127.0.0.1:4779/',reuseExistingServer:false,env:{PORT:'4779'}}
});
