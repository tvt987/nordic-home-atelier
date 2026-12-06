import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../docs/04-engineering-skills.md?raw';
import type { Language } from '../i18n/translations';

export interface ProjectDocEntry {
  readonly id: 'overview' | 'user-guide' | 'tech-architecture' | 'engineering-skills';
  readonly index: number;
  readonly filename: string;
  readonly code: string;
  readonly tabVi: string;
  readonly tabEn: string;
  readonly content: string;
}

export const PROJECT_DOCS: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    index: 0,
    filename: 'docs/01-project-overview.md',
    code: '01',
    tabVi: 'Tổng Quan',
    tabEn: 'Overview',
    content: overviewDoc,
  },
  {
    id: 'user-guide',
    index: 1,
    filename: 'docs/02-user-guide.md',
    code: '02',
    tabVi: 'Hướng Dẫn',
    tabEn: 'User Guide',
    content: userGuideDoc,
  },
  {
    id: 'tech-architecture',
    index: 2,
    filename: 'docs/03-tech-architecture.md',
    code: '03',
    tabVi: 'Công Nghệ',
    tabEn: 'Tech Stack',
    content: techArchDoc,
  },
  {
    id: 'engineering-skills',
    index: 3,
    filename: 'docs/04-engineering-skills.md',
    code: '04',
    tabVi: 'Kỹ Năng',
    tabEn: 'Skills',
    content: skillsDoc,
  },
] as const;

export interface ProjectDocsDrawerProps {
  lang?: Language;
  open?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  renderLauncher?: boolean;
}

type TableAlign = 'left' | 'center' | 'right';

interface HeadingAnchor {
  readonly id: string;
  readonly level: number;
  readonly text: string;
}

type MarkdownBlock =
  | { readonly kind: 'heading'; readonly level: 1 | 2 | 3 | 4; readonly id: string; readonly text: string }
  | { readonly kind: 'paragraph'; readonly text: string }
  | { readonly kind: 'hr' }
  | { readonly kind: 'blockquote'; readonly lines: readonly string[] }
  | { readonly kind: 'code'; readonly lang: string; readonly code: string }
  | { readonly kind: 'ul'; readonly items: readonly string[] }
  | { readonly kind: 'ol'; readonly items: readonly string[] }
  | {
      readonly kind: 'table';
      readonly headers: readonly string[];
      readonly aligns: readonly TableAlign[];
      readonly rows: readonly (readonly string[])[];
    };

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i] ?? '';
    const next = trimmed[i + 1] ?? '';
    if (ch === '\\' && next === '|') {
      current += '|';
      i += 1;
    } else if (ch === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  if (cells.length === 0) return false;
  return cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseTableAligns(line: string): TableAlign[] {
  return splitTableRow(line).map((cell) => {
    const starts = cell.startsWith(':');
    const ends = cell.endsWith(':');
    if (starts && ends) return 'center';
    if (ends) return 'right';
    return 'left';
  });
}

function parseMarkdown(rawMarkdown: string): { blocks: MarkdownBlock[]; headings: HeadingAnchor[] } {
  const normalized = rawMarkdown.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  const headings: HeadingAnchor[] = [];

  let i = 0;
  let headingCounter = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (trimmed === '') {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const cur = lines[i] ?? '';
        if (cur.trim().startsWith('```')) {
          i += 1;
          break;
        }
        codeLines.push(cur);
        i += 1;
      }
      blocks.push({ kind: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ kind: 'hr' });
      i += 1;
      continue;
    }

    // Heading (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const hashes = headingMatch[1] ?? '#';
      const text = (headingMatch[2] ?? '').trim();
      const level = Math.min(4, Math.max(1, hashes.length)) as 1 | 2 | 3 | 4;
      const id = `doc-sec-${headingCounter}`;
      headingCounter += 1;
      blocks.push({ kind: 'heading', level, id, text });
      if (level === 2) {
        headings.push({ id, level, text });
      }
      i += 1;
      continue;
    }

    // GFM Table
    const nextLine = lines[i + 1] ?? '';
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(nextLine)) {
      const headers = splitTableRow(trimmed);
      const aligns = parseTableAligns(nextLine);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length) {
        const rowLine = lines[i] ?? '';
        if (!rowLine.trim() || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ kind: 'table', headers, aligns, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const q = (lines[i] ?? '').trim();
        if (!q.startsWith('>')) break;
        quoteLines.push(q.replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ kind: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered list (- or *)
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i] ?? '';
        const ulMatch = /^(\s*)[-*]\s+(.+)$/.exec(cur);
        if (!ulMatch) break;
        const indent = (ulMatch[1] ?? '').length;
        const body = (ulMatch[2] ?? '').trim();
        items.push(indent >= 2 ? `  ${body}` : body);
        i += 1;
      }
      blocks.push({ kind: 'ul', items });
      continue;
    }

    // Ordered list (1. 2. ...)
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i] ?? '';
        const olMatch = /^\s*\d+\.\s+(.+)$/.exec(cur);
        if (!olMatch) break;
        items.push((olMatch[1] ?? '').trim());
        i += 1;
      }
      blocks.push({ kind: 'ol', items });
      continue;
    }

    // Paragraph (coalesce contiguous non-special lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const cur = lines[i] ?? '';
      const curTrim = cur.trim();
      if (
        curTrim === '' ||
        curTrim.startsWith('```') ||
        curTrim.startsWith('#') ||
        curTrim.startsWith('>') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(curTrim) ||
        /^\s*[-*]\s+/.test(cur) ||
        /^\s*\d+\.\s+/.test(cur) ||
        (curTrim.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1] ?? ''))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i += 1;
    }
    blocks.push({ kind: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, headings };
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let lastIndex = 0;
  let tokenIdx = 0;
  let match: RegExpExecArray | null = tokenRegex.exec(text);

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <Fragment key={`${keyPrefix}-t-${tokenIdx}`}>{text.slice(lastIndex, match.index)}</Fragment>
      );
      tokenIdx += 1;
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${tokenIdx}`}
          className="font-mono-tech rounded border px-1 py-0.5 text-[0.86em]"
          style={{
            backgroundColor: 'var(--surface-elevated)',
            borderColor: 'var(--border)',
            color: 'var(--walnut-deep)',
          }}
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${tokenIdx}`} className="font-semibold text-[var(--ink)]">
          {renderInlineMarkdown(token.slice(2, -2), `${keyPrefix}-bi-${tokenIdx}`)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}-e-${tokenIdx}`} className="italic text-[var(--ink)]">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${tokenIdx}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--walnut)] underline-offset-2 transition-colors hover:text-[var(--walnut)]"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(<Fragment key={`${keyPrefix}-r-${tokenIdx}`}>{token}</Fragment>);
      }
    }

    tokenIdx += 1;
    lastIndex = tokenRegex.lastIndex;
    match = tokenRegex.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={`${keyPrefix}-end`}>{text.slice(lastIndex)}</Fragment>);
  }

  return nodes;
}

function DocsBookIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      <path d="M8 7h8" />
      <path d="M8 11h6" />
    </svg>
  );
}

function CopyDocIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CloseDrawerIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export function ProjectDocsDrawer({
  lang = 'en',
  open,
  onOpen,
  onClose,
  renderLauncher = false,
}: ProjectDocsDrawerProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const isControlled = typeof open === 'boolean';
  const isOpen = isControlled ? open : internalOpen;

  const activeDoc = PROJECT_DOCS[activeIndex] ?? PROJECT_DOCS[0]!;
  const parsed = useMemo(() => parseMarkdown(activeDoc.content), [activeDoc.content]);

  const handleOpen = () => {
    if (!isControlled) setInternalOpen(true);
    onOpen?.();
  };

  const handleClose = () => {
    if (!isControlled) setInternalOpen(false);
    onClose?.();
  };

  // Pause background 3D WebGL stage cleanly (0% GPU) whenever Docs Reader is open
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: isOpen } }));
    return () => {
      window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
    };
  }, [isOpen]);

  // Escape key closes drawer
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Reset scroll to top on tab switch
  useEffect(() => {
    setCopied(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeIndex, isOpen]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(activeDoc.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted headless context
    }
  };

  const handleJumpSection = (anchorId: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`#${anchorId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      {renderLauncher && (
        <button
          type="button"
          data-testid="project-docs-launcher"
          onClick={handleOpen}
          className="no-print fixed right-4 bottom-4 z-40 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 font-mono-tech text-[11px] font-semibold tracking-[0.08em] uppercase shadow-xl transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--walnut)',
            color: 'var(--ink)',
          }}
        >
          <DocsBookIcon className="h-3.5 w-3.5 text-[var(--walnut)]" />
          <span>{lang === 'vi' ? 'Tài Liệu Dự Án' : 'Docs & Tech'}</span>
        </button>
      )}

      {isOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5"
          style={{ backgroundColor: 'rgba(14, 12, 10, 0.68)' }}
          onClick={handleClose}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={
              lang === 'vi'
                ? 'Hồ Sơ Tài Liệu Kỹ Thuật Nordic Home Atelier'
                : 'Nordic Home Atelier Engineering Dossier & Documentation'
            }
            data-testid="project-docs-drawer"
            onClick={(e) => e.stopPropagation()}
            className="flex h-[min(90vh,820px)] w-[min(96vw,980px)] flex-col overflow-hidden rounded-2xl border shadow-2xl"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink)',
            }}
          >
            {/* Drawer Header */}
            <header
              className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-6"
              style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] uppercase"
                    style={{
                      backgroundColor: 'var(--walnut-soft)',
                      borderColor: 'var(--walnut)',
                      color: 'var(--walnut)',
                    }}
                  >
                    <DocsBookIcon className="h-3 w-3" />
                    <span>{lang === 'vi' ? 'Hồ Sơ Kỹ Thuật' : 'Engineering Dossier'}</span>
                  </span>
                  <span className="font-mono-tech text-[10px] tracking-[0.08em] text-[var(--ink-faint)]">
                    {activeDoc.filename}
                  </span>
                </div>
                <h2 className="font-display mt-1 text-lg font-semibold tracking-[0.04em] sm:text-xl">
                  Nordic Home Atelier v5.0 —{' '}
                  {lang === 'vi' ? 'Tài Liệu Kiến Trúc & Hướng Dẫn' : 'Architecture & User Dossier'}
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="font-mono-tech inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)] cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border-strong)',
                    color: copied ? 'var(--sage)' : 'var(--ink)',
                  }}
                >
                  <CopyDocIcon className="h-3.5 w-3.5" />
                  <span>
                    {copied
                      ? lang === 'vi'
                        ? 'Đã Sao Chép'
                        : 'Copied MD'
                      : lang === 'vi'
                        ? 'Sao Chép MD'
                        : 'Copy Markdown'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close documentation reader"
                  className="inline-flex h-8 items-center gap-1 rounded-full border px-2.5 font-mono-tech text-[10px] font-semibold uppercase transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)] cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--ink-muted)',
                  }}
                >
                  <span className="hidden sm:inline">ESC</span>
                  <CloseDrawerIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </header>

            {/* 4 Standalone Document Tabs */}
            <nav
              aria-label="Documentation Sections"
              role="tablist"
              className="grid grid-cols-2 gap-1.5 border-b px-4 py-2.5 sm:grid-cols-4 sm:px-6"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              {PROJECT_DOCS.map((doc) => {
                const isActive = doc.index === activeIndex;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={`project-docs-tab-${doc.index}`}
                    onClick={() => setActiveIndex(doc.index)}
                    className="flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer"
                    style={
                      isActive
                        ? {
                            backgroundColor: 'var(--btn-primary-bg)',
                            borderColor: 'var(--btn-primary-bg)',
                            color: 'var(--btn-primary-ink)',
                          }
                        : {
                            backgroundColor: 'var(--surface)',
                            borderColor: 'var(--border)',
                            color: 'var(--ink)',
                          }
                    }
                  >
                    <span className="font-mono-tech text-[10px] font-bold tracking-[0.08em] uppercase">
                      {doc.code} {doc.tabVi}
                    </span>
                    <span
                      className="font-mono-tech mt-0.5 text-[9px] tracking-[0.06em] uppercase"
                      style={{ opacity: isActive ? 0.88 : 0.65 }}
                    >
                      {doc.tabEn}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Section Jump Bar */}
            {parsed.headings.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5 border-b px-4 py-2 sm:px-6"
                style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
              >
                <span className="font-mono-tech shrink-0 text-[9px] font-semibold tracking-[0.12em] uppercase text-[var(--ink-faint)]">
                  {lang === 'vi' ? 'Mục Lục:' : 'Jump:'}
                </span>
                {parsed.headings.map((h) => {
                  const cleanLabel = (h.text.split(' / ')[0] ?? h.text).replace(/`/g, '').trim();
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => handleJumpSection(h.id)}
                      className="font-mono-tech rounded-full border px-2.5 py-0.5 text-[10px] transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)] cursor-pointer"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      {cleanLabel}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Scrollable Pure-React JSX Markdown Body */}
            <div
              ref={scrollContainerRef}
              className="scroll-contain min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7 sm:py-6"
            >
              <article className="mx-auto max-w-[820px] space-y-4 text-[13.5px] leading-relaxed text-[var(--ink-muted)] sm:text-[14px]">
                {parsed.blocks.map((block, bIdx) => {
                  const key = `${activeDoc.id}-b-${bIdx}`;
                  switch (block.kind) {
                    case 'heading': {
                      if (block.level === 1) {
                        return (
                          <h1
                            key={key}
                            id={block.id}
                            className="font-display border-b pb-2.5 text-2xl font-semibold tracking-[0.02em] text-[var(--ink)] sm:text-[28px]"
                            style={{ borderColor: 'var(--border)' }}
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h1>
                        );
                      }
                      if (block.level === 2) {
                        return (
                          <h2
                            key={key}
                            id={block.id}
                            className="font-display pt-3 text-xl font-semibold tracking-[0.02em] text-[var(--ink)] sm:text-[22px]"
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h2>
                        );
                      }
                      if (block.level === 3) {
                        return (
                          <h3
                            key={key}
                            id={block.id}
                            className="pt-1.5 text-[15px] font-semibold text-[var(--walnut-deep)]"
                          >
                            {renderInlineMarkdown(block.text, key)}
                          </h3>
                        );
                      }
                      return (
                        <h4
                          key={key}
                          id={block.id}
                          className="font-mono-tech pt-1 text-xs font-semibold tracking-[0.08em] uppercase text-[var(--ink)]"
                        >
                          {renderInlineMarkdown(block.text, key)}
                        </h4>
                      );
                    }

                    case 'hr':
                      return <hr key={key} className="my-4 border-t" style={{ borderColor: 'var(--border)' }} />;

                    case 'paragraph':
                      return (
                        <p key={key} className="text-[var(--ink-muted)]">
                          {renderInlineMarkdown(block.text, key)}
                        </p>
                      );

                    case 'blockquote':
                      return (
                        <blockquote
                          key={key}
                          className="rounded-r-xl border-l-2 px-4 py-2.5 text-[13px] italic"
                          style={{
                            borderColor: 'var(--walnut)',
                            backgroundColor: 'var(--surface-subtle)',
                            color: 'var(--ink)',
                          }}
                        >
                          {block.lines.map((ln, qIdx) => (
                            <p key={`${key}-q-${qIdx}`}>{renderInlineMarkdown(ln, `${key}-q-${qIdx}`)}</p>
                          ))}
                        </blockquote>
                      );

                    case 'code':
                      return (
                        <div
                          key={key}
                          className="overflow-hidden rounded-xl border"
                          style={{
                            borderColor: 'var(--border-strong)',
                            backgroundColor: 'var(--surface-subtle)',
                          }}
                        >
                          {block.lang && (
                            <div
                              className="border-b px-3 py-1 font-mono-tech text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--ink-faint)]"
                              style={{ borderColor: 'var(--border)' }}
                            >
                              {block.lang}
                            </div>
                          )}
                          <pre className="font-mono-tech overflow-x-auto p-3.5 text-[11.5px] leading-5 text-[var(--ink)]">
                            <code>{block.code}</code>
                          </pre>
                        </div>
                      );

                    case 'ul':
                      return (
                        <ul key={key} className="space-y-1.5 pl-5 list-disc marker:text-[var(--walnut)]">
                          {block.items.map((item, liIdx) => {
                            const isNested = item.startsWith('  ');
                            const text = isNested ? item.trim() : item;
                            return (
                              <li
                                key={`${key}-ul-${liIdx}`}
                                className={isNested ? 'ml-4 list-[circle]' : undefined}
                              >
                                {renderInlineMarkdown(text, `${key}-ul-${liIdx}`)}
                              </li>
                            );
                          })}
                        </ul>
                      );

                    case 'ol':
                      return (
                        <ol key={key} className="space-y-1.5 pl-5 list-decimal marker:font-mono-tech marker:text-[var(--walnut)]">
                          {block.items.map((item, liIdx) => (
                            <li key={`${key}-ol-${liIdx}`}>
                              {renderInlineMarkdown(item, `${key}-ol-${liIdx}`)}
                            </li>
                          ))}
                        </ol>
                      );

                    case 'table':
                      return (
                        <div
                          key={key}
                          className="overflow-x-auto rounded-xl border"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          <table className="w-full border-collapse text-left text-[12.5px]">
                            <thead>
                              <tr style={{ backgroundColor: 'var(--surface-elevated)' }}>
                                {block.headers.map((header, hIdx) => {
                                  const align = block.aligns[hIdx] ?? 'left';
                                  return (
                                    <th
                                      key={`${key}-th-${hIdx}`}
                                      className="font-mono-tech border-b px-3 py-2 text-[11px] font-semibold tracking-[0.04em] text-[var(--ink)]"
                                      style={{
                                        borderColor: 'var(--border-strong)',
                                        textAlign: align,
                                      }}
                                    >
                                      {renderInlineMarkdown(header, `${key}-th-${hIdx}`)}
                                    </th>
                                  );
                                })}
                              </tr>
                            </thead>
                            <tbody>
                              {block.rows.map((row, rIdx) => (
                                <tr
                                  key={`${key}-tr-${rIdx}`}
                                  style={{
                                    backgroundColor:
                                      rIdx % 2 === 1 ? 'var(--surface-subtle)' : 'var(--surface)',
                                  }}
                                >
                                  {block.headers.map((_, cIdx) => {
                                    const cell = row[cIdx] ?? '';
                                    const align = block.aligns[cIdx] ?? 'left';
                                    return (
                                      <td
                                        key={`${key}-td-${rIdx}-${cIdx}`}
                                        className="border-b px-3 py-2 align-top text-[var(--ink-muted)]"
                                        style={{
                                          borderColor: 'var(--border)',
                                          textAlign: align,
                                        }}
                                      >
                                        {renderInlineMarkdown(cell, `${key}-td-${rIdx}-${cIdx}`)}
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                  }
                })}
              </article>
            </div>

            {/* Footer */}
            <footer
              className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-[11px] sm:px-6"
              style={{ backgroundColor: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
            >
              <span className="font-mono-tech text-[10px] tracking-[0.06em] text-[var(--ink-faint)]">
                {lang === 'vi'
                  ? 'WebGL 3D tạm dừng tự động (0% GPU) khi đọc tài liệu · Pure React JSX Zero-XSS'
                  : 'Background 3D WebGL auto-paused (0% GPU) while reading · Pure React JSX Zero-XSS'}
              </span>
              <span className="font-mono-tech text-[10px] font-semibold text-[var(--walnut)]">
                {activeDoc.code} / 04 · TVT Studio
              </span>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}

export default ProjectDocsDrawer;
