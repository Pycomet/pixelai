export type ProviderKey = "openai" | "replicate" | "fal" | "stability" | "huggingface";
export type ModelMode = "performance" | "quality";

export interface ModelConfig {
  id: string;
  label: string;
  supportsImg2Img: boolean;
}

export interface GenerationSpec {
  title?: string;
  subject: string;
  stylePreset: string;
  emotionPreset?: string;
  overlayText?: string;
}

export interface GenerationResult {
  generationId: string;
  url: string;
  provider: ProviderKey;
  modelId: string;
  timingMs: number;
}

export type ApiErrorCode =
  | "unauthenticated"
  | "invalid_input"
  | "quota_exceeded"
  | "timeout"
  | "content_policy"
  | "provider_error";

export interface ApiError {
  error: { code: ApiErrorCode; message: string };
}
