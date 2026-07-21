import fs from 'fs-extra';
import { env } from '../config/env.js';
import type { AiGenerationMetadata } from '../ai/types.js';
import type { DocumentationAnalysis } from '../types/documentation.js';
import type { RepositoryScanResult } from '../types/scan.js';

const readExistingReadme = async (
  scan: RepositoryScanResult
): Promise<string | null> => {
  const readmePath = scan.readmePaths[0];
  if (!readmePath) return null;

  try {
    const content = await fs.readFile(readmePath, 'utf8');
    return content.trim() || null;
  } catch {
    return null;
  }
};

const resolveProjectName = (scan: RepositoryScanResult): string => {
  return (
    scan.packageJson?.name?.trim() ||
    scan.composerJson?.name?.trim() ||
    'Uploaded project'
  );
};

/**
 * Builds usable documentation from repository scan signals when every AI
 * provider is unavailable (quota, credits, missing local model, etc.).
 */
export const buildOfflineDocumentationAnalysis = async (
  scan: RepositoryScanResult
): Promise<{ analysis: DocumentationAnalysis; metadata: AiGenerationMetadata }> => {
  const projectName = resolveProjectName(scan);
  const frameworks = scan.frameworks.map((item) => item.name);
  const techStack = Array.from(
    new Set([
      ...frameworks,
      ...scan.languages,
      ...scan.packageManagers,
      ...(scan.packageJson?.dependencies.slice(0, 12) ?? []),
      ...(scan.composerJson?.require.slice(0, 12) ?? []),
    ])
  );

  const existingReadme = await readExistingReadme(scan);
  const packageManagers =
    scan.packageManagers.length > 0
      ? scan.packageManagers.join(', ')
      : 'the project package manager';

  const projectSummary = [
    `${projectName} was analyzed from local repository signals.`,
    frameworks.length > 0
      ? `Detected frameworks: ${frameworks.join(', ')}.`
      : 'No framework was confidently detected.',
    scan.languages.length > 0
      ? `Primary languages: ${scan.languages.join(', ')}.`
      : null,
  ]
    .filter(Boolean)
    .join(' ');

  const installationGuide = [
    '# Installation Guide',
    '',
    '1. Extract or clone the repository locally.',
    `2. Install dependencies with ${packageManagers}.`,
    scan.hasDockerfile
      ? '3. Optional: build and run with Docker using the detected Dockerfile.'
      : '3. Start the application using the scripts or entrypoint defined in the project.',
    scan.environmentFiles.length > 0
      ? `4. Configure environment variables from: ${scan.environmentFiles.join(', ')}.`
      : '4. Add any required environment variables before starting the app.',
  ].join('\n');

  const featureDocumentation = [
    '# Feature Documentation',
    '',
    frameworks.length > 0
      ? `This repository appears to use ${frameworks.join(', ')}.`
      : 'Feature modules could not be inferred confidently without AI.',
    '',
    '## Detected Signals',
    '',
    `- Package manifest: ${scan.hasPackageJson || scan.hasComposerJson ? 'yes' : 'no'}`,
    `- README: ${scan.hasReadme ? 'yes' : 'no'}`,
    `- Dockerfile: ${scan.hasDockerfile ? 'yes' : 'no'}`,
    `- Languages: ${scan.languages.join(', ') || 'unknown'}`,
  ].join('\n');

  const readme =
    existingReadme ||
    [
      `# ${projectName}`,
      '',
      projectSummary,
      '',
      '## Tech Stack',
      '',
      ...(techStack.length > 0
        ? techStack.map((item) => `- ${item}`)
        : ['- Not detected']),
      '',
      '## Getting Started',
      '',
      installationGuide.replace('# Installation Guide\n\n', ''),
    ].join('\n');

  return {
    analysis: {
      projectSummary,
      readme,
      featureDocumentation,
      installationGuide,
      techStack,
      futureImprovements: [
        'Reconnect a working AI provider for richer generated documentation.',
        'Add or expand README coverage for architecture and contribution steps.',
        'Ensure environment examples and setup scripts stay up to date.',
      ],
    },
    metadata: {
      provider: env.aiProvider,
      status: 'fallback',
      generationTimeMs: 0,
      messages: [
        'All configured AI providers failed. Generated documentation from repository scan signals instead.',
      ],
      attempts: [],
    },
  };
};
