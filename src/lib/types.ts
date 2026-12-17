export type Category = "reasoning" | "code" | "multimodal" | "open" | "general";
export type ReleaseKind = "model" | "news";

export type ModelDTO = {
  id: string;
  name: string;
  lab: string;
  provider: string;
  category: Category;
  contextLength: number | null;
  maxOutput: number | null;
  inputPerMillion: number | null;
  outputPerMillion: number | null;
  releasedAt: string | null;
  original: string;
  modalitiesIn: string[];
  modalitiesOut: string[];
  openWeight: boolean;
  reasoning: boolean;
  variant: boolean;
  sourceUrl: string;
  sourceName: string;
};

export type ReleaseDTO = {
  id: string;
  lab: string;
  category: Category;
  kind: ReleaseKind;
  title: string;
  original: string;
  url: string;
  publishedAt: string | null;
  sourceId: string;
  modelId: string | null;
  model: ModelDTO | null;
};

export type SourceDTO = {
  id: string;
  kind: "catalog" | "news";
  ok: boolean;
  code: string;
  count: number;
  fetchedAt: string | null;
};

export type StatusDTO = {
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  running: boolean;
  modelCount: number;
  releaseCount: number;
  outcome: string;
  sources: SourceDTO[];
};

export type GatherResult = {
  models: ModelDTO[];
  releases: Omit<ReleaseDTO, "model">[];
  sources: SourceDTO[];
};

export type BaselineFile = {
  generatedAt: string;
  models: ModelDTO[];
  releases: Omit<ReleaseDTO, "model">[];
  sources: SourceDTO[];
};
