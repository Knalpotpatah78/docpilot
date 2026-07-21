import { ProviderError } from '../ai/errors.js';
import {
  FallbackAIProviderService,
  resolveProviderChain,
} from '../ai/fallbackProvider.service.js';
import type { AIProvider, AIProviderName, ProjectAnalysisInput } from '../ai/types.js';
import type { RepositoryScanResult } from '../types/scan.js';

const createScan = (): RepositoryScanResult => ({
  rootPath: '/tmp/project',
  frameworks: [],
  languages: ['TypeScript'],
  packageManagers: ['npm'],
  hasPackageJson: true,
  hasComposerJson: false,
  hasDockerfile: false,
  hasReadme: true,
  packageJson: { name: 'demo', version: '1.0.0', scripts: {}, dependencies: {} },
  composerJson: null,
  dockerfilePaths: [],
  readmePaths: ['README.md'],
  environmentFiles: [],
});

const createInput = (): ProjectAnalysisInput => ({
  rootPath: '/tmp/project',
  scan: createScan(),
  analysisContext: '{"repositoryScan":{}}',
});

class StubProvider implements AIProvider {
  constructor(
    readonly name: AIProviderName,
    private readonly behavior: () => Promise<unknown>,
    private readonly available = true
  ) {}

  isAvailable(): boolean {
    return this.available;
  }

  analyzeProject = async () => this.behavior() as ReturnType<AIProvider['analyzeProject']>;
  generateReadme = async () => 'readme';
  generateFeatureDocs = async () => 'features';
  generateApiDocs = async () => 'api';
  generateFeatureDocumentation = async () => ({ features: [] });
}

describe('resolveProviderChain', () => {
  it('starts from the configured primary provider', () => {
    expect(resolveProviderChain('gemini')).toEqual([
      'gemini',
      'ollama',
      'openai',
      'openrouter',
    ]);
  });

  it('keeps the default order when primary is openai', () => {
    expect(resolveProviderChain('openai')).toEqual([
      'openai',
      'openrouter',
      'gemini',
      'ollama',
    ]);
  });
});

describe('FallbackAIProviderService', () => {
  it('falls back to the next provider on retriable failures', async () => {
    const providers: AIProvider[] = [
      new StubProvider('openai', async () => {
        throw new ProviderError('openai', 'quota exceeded', { retriable: true });
      }),
      new StubProvider('openrouter', async () => ({
        projectSummary: 'summary',
        readme: 'readme',
        featureDocumentation: 'features',
        installationGuide: 'install',
        techStack: ['TypeScript'],
        futureImprovements: ['Add tests'],
      })),
    ];

    const service = new FallbackAIProviderService('openai', providers);

    const result = await service.analyzeProject(createInput());

    expect(result.metadata.provider).toBe('openai');
    expect(result.metadata.fallbackProvider).toBe('openrouter');
    expect(result.metadata.status).toBe('fallback');
    expect(result.metadata.messages[0]).toContain('OpenAI quota exceeded');
    expect(result.data.projectSummary).toBe('summary');
  });

  it('falls back through billing errors to the next provider', async () => {
    const providers: AIProvider[] = [
      new StubProvider('openai', async () => {
        throw new ProviderError('openai', 'quota exceeded', { retriable: true });
      }),
      new StubProvider('openrouter', async () => {
        throw new ProviderError('openrouter', '402 Insufficient credits', {
          statusCode: 402,
        });
      }),
      new StubProvider('gemini', async () => ({
        projectSummary: 'summary',
        readme: 'readme',
        featureDocumentation: 'features',
        installationGuide: 'install',
        techStack: ['TypeScript'],
        futureImprovements: ['Add tests'],
      })),
    ];

    const service = new FallbackAIProviderService('openai', providers);
    const result = await service.analyzeProject(createInput());

    expect(result.metadata.fallbackProvider).toBe('gemini');
    expect(result.metadata.attempts).toHaveLength(3);
  });

  it('throws when all providers fail', async () => {
    const providers: AIProvider[] = [
      new StubProvider('openai', async () => {
        throw new ProviderError('openai', 'quota exceeded', { retriable: true });
      }),
      new StubProvider('openrouter', async () => {
        throw new ProviderError('openrouter', 'unavailable', { retriable: true });
      }),
    ];

    const service = new FallbackAIProviderService('openai', providers);

    await expect(service.analyzeProject(createInput())).rejects.toThrow(
      'All configured AI providers failed'
    );
  });
});
