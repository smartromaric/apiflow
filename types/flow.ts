export type ValueSource =
  | { type: "static"; value: unknown }
  | { type: "node"; nodeId: string; path: string }
  | { type: "env"; key: string };

export interface Flow {
  id: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  environment: Record<string, string>;
  globalHeaders?: Record<string, ValueSource>;
}

export type FlowNodeType = "http" | "transform";

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  label?: string;
  position?: {
    x: number;
    y: number;
  };
  config: HttpNodeConfig | TransformConfig;
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
}

export interface HttpNodeConfig {
  method: string;
  url: string;
  pathParams: Record<string, ValueSource>;
  headers: Record<string, ValueSource>;
  query: Record<string, ValueSource>;
  body: ValueSource;
}

export interface TransformConfig {
  // Placeholder pour futur moteur de transformation
  name: string;
  // par exemple: une petite expression ou mapping
  expression?: string;
}

export interface ExecutionResult {
  request: unknown;
  response: unknown;
  status: number;
  duration: number;
  error?: string;
}

export interface ExecutionContext {
  [nodeId: string]: ExecutionResult;
}

export interface ParsedEndpoint {
  method: string;
  path: string;
  summary?: string;
  baseUrl?: string;
  bodySchema?: unknown;
  pathParams: Array<{
    name: string;
    required: boolean;
    schema?: unknown;
  }>;
  queryParams: Array<{
    name: string;
    required: boolean;
    schema?: unknown;
  }>;
  headers: Array<{
    name: string;
    required: boolean;
    schema?: unknown;
  }>;
}
