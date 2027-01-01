import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { precachePlugin } from './scripts/precache-plugin.mjs';

export default defineConfig({
  base: '/pulsefit-pwa/',
  plugins: [react(), precachePlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        // React and the icons change rarely: their own files stay cached across app updates
        manualChunks: (id) => {
          if (/node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)) return 'react';
          if (/node_modules[\\/]lucide-react[\\/]/.test(id)) return 'icons';
          return undefined;
        },
      },
    },
  },
});
