const dotenv = require("dotenv");
const path = require("path");

const envPath = path.resolve(__dirname, ".env.production");
const envConfig = dotenv.config({ path: envPath });

if (envConfig.error) {
  console.warn(`[ecosystem] Warning: could not load ${envPath}:`, envConfig.error.message);
}

const envVars = envConfig.parsed || {};

module.exports = {
  apps: [
    {
      name: "alsaedy-frontend",
      script: "./server.js",
      instances: 1,
      exec_mode: "fork",
      env: {
        PORT: 5174,
        ...envVars,
        NODE_ENV: "production",
      },
      error_file: "./logs/pm2-error.log",
      out_file: "./logs/pm2-out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000,
    },
  ],
};
