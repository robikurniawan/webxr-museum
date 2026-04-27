import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig(({ mode }) => ({
  root: '.',
  publicDir: 'public',
  server: {
    host: true,
    port: 5173,
    open: false
  },
  plugins: mode === 'https' ? [basicSsl()] : [],
  build: {
    outDir: 'dist',
    target: 'es2020'
  }
}));
