import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, path.resolve(rootDir, 'server'), '');
  const apiKey = serverEnv.LOCAL_API_KEY;

  return {
    base: './',
    plugins: [vue()],
    css: {
      postcss: {
        plugins: [],
      },
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:5024',
          changeOrigin: true,
          configure: proxy => {
            if (apiKey) {
              proxy.on('proxyReq', proxyReq => {
                proxyReq.setHeader('x-api-key', apiKey);
              });
            }
          },
        },
      },
    },
  };
});
