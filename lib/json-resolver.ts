import type { ExecutionContext, ValueSource } from "@/types/flow";

function getByPath(obj: unknown, path: string): unknown {
  if (!obj || typeof path !== "string" || !path.length) return undefined;

  // Convertit `data[0].id` en `data.0.id` pour un parcours facile
  const normalizedPath = path.replace(/\[(\d+)\]/g, ".$1");
  const segments = normalizedPath.split(".").filter(Boolean);

  let current: any = obj;
  for (const segment of segments) {
    if (current == null) return undefined;
    current = current[segment];
  }
  return current;
}

function extractTemplateValue(
  expression: string,
  context: ExecutionContext,
  env: Record<string, string>
): unknown {
  const parts = expression.trim().split(".");
  const prefix = parts[0];

  if (prefix === "env") {
    return env[parts.slice(1).join(".")];
  }

  const nodeId = prefix;
  const path = parts.slice(1).join(".");

  const nodeResult = context[nodeId];
  if (!nodeResult) return undefined;

  const effectivePath =
    path.startsWith("request.") || path.startsWith("response.")
      ? path
      : `response.${path}`;

  return getByPath(nodeResult, effectivePath);
}

function deeplyResolveTemplates(
  value: unknown,
  context: ExecutionContext,
  env: Record<string, string>
): unknown {
  if (typeof value === "string") {
    // Si la valeur est EXACTEMENT "{{ ... }}"
    const exactMatch = value.match(/^{{(.*?)}}$/);
    if (exactMatch) {
      return extractTemplateValue(exactMatch[1], context, env);
    }

    // Sinon remplacement dans la chaîne de caractères
    return value.replace(/{{(.*?)}}/g, (_, expr) => {
      const resolved = extractTemplateValue(expr, context, env);
      return typeof resolved === "object" ? JSON.stringify(resolved) : String(resolved ?? "");
    });
  }

  if (Array.isArray(value)) {
    return value.map((v) => deeplyResolveTemplates(v, context, env));
  }

  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = deeplyResolveTemplates(v, context, env);
    }
    return result;
  }

  return value;
}

export function resolveValue(
  source: ValueSource,
  context: ExecutionContext,
  env: Record<string, string>
): unknown {
  if (source.type === "static") {
    const val = source.value;
    if (typeof val === "string") {
      // Test si c'est du JSON valide
      try {
        const parsedObj = JSON.parse(val);
        // Si c'est un objet (ou tableau), on résout récursivement
        return deeplyResolveTemplates(parsedObj, context, env);
      } catch {
        // Sinon, ce n'est que du texte avec peut-être des templates
        return deeplyResolveTemplates(val, context, env);
      }
    }
    return val;
  }

  if (source.type === "env") {
    return env[source.key];
  }

  // node source
  const { nodeId, path } = source;
  const nodeResult = context[nodeId];
  if (!nodeResult) return undefined;

  // Support chemins du type "response.data.token" ou "request.headers.Authorization"
  // Si aucun préfixe explicite, on suppose "response."
  const effectivePath =
    path.startsWith("request.") || path.startsWith("response.")
      ? path
      : `response.${path}`;

  return getByPath(nodeResult, effectivePath);
}

