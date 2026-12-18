export interface OrganizingGuideBlock {
  type: string;
  text?: string;
  src?: string;
  items?: string[];
  [key: string]: unknown;
}

export interface OrganizingGuideSection {
  heading: string;
  blocks: OrganizingGuideBlock[];
}

export interface OrganizingGuideDatasetDistribution {
  name: string;
  encodingFormat: string;
  contentUrl: string;
}

export interface OrganizingGuideDataset {
  name?: string;
  description?: string;
  url?: string;
  version?: string;
  datePublished?: string;
  dateModified?: string;
  spatialCoverage?: string | string[];
  temporalCoverage?: string;
  measurementTechnique?: string;
  variableMeasured?: string[];
  distribution?: OrganizingGuideDatasetDistribution[];
}

export interface OrganizingGuideInput {
  slug: string;
  title: string;
  description: string;
  updatedAt: string;
  publishedAt?: string;
  image?: string;
  sections: OrganizingGuideSection[];
  dataset?: OrganizingGuideDataset;
}

export interface OrganizingGuideSchemaOptions {
  locale?: string;
}

export function organizingGuideSchema(
  guide: OrganizingGuideInput,
  origin: string,
  options?: OrganizingGuideSchemaOptions,
): Record<string, unknown>;

export const serializeGuideSchema: (value: unknown) => string;
