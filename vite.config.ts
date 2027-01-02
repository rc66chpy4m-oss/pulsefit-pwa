import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { precachePlugin } from './scripts/precache-plugin.mjs';

/** The iPhone app cannot use Google sign-in: no need to load its script at every start */
const withoutGoogleScript: Plugin = {
  name: 'pulsefit-ios-html',
  transformIndexHtml: (html) => html.replace(/\s*<script src="https:\/\/accounts\.google\.com[^>]*><\/script>/, ''),
};

// "vite build" is the GitHub Pages site, "vite build --mode ios" the files put inside the iPhone app
export default defineConfig(({ mode }) => ({
  base: mode === 'ios' ? './' : '/pulsefit-pwa/',
  plugins: [react(), ...(mode === 'ios' ? [withoutGoogleScript] : [precachePlugin()])],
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
}));
