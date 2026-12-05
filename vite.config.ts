import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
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
          if (normalized.includes('/node_modules/three/')) {
            return 'three';
          }
          if (
            normalized.includes('/src/graphics/') ||
            normalized.includes('/src/components/Penthouse3DStage') ||
            normalized.includes('/src/components/penthouse3DBuilders')
          ) {
            return 'graphics-aaa';
          }
          if (
            normalized.includes('/node_modules/qrcode/') ||
            normalized.includes('/src/engines/') ||
            normalized.includes('/src/components/LoftInspectorRail') ||
            normalized.includes('/src/components/BelowFoldStudios') ||
            normalized.includes('/src/components/RoomPlannerSection') ||
            normalized.includes('/src/components/DesignComparatorSection') ||
            normalized.includes('/src/components/DaylightErgonomicsLab') ||
            normalized.includes('/src/components/MaterialTradeoffLab') ||
            normalized.includes('/src/components/BomCheckoutSection') ||
            normalized.includes('/src/components/CollectionSection') ||
            normalized.includes('/src/components/PrintableProposal')
          ) {
            return 'workbench-deep';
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
