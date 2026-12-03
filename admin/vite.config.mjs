import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Middleware cung cấp /env.js động trong chế độ Vite Dev Server
 */
function adminEnvPlugin(env) {
  const port = env.PORT || 5001;
  const apiUrl = env.API_URL || 'http://localhost:5000';
  const payload = `window.__ENV__ = ${JSON.stringify({ API_URL: apiUrl, PORT: port })};`;

  return {
    name: 'admin-env-js',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl === '/env.js' || cleanUrl === '/portal/env.js') {
          res.setHeader('Content-Type', 'application/javascript');
          res.end(payload);
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const port = Number(env.PORT) || 5001;

  return {
    plugins: [react(), tailwindcss(), adminEnvPlugin(env)],
    server: {
      port,
      host: true,
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
  };
});
