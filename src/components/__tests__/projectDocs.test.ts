import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROJECT_DOCS } from '../ProjectDocsDrawer';

const REPO_ROOT = resolve(__dirname, '..', '..', '..');
const FORBIDDEN_EMOJI_OR_DINGBAT = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const FORBIDDEN_HTML_XSS_IN_DOCS = /<\s*(script|iframe|object|embed|style|svg|img)\b|on(?:error|load|click)\s*=|javascript:/i;

describe('Nordic Home Atelier Standalone Engineering Dossier (docs/01..04)', () => {
  it('loads all 4 standalone markdown docs non-empty via Vite ?raw matching disk files', () => {
    expect(PROJECT_DOCS).toHaveLength(4);
    const expectedFiles = [
      'docs/01-project-overview.md',
      'docs/02-user-guide.md',
      'docs/03-tech-architecture.md',
      'docs/04-engineering-skills.md',
    ];

    PROJECT_DOCS.forEach((doc, idx) => {
      expect(doc.index).toBe(idx);
      expect(doc.filename).toBe(expectedFiles[idx]);
      expect(doc.content.trim().length).toBeGreaterThan(2000);

      const diskContent = readFileSync(resolve(REPO_ROOT, doc.filename), 'utf8');
      expect(doc.content).toBe(diskContent);
      expect(doc.content).toMatch(/^#\s+0[1-4]\./m);
      expect((doc.content.match(/^##\s+/gm) ?? []).length).toBeGreaterThanOrEqual(3);
    });
  });

  it('contains domain-grounded bilingual architectural facts in each dossier file', () => {
    const [overview, guide, arch, skills] = PROJECT_DOCS;

    expect(overview?.content).toContain('Nordic Home Atelier');
    expect(overview?.content).toContain('Astrid');
    expect(overview?.content).toContain('Freja');
    expect(overview?.content).toContain('Henrik');
    expect(overview?.content).toContain('.NET 10');

    expect(guide?.content).toContain('Design Walk');
    expect(guide?.content).toContain('Morning Coffee');
    expect(guide?.content).toContain('Smart Blinds');
    expect(guide?.content).toContain('Hygge Evening');
    expect(guide?.content).toContain('Circadian');
    expect(guide?.content).toContain('BOM');
    expect(guide?.content).toContain('NKBA');
    expect(guide?.content).toContain('Robot');

    expect(arch?.content).toContain('19.0.0');
    expect(arch?.content).toContain('0.187.0');
    expect(arch?.content).toContain('NUM_POINT_LIGHTS=0');
    expect(arch?.content).toContain('SwiftShader');
    expect(arch?.content).toContain('fenceSync');
    expect(arch?.content).toContain('tvt:pause-bg-webgl');
    expect(arch?.content).toContain('CSP');

    expect(skills?.content).toContain('Solution Architect');
    expect(skills?.content).toContain('Deterministic Twin');
    expect(skills?.content).toContain('GLSL');
    expect(skills?.content).toContain('Sabine');
    expect(skills?.content).toContain('VietQR');
    expect(skills?.content).toContain('Idempotency-Key');
    expect(skills?.content).toContain('Playwright');
  });

  it('contains zero UI emojis, zero dingbats, and zero raw HTML/XSS tags across all 4 docs', () => {
    for (const doc of PROJECT_DOCS) {
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(doc.content)).toBe(false);
      expect(FORBIDDEN_HTML_XSS_IN_DOCS.test(doc.content)).toBe(false);
    }
  });

  it('keeps ProjectDocsDrawer.tsx pure React JSX (zero dangerouslySetInnerHTML, innerHTML, eval, or UI emojis)', () => {
    const drawerSource = readFileSync(
      resolve(REPO_ROOT, 'src/components/ProjectDocsDrawer.tsx'),
      'utf8'
    );

    expect(drawerSource).not.toContain('dangerouslySetInnerHTML');
    expect(drawerSource).not.toContain('innerHTML');
    expect(drawerSource).not.toMatch(/\beval\s*\(/);
    expect(drawerSource).toContain('tvt:pause-bg-webgl');
    expect(drawerSource).toContain('data-testid="project-docs-drawer"');
    expect(drawerSource).toContain('data-testid={`project-docs-tab-${doc.index}`}');
    expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(drawerSource)).toBe(false);
  });
});
