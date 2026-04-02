import type {
  ExecutionContext,
  ExecutionResult,
  Flow,
  FlowNode,
  HttpNodeConfig,
} from "@/types/flow";
import { resolveValue } from "@/lib/json-resolver";

async function executeHttpNode(
  node: FlowNode,
  config: HttpNodeConfig,
  context: ExecutionContext,
  env: Record<string, string>
): Promise<ExecutionResult> {
  const method = config.method.toUpperCase();

  // Resolve query params
  const queryParams: Record<string, string> = {};
  for (const [key, source] of Object.entries(config.query)) {
    const value = resolveValue(source, context, env);
    if (value !== undefined && value !== null) {
      queryParams[key] = String(value);
    }
  }

  // Gestion d'un BASE_URL d'environnement pour les URLs relatives (ex: /auth/login)
  // On utilise flow.environment.BASE_URL si présent.
  const baseUrl = env.BASE_URL;

  let url = config.url;
  const isAbsoluteUrl = /^https?:\/\//i.test(url);

  if (!isAbsoluteUrl && baseUrl) {
    try {
      url = new URL(url, baseUrl).toString();
    } catch {
      // Fallback simple si new URL échoue
      url =
        baseUrl.replace(/\/+$/, "") + "/" + url.replace(/^\/+/, "");
    }
  }

  const queryString = new URLSearchParams(queryParams).toString();
  if (queryString) {
    url += (url.includes("?") ? "&" : "?") + queryString;
  }

  // Resolve headers
  const headers: Record<string, string> = {};
  for (const [key, source] of Object.entries(config.headers)) {
    const value = resolveValue(source, context, env);
    if (value !== undefined && value !== null) {
      headers[key] = String(value);
    }
  }

  // Resolve body
  const bodyPayload: Record<string, unknown> = {};
  for (const [key, source] of Object.entries(config.body)) {
    const value = resolveValue(source, context, env);
    if (value !== undefined) {
      bodyPayload[key] = value;
    }
  }

  let body: string | undefined;
  if (Object.keys(bodyPayload).length > 0) {
    body = JSON.stringify(bodyPayload);
    if (!headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
  }

  const requestInit: RequestInit = {
    method,
    headers,
    body: method === "GET" || method === "HEAD" ? undefined : body,
  };

  const start = Date.now();
  try {
    const response = await fetch(url, requestInit);
    const duration = Date.now() - start;

    const contentType = response.headers.get("content-type") || "";
    let responseBody: unknown;
    if (contentType.includes("application/json")) {
      responseBody = await response.json();
    } else {
      responseBody = await response.text();
    }

    return {
      request: {
        url,
        method,
        headers,
        body: bodyPayload,
      },
      response: responseBody,
      status: response.status,
      duration,
    };
  } catch (error: any) {
    const duration = Date.now() - start;
    return {
      request: {
        url,
        method,
        headers,
        body: bodyPayload,
      },
      response: null,
      status: 0,
      duration,
      error: error?.message ?? "Unknown error",
    };
  }
}

export async function executeFlow(flow: Flow): Promise<ExecutionContext> {
  const context: ExecutionContext = {};
  const env = flow.environment ?? {};

  // MVP: exécution séquentielle dans l'ordre des nodes
  for (const node of flow.nodes) {
    if (node.type === "http") {
      const result = await executeHttpNode(
        node,
        node.config as HttpNodeConfig,
        context,
        env
      );
      context[node.id] = result;
    } else {
      // Node de type "transform" ou autre: pour le MVP, on stocke juste un placeholder
      const start = Date.now();
      context[node.id] = {
        request: { type: "transform-placeholder" },
        response: null,
        status: 0,
        duration: Date.now() - start,
      };
    }
  }

  return context;
}

