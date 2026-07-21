import type { Feature } from "@/types/features";

export const sampleFeatureDocumentation = {
  title: "Feature Documentation",
  description:
    "A structured overview of capabilities detected in your codebase, including how each feature works and where it lives in the project.",
  features: [
    {
      name: "Project Upload",
      description:
        "Accepts ZIP archives and GitHub repository URLs so DocPilot can ingest a codebase for analysis.",
      framework: "Next.js",
      confidenceScore: 0.94,
      businessValue: {
        description: "Removes friction from getting started—developers can document any project in minutes.",
      },
      mainFiles: [
        "src/components/upload/project-upload.tsx",
        "src/services/api.ts",
      ],
      relatedRoutes: ["/", "/api/upload"],
      dependencies: ["axios", "react-dropzone"],
      futureImprovements: [
        { description: "Support private repositories with OAuth." },
        { description: "Show live upload progress for large archives." },
      ],
    },
    {
      name: "Code Analysis",
      description:
        "Inspects project structure, tech stack, and patterns to produce readable technical documentation.",
      framework: "TypeScript",
      confidenceScore: 0.88,
      businessValue: {
        description: "Turns opaque repositories into clear, shareable documentation for teams.",
      },
      mainFiles: [
        "src/components/upload/analysis-loading.tsx",
        "src/components/upload/documentation-result.tsx",
      ],
      relatedRoutes: ["/api/analyze"],
      dependencies: ["Next.js", "TypeScript"],
      futureImprovements: [
        { description: "Stream analysis progress over WebSockets." },
      ],
    },
    {
      name: "Feature Detection",
      description:
        "Identifies application features from source code and maps them to files, routes, and dependencies.",
      framework: "Next.js",
      confidenceScore: 0.91,
      businessValue: {
        description: "Helps stakeholders understand product capabilities without reading the full codebase.",
      },
      mainFiles: [
        "src/services/api.ts",
        "src/types/features.ts",
      ],
      relatedRoutes: ["/features", "/api/documentation/features"],
      dependencies: ["axios"],
      futureImprovements: [
        { description: "Allow editing and exporting feature cards as Markdown." },
      ],
    },
    {
      name: "Responsive Workspace",
      description:
        "Adaptive layout with sidebar navigation, mobile drawer, and fluid content regions across breakpoints.",
      framework: "Tailwind CSS",
      confidenceScore: 0.82,
      businessValue: {
        description: "Keeps documentation usable on desktop and mobile without sacrificing clarity.",
      },
      mainFiles: [
        "src/components/layout/app-sidebar.tsx",
        "src/components/layout/app-header.tsx",
      ],
      relatedRoutes: ["/", "/features"],
      dependencies: ["Tailwind CSS", "lucide-react"],
      futureImprovements: [
        { description: "Persist sidebar collapsed state across sessions." },
      ],
    },
  ] satisfies Feature[],
};
