export const sampleDocumentation = `# Project Documentation

A generated overview of your codebase and its key systems.

## README

This application is a modern, AI-powered project analysis workspace. It helps developers upload a codebase, understand its architecture, and generate useful technical documentation.

\`\`\`bash
npm install
npm run dev
\`\`\`

## Project Summary

A developer-focused interface for inspecting repositories and translating source code into clear, actionable documentation.

## Tech Stack

| Technology | Purpose |
| --- | --- |
| Next.js 15 | App framework and routing |
| React 19 | UI layer |
| TypeScript | Type-safe development |
| Tailwind CSS | Styling system |
| Zod | Schema validation |

## Detected Features

- App Router
- Responsive dashboard
- File upload workflow
- Repository analysis
- Form validation

## Folder Structure

\`\`\`text
src/
├── app/              # Routes, layouts, and global styles
├── components/       # Reusable interface elements
│   ├── layout/       # Application shell
│   ├── ui/           # shadcn/ui primitives
│   └── upload/       # Analysis and upload workflow
├── hooks/            # Shared React hooks
├── lib/              # Shared helpers
├── services/         # API and integration clients
├── types/            # TypeScript models
└── utils/            # General-purpose utilities
\`\`\`

## Installation

1. Install dependencies with \`npm install\`.
2. Start the development server with \`npm run dev\`.
3. Open the local URL shown in your terminal.

## Example API Usage

\`\`\`typescript
import axios from "axios";

type AnalysisResponse = {
  summary: string;
  markdown: string;
};

export async function analyzeRepository(repoUrl: string): Promise<AnalysisResponse> {
  const { data } = await axios.post<AnalysisResponse>("/api/analyze", { repoUrl });
  return data;
}
\`\`\`

## Future Improvements

- Add repository authentication
- Generate API reference pages
- Export documentation as Markdown
`;
