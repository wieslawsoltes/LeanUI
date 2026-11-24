export interface CreateCompilerOptions {
  baseUrl: string;
  syntaxCheck?: 'auto' | 'full' | 'off';
  onProgress?: (message: string) => void;
  onStatus?: (message: string) => void;
  onArtifact?: (artifact: {
    memory: 'shared' | 'unshared' | 'unknown';
    limits: { initial: number; maximum: number | null } | null;
    url: string | null;
  }) => void;
}

export interface LeanWasmRunResult {
  output: string;
  errors: string[];
  exitCode: number;
  noise: number;
  libraries: string[];
  compileMs: number;
}

export interface LeanWasmCompiler {
  language: string;
  artifact: {
    memory: 'shared' | 'unshared' | 'unknown';
    limits: { initial: number; maximum: number | null } | null;
    url: string | null;
  };
  run(code: string, input?: string, options?: { syntaxCheck?: 'auto' | 'full' | 'off' }): Promise<LeanWasmRunResult>;
  dispose(): void;
}

export function createCompiler(options: CreateCompilerOptions): Promise<LeanWasmCompiler>;
