import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/exoplanet-api': {
        target: 'https://exoplanetarchive.ipac.caltech.edu',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/exoplanet-api/, ''),
      },
      '/ll-api': {
        target: 'https://ll.thespacedevs.com/2.3.0',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ll-api/, ''),
      },
      '/epic-archive': {
        target: 'https://epic.gsfc.nasa.gov/archive',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/epic-archive/, ''),
      },
      '/noaa-api': {
        target: 'https://services.swpc.noaa.gov',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/noaa-api/, ''),
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'three-vendor': ['three', '@react-three/fiber', '@react-three/drei'],
          'leaflet-vendor': ['leaflet'],
        },
      },
    },
  },
});
