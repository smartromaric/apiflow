import type {
  ExecutionContext,
  ExecutionResult,
  Flow,
  FlowEdge,
  FlowNode,
  HttpNodeConfig,
  ValueSource,
} from "@/types/flow";
import { resolveValue } from "@/lib/json-resolver";

// ---------------------------------------------------------------------------
// Topological sort — résout l'ordre d'exécution en fonction des edges
// ---------------------------------------------------------------------------
function topologicalSort(nodes: FlowNode[], edges: FlowEdge[]): FlowNode[] {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const adjacency = new Map<string, string[]>(nodes.map((n) => [n.id, []]));

  for (const edge of edges) {
    if (!nodeMap.has(edge.source) || !nodeMap.has(edge.target)) continue;
    adjacency.get(edge.source)!.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }

  // Kahn's algorithm
  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }

  const sorted: FlowNode[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = nodeMap.get(id);
    if (node) sorted.push(node);
    for (const neighbour of adjacency.get(id) ?? []) {
      const newDeg = (inDegree.get(neighbour) ?? 1) - 1;
      inDegree.set(neighbour, newDeg);
      if (newDeg === 0) queue.push(neighbour);
    }
  }

  // Si des nœuds n'ont pas été traités (cycle ou non connectés), on les ajoute à la fin
  const sortedIds = new Set(sorted.map((n) => n.id));
  for (const node of nodes) {
    if (!sortedIds.has(node.id)) sorted.push(node);
  }

  return sorted;
}

// ---------------------------------------------------------------------------
// Exécution d'un nœud HTTP
// ---------------------------------------------------------------------------
async function executeHttpNode(
  node: FlowNode,
  config: HttpNodeConfig,
  context: ExecutionContext,
  env: Record<string, string>,
  globalHeadersDef?: Record<string, ValueSource>
): Promise<ExecutionResult> {
  const method = config.method.toUpperCase();

  // Resolve query params
  const queryParams: Record<string, string> = {};
  for (const [key, source] of Object.entries(config.query)) {
    const value = resolveValue(source, context, env);
    if (value !== undefined && value !== null && value !== "") {
      queryParams[key] = String(value);
    }
  }

  // BASE_URL : priorité à l'env var, sinon la config du nœud, sinon l'URL brute
  const baseUrl = env.BASE_URL ?? "";
  let url = config.url;

  // Remplacement dynamique des Path Parameters dans l'URL
  const pathParamsConfig = config.pathParams || {};
  for (const [key, source] of Object.entries(pathParamsConfig)) {
    const value = resolveValue(source, context, env);
    if (value !== undefined && value !== null) {
      url = url.replace(new RegExp(`{${key}}`, "g"), String(value));
      url = url.replace(new RegExp(`:${key}\\b`, "g"), String(value));
    }
  }

  const isAbsoluteUrl = /^https?:\/\//i.test(url);

  if (!isAbsoluteUrl && baseUrl) {
    try {
      url = new URL(url, baseUrl).toString();
    } catch {
      url = baseUrl.replace(/\/+$/, "") + "/" + url.replace(/^\/+/, "");
    }
  }

  const queryString = new URLSearchParams(queryParams).toString();
  if (queryString) {
    url += (url.includes("?") ? "&" : "?") + queryString;
  }

  // Resolve global headers first
  const resolvedGlobalHeaders: Record<string, string> = {};
  if (globalHeadersDef) {
    for (const [key, source] of Object.entries(globalHeadersDef)) {
      const value = resolveValue(source, context, env);
      if (value !== undefined && value !== null) {
        let strValue = String(value);
        if (key.toLowerCase() === "authorization" && !strValue.startsWith("Bearer ") && !strValue.startsWith("Basic ")) {
          strValue = `Bearer ${strValue}`;
        }
        resolvedGlobalHeaders[key] = strValue;
      }
    }
  }

  // Resolve node headers (local overrides global)
  const headers: Record<string, string> = { ...resolvedGlobalHeaders };
  for (const [key, source] of Object.entries(config.headers)) {
    const value = resolveValue(source, context, env);
    if (value !== undefined && value !== null) {
      let strValue = String(value);
      // 🔥 Quick fix pratique : si c'est Authorization et qu'il n'y a pas le mot "Bearer", on l'ajoute !
      if (key.toLowerCase() === "authorization" && !strValue.startsWith("Bearer ") && !strValue.startsWith("Basic ")) {
        strValue = `Bearer ${strValue}`;
      }
      headers[key] = strValue;
    }
  }

  // Resolve body
  const bodyPayload = resolveValue(config.body, context, env);

  let body: string | undefined;
  if (bodyPayload !== undefined && bodyPayload !== null && bodyPayload !== "") {
    body = typeof bodyPayload === "string" ? bodyPayload : JSON.stringify(bodyPayload);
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
      request: { url, method, headers, body: bodyPayload },
      response: responseBody,
      status: response.status,
      duration,
    };
  } catch (error: any) {
    const duration = Date.now() - start;
    return {
      request: { url, method, headers, body: bodyPayload },
      response: null,
      status: 0,
      duration,
      error: error?.message ?? "Unknown error",
    };
  }
}

// ---------------------------------------------------------------------------
// Point d'entrée : exécution du flow avec topological sort
// ---------------------------------------------------------------------------
export async function executeFlow(flow: Flow): Promise<ExecutionContext> {
  const context: ExecutionContext = {};
  const env = flow.environment ?? {};

  // Résoudre l'ordre d'exécution selon les dépendances (edges)
  const orderedNodes = topologicalSort(flow.nodes, flow.edges);

  for (const node of orderedNodes) {
    if (node.type === "http") {
      const result = await executeHttpNode(
        node,
        node.config as HttpNodeConfig,
        context,
        env,
        flow.globalHeaders
      );
      context[node.id] = result;
    } else {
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
