export type PackageJsonSummary = {
  path: string;
  name?: string;
  version?: string;
  dependencies: string[];
  devDependencies: string[];
};

export type ComposerJsonSummary = {
  path: string;
  name?: string;
  require: string[];
  requireDev: string[];
};

/** Frameworks with dedicated multi-signal detection. */
export type SupportedFramework =
  | 'Laravel'
  | 'CodeIgniter'
  | 'React'
  | 'Next.js'
  | 'Vue'
  | 'Nuxt'
  | 'Express'
  | 'NestJS'
  | 'Flutter';

export type FrameworkDetection = {
  /** Display name of the framework (e.g. "Next.js", "Laravel"). */
  name: SupportedFramework;
  /** Confidence in the range 0–1 (1 = very high certainty). */
  confidence: number;
  /** Human-readable signals that contributed to the score. */
  evidence: string[];
};

export type RepositoryScanResult = {
  rootPath: string;
  frameworks: FrameworkDetection[];
  languages: string[];
  packageManagers: string[];
  hasPackageJson: boolean;
  hasComposerJson: boolean;
  hasDockerfile: boolean;
  hasReadme: boolean;
  packageJson: PackageJsonSummary | null;
  composerJson: ComposerJsonSummary | null;
  dockerfilePaths: string[];
  readmePaths: string[];
  environmentFiles: string[];
};
