import path from 'node:path';
import { once } from 'node:events';
import fs from 'fs-extra';
import PDFDocument from 'pdfkit';
import { AppError } from '../shared/errors/AppError.js';
import {
  normalizeDocumentationAnalysis,
  type DocumentationAnalysis,
  type DocumentationAnalysisJson,
} from '../types/documentation.js';

export const PDF_DOCUMENT_FILE_NAME = 'documentation.pdf' as const;

export type GeneratedPdfDocument = {
  name: typeof PDF_DOCUMENT_FILE_NAME;
  path: string;
};

type PdfSectionId =
  | 'projectSummary'
  | 'features'
  | 'installation'
  | 'techStack';

type PdfSection = {
  id: PdfSectionId;
  title: string;
  body: string;
};

type PdfTheme = {
  ink: string;
  muted: string;
  accent: string;
  rule: string;
  coverBg: string;
  coverInk: string;
};

const THEME: PdfTheme = {
  ink: '#1a1f2e',
  muted: '#5c6578',
  accent: '#0f766e',
  rule: '#d0d5dd',
  coverBg: '#0f172a',
  coverInk: '#f8fafc',
};

const PAGE = {
  margin: 56,
  width: 612,
  height: 792,
} as const;

const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2;

/**
 * Converts light markdown into readable plain text for PDF layout.
 */
export const markdownToPlainText = (markdown: string): string => {
  let text = markdown.replace(/\r\n/g, '\n');

  text = text.replace(/```[\w-]*\n?([\s\S]*?)```/g, (_match, code: string) =>
    code.trimEnd()
  );
  text = text.replace(/`([^`]+)`/g, '$1');
  text = text.replace(/^#{1,6}\s+/gm, '');
  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, '$1');
  text = text.replace(/\*\*([^*]+)\*\*/g, '$1');
  text = text.replace(/\*([^*]+)\*/g, '$1');
  text = text.replace(/__([^_]+)__/g, '$1');
  text = text.replace(/_([^_]+)_/g, '$1');
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
  text = text.replace(/^>\s?/gm, '');
  text = text.replace(/^[-*+]\s+/gm, '• ');
  text = text.replace(/^\d+\.\s+/gm, (match) => match);
  text = text.replace(/\n{3,}/g, '\n\n');

  return text.trim();
};

const extractProjectTitle = (analysis: DocumentationAnalysis): string => {
  const fromReadme = analysis.readme.match(/^#\s+(.+)$/m)?.[1]?.trim();
  if (fromReadme) {
    return fromReadme.replace(/[*_`]/g, '').trim();
  }

  const summaryLine = analysis.projectSummary
    .split(/\n/)
    .map((line) => line.trim())
    .find(Boolean);

  if (summaryLine && summaryLine.length <= 80) {
    return summaryLine.replace(/[*_`#]/g, '').trim();
  }

  return 'Project Documentation';
};

const buildSections = (analysis: DocumentationAnalysis): PdfSection[] => {
  const techStackBody =
    analysis.techStack.length > 0
      ? analysis.techStack.map((item) => `• ${item.trim()}`).join('\n')
      : '• No technologies detected.';

  return [
    {
      id: 'projectSummary',
      title: 'Project Summary',
      body: markdownToPlainText(analysis.projectSummary),
    },
    {
      id: 'features',
      title: 'Features',
      body: markdownToPlainText(analysis.featureDocumentation),
    },
    {
      id: 'installation',
      title: 'Installation',
      body: markdownToPlainText(analysis.installationGuide),
    },
    {
      id: 'techStack',
      title: 'Tech Stack',
      body: techStackBody,
    },
  ];
};

const formatGeneratedDate = (date = new Date()): string =>
  date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

const drawHorizontalRule = (
  doc: PDFKit.PDFDocument,
  y: number,
  color = THEME.rule
): void => {
  doc
    .save()
    .strokeColor(color)
    .lineWidth(1)
    .moveTo(PAGE.margin, y)
    .lineTo(PAGE.width - PAGE.margin, y)
    .stroke()
    .restore();
};

const ensureSpace = (
  doc: PDFKit.PDFDocument,
  needed: number,
  onNewPage: () => void
): void => {
  const bottomLimit = PAGE.height - PAGE.margin - 36;
  if (doc.y + needed > bottomLimit) {
    doc.addPage();
    onNewPage();
  }
};

const resetContentCursor = (doc: PDFKit.PDFDocument): void => {
  doc.y = PAGE.margin + 16;
};

const writeWrappedText = (
  doc: PDFKit.PDFDocument,
  text: string,
  options: {
    fontSize?: number;
    color?: string;
    lineGap?: number;
    align?: 'left' | 'center' | 'justify';
    font?: string;
  } = {}
): void => {
  const {
    fontSize = 11,
    color = THEME.ink,
    lineGap = 4,
    align = 'left',
    font = 'Helvetica',
  } = options;

  doc
    .font(font)
    .fontSize(fontSize)
    .fillColor(color)
    .text(text, PAGE.margin, doc.y, {
      width: CONTENT_WIDTH,
      align,
      lineGap,
    });
};

const renderCoverPage = (
  doc: PDFKit.PDFDocument,
  projectTitle: string,
  generatedAt: string
): void => {
  doc.rect(0, 0, PAGE.width, PAGE.height).fill(THEME.coverBg);

  doc
    .fillColor(THEME.accent)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text('DOCPILOT AI', PAGE.margin, 120, {
      width: CONTENT_WIDTH,
      align: 'left',
      characterSpacing: 2,
    });

  doc
    .fillColor(THEME.coverInk)
    .font('Helvetica-Bold')
    .fontSize(32)
    .text('Project Documentation', PAGE.margin, 170, {
      width: CONTENT_WIDTH,
      align: 'left',
    });

  doc
    .save()
    .strokeColor(THEME.accent)
    .lineWidth(3)
    .moveTo(PAGE.margin, 230)
    .lineTo(PAGE.margin + 72, 230)
    .stroke()
    .restore();

  doc
    .fillColor(THEME.coverInk)
    .font('Helvetica')
    .fontSize(16)
    .text(projectTitle, PAGE.margin, 260, {
      width: CONTENT_WIDTH,
      align: 'left',
    });

  doc
    .fillColor('#94a3b8')
    .font('Helvetica')
    .fontSize(11)
    .text(`Generated ${generatedAt}`, PAGE.margin, 720, {
      width: CONTENT_WIDTH,
      align: 'left',
    });
};

const renderTocSkeleton = (
  doc: PDFKit.PDFDocument,
  sections: PdfSection[]
): { tocPage: number; entryYs: number[] } => {
  doc.addPage();
  const tocPage = doc.bufferedPageRange().count - 1;

  doc
    .font('Helvetica-Bold')
    .fontSize(22)
    .fillColor(THEME.ink)
    .text('Table of Contents', PAGE.margin, PAGE.margin);

  drawHorizontalRule(doc, doc.y + 8, THEME.accent);
  doc.y += 28;

  const entryYs: number[] = [];

  for (const section of sections) {
    entryYs.push(doc.y);
    doc
      .font('Helvetica')
      .fontSize(12)
      .fillColor(THEME.ink)
      .text(section.title, PAGE.margin, doc.y, {
        width: CONTENT_WIDTH - 40,
        continued: false,
      });
    doc.y += 18;
  }

  return { tocPage, entryYs };
};

const fillTocPageNumbers = (
  doc: PDFKit.PDFDocument,
  tocPage: number,
  sections: PdfSection[],
  entryYs: number[],
  sectionPages: Record<PdfSectionId, number>
): void => {
  doc.switchToPage(tocPage);

  for (let index = 0; index < sections.length; index += 1) {
    const section = sections[index];
    const y = entryYs[index];
    if (!section || y === undefined) {
      continue;
    }

    const pageLabel = String(sectionPages[section.id]);
    doc
      .font('Helvetica')
      .fontSize(12)
      .fillColor(THEME.muted)
      .text(pageLabel, PAGE.width - PAGE.margin - 24, y, {
        width: 24,
        align: 'right',
        lineBreak: false,
      });
  }
};

const renderSection = (
  doc: PDFKit.PDFDocument,
  section: PdfSection,
  onNewPage: () => void
): void => {
  ensureSpace(doc, 80, onNewPage);

  doc
    .font('Helvetica-Bold')
    .fontSize(18)
    .fillColor(THEME.ink)
    .text(section.title, PAGE.margin, doc.y, { width: CONTENT_WIDTH });

  drawHorizontalRule(doc, doc.y + 6, THEME.accent);
  doc.moveDown(1.2);

  const paragraphs = section.body.split(/\n{2,}/).filter((p) => p.trim());

  for (const paragraph of paragraphs) {
    ensureSpace(doc, 40, onNewPage);

    const lines = paragraph.split('\n');
    for (const line of lines) {
      ensureSpace(doc, 24, onNewPage);
      const trimmed = line.trimEnd();
      if (!trimmed) {
        doc.moveDown(0.4);
        continue;
      }

      writeWrappedText(doc, trimmed, {
        fontSize: 11,
        color: THEME.ink,
        lineGap: 3,
      });
    }

    doc.moveDown(0.6);
  }
};

const applyPageChrome = (
  doc: PDFKit.PDFDocument,
  options: { projectTitle: string; skipCover?: boolean }
): void => {
  const range = doc.bufferedPageRange();
  const totalPages = range.count;

  for (let i = 0; i < totalPages; i += 1) {
    doc.switchToPage(i);

    const isCover = i === 0;
    if (isCover && options.skipCover !== false) {
      continue;
    }

    const displayNumber = i;
    const footerY = PAGE.height - 36;

    doc
      .save()
      .strokeColor(THEME.rule)
      .lineWidth(0.75)
      .moveTo(PAGE.margin, footerY - 10)
      .lineTo(PAGE.width - PAGE.margin, footerY - 10)
      .stroke()
      .restore();

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(THEME.muted)
      .text('DocPilot AI', PAGE.margin, footerY, {
        width: CONTENT_WIDTH / 2,
        align: 'left',
        lineBreak: false,
      });

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(THEME.muted)
      .text(`Page ${displayNumber} of ${totalPages - 1}`, PAGE.margin, footerY, {
        width: CONTENT_WIDTH,
        align: 'right',
        lineBreak: false,
      });

    if (!isCover) {
      doc
        .font('Helvetica')
        .fontSize(9)
        .fillColor(THEME.muted)
        .text(options.projectTitle, PAGE.margin, 28, {
          width: CONTENT_WIDTH,
          align: 'right',
          lineBreak: false,
          ellipsis: true,
        });
    }
  }
};

/**
 * Builds a professional documentation PDF buffer from structured analysis.
 */
export const buildDocumentationPdfBuffer = async (
  analysisInput: DocumentationAnalysis | DocumentationAnalysisJson,
  options?: { generatedAt?: Date }
): Promise<Buffer> => {
  const analysis = normalizeDocumentationAnalysis(analysisInput);
  const projectTitle = extractProjectTitle(analysis);
  const generatedAt = formatGeneratedDate(options?.generatedAt);
  const sections = buildSections(analysis);

  const doc = new PDFDocument({
    size: 'LETTER',
    margins: {
      top: PAGE.margin,
      bottom: PAGE.margin + 24,
      left: PAGE.margin,
      right: PAGE.margin,
    },
    bufferPages: true,
    autoFirstPage: true,
    info: {
      Title: `${projectTitle} — Documentation`,
      Author: 'DocPilot AI',
      Subject: 'Generated project documentation',
      Creator: 'DocPilot AI',
    },
  });

  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => {
    chunks.push(chunk);
  });

  const endPromise = once(doc, 'end').then(() => Buffer.concat(chunks));

  renderCoverPage(doc, projectTitle, generatedAt);

  const { tocPage, entryYs } = renderTocSkeleton(doc, sections);

  const sectionPages = {} as Record<PdfSectionId, number>;

  doc.addPage();
  resetContentCursor(doc);

  for (const section of sections) {
    ensureSpace(doc, 80, () => {
      resetContentCursor(doc);
    });

    const range = doc.bufferedPageRange();
    // Display page numbers exclude the cover (buffer index 0).
    sectionPages[section.id] = range.count - 1;
    renderSection(doc, section, () => {
      resetContentCursor(doc);
    });
    doc.moveDown(1);
  }

  fillTocPageNumbers(doc, tocPage, sections, entryYs, sectionPages);
  applyPageChrome(doc, { projectTitle });

  doc.end();
  return endPromise;
};

/**
 * Writes documentation.pdf from an AI documentation analysis response.
 */
export const writeDocumentationPdfFromAnalysis = async (
  outputDir: string,
  analysis: DocumentationAnalysis | DocumentationAnalysisJson
): Promise<GeneratedPdfDocument> => {
  if (!outputDir?.trim()) {
    throw new AppError('Output directory is required for PDF generation.', 500);
  }

  const resolvedDir = path.resolve(outputDir);
  await fs.ensureDir(resolvedDir);

  const filePath = path.join(resolvedDir, PDF_DOCUMENT_FILE_NAME);
  const pdfBuffer = await buildDocumentationPdfBuffer(analysis);

  await fs.writeFile(filePath, pdfBuffer);

  return {
    name: PDF_DOCUMENT_FILE_NAME,
    path: filePath,
  };
};
