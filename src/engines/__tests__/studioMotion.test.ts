import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { detectRenderTier } from '../../graphics/studioStageRuntime';
import {
  MAX_FRAME_DT_SEC,
  SECTION_ANCHORS,
  TELEMETRY_INTERVAL_MS,
  clampFrameDelta,
  computeDampFactor,
  createFpsTelemetryTracker,
  formatFpsTelemetry,
  isEditableKeyboardTarget,
  resolveNordicShortcut,
  shouldRunRafLoop,
} from '../studioMotion';

describe('Wave 9 Studio Motion & rAF Lifecycle (nordic-home-atelier)', () => {
  it('clamps frame delta to <= 0.05s and resets clock on resume', () => {
    expect(clampFrameDelta(1200, 0)).toBe(0);
    expect(clampFrameDelta(1208.33, 1200)).toBeCloseTo(0.00833, 4);
    expect(clampFrameDelta(8200, 1200)).toBe(MAX_FRAME_DT_SEC);
  });

  it('maintains frame-rate-independent damping at 60Hz and 120Hz', () => {
    const step60 = 1 - computeDampFactor(8.5, 1 / 60);
    const twoSteps120 = Math.pow(1 - computeDampFactor(8.5, 1 / 120), 2);
    expect(twoSteps120).toBeCloseTo(step60, 8);
  });

  it('pauses 3D rAF loop on hidden tab, off-screen IO, or manual pause', () => {
    expect(shouldRunRafLoop(false, true, false)).toBe(true);
    expect(shouldRunRafLoop(true, true, false)).toBe(false);
    expect(shouldRunRafLoop(false, false, false)).toBe(false);
    expect(shouldRunRafLoop(false, true, true)).toBe(false);
  });

  it('throttles FPS telemetry to >= 500ms windows without 60Hz React re-renders', () => {
    const tracker = createFpsTelemetryTracker(TELEMETRY_INTERVAL_MS);
    expect(tracker.sample(0)).toBeNull();
    let sample = null;
    for (let i = 1; i <= 29; i += 1) {
      sample = tracker.sample(i * 16.67);
    }
    expect(sample).toBeNull();
    const emitted = tracker.sample(31 * 16.67);
    expect(emitted).not.toBeNull();
    expect(emitted!.label).toMatch(/^\d+ FPS · \d+\.\dms$/);
    expect(formatFpsTelemetry(0, 0, true)).toBe('PAUSED · 0.0ms');
  });

  it('maps 1-6 sections, Space, R/Shift+R, L, ? while preserving furniture rotate R and input safety', () => {
    expect(SECTION_ANCHORS).toHaveLength(6);
    const body = { tagName: 'BODY', isContentEditable: false } as unknown as EventTarget;
    expect(resolveNordicShortcut({ key: '1', target: body }, false)).toEqual({ type: 'jump_section', index: 0 });
    expect(resolveNordicShortcut({ key: '6', target: body }, false)).toEqual({ type: 'jump_section', index: 5 });
    expect(resolveNordicShortcut({ key: ' ', code: 'Space', target: body }, false)).toEqual({ type: 'toggle_play_pause' });
    expect(resolveNordicShortcut({ key: 'r', target: body }, false)).toEqual({ type: 'reset_camera' });
    // When furniture is selected, plain R is preserved for 90-degree furniture rotate
    expect(resolveNordicShortcut({ key: 'r', target: body }, true)).toBeNull();
    expect(resolveNordicShortcut({ key: 'R', shiftKey: true, target: body }, true)).toEqual({ type: 'reset_camera' });
    expect(resolveNordicShortcut({ key: 'l', target: body }, true)).toEqual({ type: 'toggle_locale' });
    expect(resolveNordicShortcut({ key: '?', target: body }, true)).toEqual({ type: 'toggle_help' });

    const input = { tagName: 'INPUT', isContentEditable: false } as unknown as EventTarget;
    expect(isEditableKeyboardTarget(input)).toBe(true);
    expect(resolveNordicShortcut({ key: 'l', target: input }, false)).toBeNull();
  });

  it('enforces Round 16 zero-PointLight shaders, v2 laptop DPR caps, and >=45ms raycast throttling', () => {
    const mockGl = (rendererName: string) =>
      ({
        VERTEX_SHADER: 0x8b31,
        HIGH_FLOAT: 0x8df2,
        RENDERER: 0x1f01,
        VENDOR: 0x1f00,
        getShaderPrecisionFormat: () => ({ precision: 23 }),
        getExtension: (ext: string) =>
          ext === 'WEBGL_debug_renderer_info'
            ? { UNMASKED_RENDERER_WEBGL: 0x9246, UNMASKED_VENDOR_WEBGL: 0x9245 }
            : null,
        getParameter: (param: number) => (param === 0x9246 ? rendererName : 'WebGL 2.0'),
      }) as unknown as WebGL2RenderingContext;

    const igpu = detectRenderTier(mockGl('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics, Direct3D11)'));
    expect(igpu.tier).toBe('high-gpu');
    expect(igpu.maxDpr).toBeLessThanOrEqual(1.25);
    expect(igpu.shadowMapSize).toBe(1024);
    expect(igpu.shadowAutoUpdate).toBe(false);
    expect(igpu.enableBloom).toBe(false);

    const dgpu = detectRenderTier(mockGl('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070, Direct3D11)'));
    expect(dgpu.tier).toBe('high-gpu');
    expect(dgpu.maxDpr).toBeLessThanOrEqual(1.5);
    expect(dgpu.shadowAutoUpdate).toBe(false);

    const sw = detectRenderTier(mockGl('Google SwiftShader'));
    expect(sw.tier).toBe('balanced-swiftshader');
    expect(sw.maxDpr).toBeLessThanOrEqual(1.0);

    const buildersSrc = readFileSync(
      resolve(__dirname, '../../components/penthouse3DBuilders.ts'),
      'utf8'
    );
    const stageSrc = readFileSync(
      resolve(__dirname, '../../components/Penthouse3DStage.tsx'),
      'utf8'
    );
    expect(buildersSrc).not.toContain('new THREE.PointLight');
    expect(stageSrc).not.toContain('new THREE.PointLight');
    expect(stageSrc).toContain('lastHoverRaycastMs < 48');
    expect(stageSrc).toContain('lastDragRaycastMs < 46');
  });
});
