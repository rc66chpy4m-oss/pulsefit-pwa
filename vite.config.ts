import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/pulsefit-pwa/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
