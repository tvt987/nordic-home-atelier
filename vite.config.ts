import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const LAZY_PRELOAD_EXCLUDES = [
  'three',
  'postprocessing',
  'graphics-aaa',
  'inspector-rail',
  'below-fold-studios',
  'export-pdf-qr',
  'ProjectDocsDrawer',
  'qrcode',
];

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 650,
    modulePreload: {
      polyfill: true,
      resolveDependencies(_filename, deps) {
        return deps.filter(
          (dep) => !LAZY_PRELOAD_EXCLUDES.some((token) => dep.includes(token))
        );
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (normalized.includes('/node_modules/three/examples/jsm/postprocessing/')) {
            return 'three-postprocessing';
          }
          if (normalized.includes('/node_modules/three/')) {
            return 'three';
          }
          if (
            normalized.includes('/node_modules/qrcode/') ||
            normalized.includes('/src/engines/qrSvg') ||
            normalized.includes('/src/engines/vietqr') ||
            normalized.includes('/src/components/QrCodeSvg') ||
            normalized.includes('/src/components/BomCheckoutSection') ||
            normalized.includes('/src/components/PrintableProposal')
          ) {
            return 'export-pdf-qr';
          }
          if (
            normalized.includes('/src/graphics/') ||
            normalized.includes('/src/components/Penthouse3DStage') ||
            normalized.includes('/src/components/penthouse3DBuilders') ||
            normalized.includes('/src/components/livingPenthouseActors') ||
            normalized.includes('/src/engines/penthouseActivityDirector') ||
            normalized.includes('/src/engines/penthouseGuidedTour') ||
            normalized.includes('/src/engines/nordicAudioFoley')
          ) {
            return 'graphics-aaa';
          }
          if (normalized.includes('/src/components/LoftInspectorRail')) {
            return 'inspector-rail';
          }
          if (
            normalized.includes('/src/components/BelowFoldStudios') ||
            normalized.includes('/src/components/RoomPlannerSection') ||
            normalized.includes('/src/components/DesignComparatorSection') ||
            normalized.includes('/src/components/DaylightErgonomicsLab') ||
            normalized.includes('/src/components/MaterialTradeoffLab') ||
            normalized.includes('/src/components/CollectionSection') ||
            normalized.includes('/src/components/MaterialRenovationSection')
          ) {
            return 'below-fold-studios';
          }
          if (normalized.includes('/src/components/ProjectDocsDrawer')) {
            return 'ProjectDocsDrawer';
          }
          if (
            normalized.includes('vite/preload-helper') ||
            normalized.includes('/src/components/Icons') ||
            normalized.includes('/src/engines/')
          ) {
            return 'atelier-core';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
