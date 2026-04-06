"use client";

import { useMemo } from "react";
import type {
  ExecutionContext,
  FlowNode,
  HttpNodeConfig,
} from "@/types/flow";
import { ValueSourceField } from "@/components/ValueSourceField";

type Props = {
  node: FlowNode | null;
  onChange: (node: FlowNode) => void;
  environment: Record<string, string>;
  executionContext?: ExecutionContext | null;
  /** Tous les nœuds du flow (pour le sélecteur "From node") */
  allNodes?: FlowNode[];
};

export function NodeConfigPanel({
  node,
  onChange,
  environment,
  executionContext,
  allNodes = [],
}: Props) {
  const envKeys = useMemo(
    () => Object.keys(environment ?? {}),
    [environment]
  );

  // IDs des autres nœuds disponibles comme source (on exclut le nœud courant)
  const availableNodeIds = useMemo(
    () => allNodes.filter((n) => n.id !== node?.id).map((n) => n.id),
    [allNodes, node?.id]
  );

  if (!node || node.type !== "http") {
    return (
      <div className="flex h-full flex-col gap-3 rounded-xl border border-zinc-100 bg-zinc-50 p-4">
        <div className="mt-auto text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-200 text-xl">
            🔌
          </div>
          <p className="text-xs text-zinc-400">
            Clique sur un nœud HTTP pour le configurer
          </p>
        </div>
      </div>
    );
  }

  const config = node.config as HttpNodeConfig;

  const updateConfig = (next: Partial<HttpNodeConfig>) => {
    onChange({
      ...node,
      config: {
        ...config,
        ...next,
      },
    });
  };

  const updateLabel = (label: string) => {
    onChange({ ...node, label });
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 text-xs">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900">Config HTTP</h2>
        <p className="mt-0.5 font-mono text-[10px] text-zinc-400">{node.id}</p>
      </div>

      {/* Label personnalisable */}
      <label className="flex flex-col gap-1">
        <span className="font-medium text-zinc-600">Label</span>
        <input
          className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
          placeholder="ex: Récupérer token..."
          value={node.label ?? ""}
          onChange={(e) => updateLabel(e.target.value)}
        />
      </label>

      {/* Méthode + URL */}
      <div className="flex gap-2">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-zinc-600">Méthode</span>
          <select
            className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
            value={config.method}
            onChange={(e) => updateConfig({ method: e.target.value })}
          >
            {["GET", "POST", "PUT", "DELETE", "PATCH"].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1">
          <span className="font-medium text-zinc-600">URL</span>
          <input
            className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs font-mono"
            value={config.url}
            onChange={(e) => updateConfig({ url: e.target.value })}
          />
        </label>
      </div>

      {/* Path params */}
      <section className="space-y-2">
        <h3 className="font-semibold text-zinc-700">Path params (URL)</h3>
        {Object.entries(config.pathParams ?? {}).map(([key, value]) => (
          <ValueSourceField
            key={key}
            label={`{${key}}`}
            value={value}
            envKeys={envKeys}
            nodeIds={availableNodeIds}
            executionContext={executionContext}
            onChange={(next) =>
              updateConfig({ pathParams: { ...(config.pathParams || {}), [key]: next } })
            }
          />
        ))}
        <button
          type="button"
          className="text-[11px] text-blue-600 underline"
          onClick={() => {
            const name = prompt("Nom de la variable dans l'URL (sans accolades) ?");
            if (!name) return;
            updateConfig({
              pathParams: { ...(config.pathParams || {}), [name]: { type: "static", value: "" } },
            });
          }}
        >
          + Ajouter un paramètre d'URL
        </button>
      </section>

      {/* Headers */}
      <section className="space-y-2">
        <h3 className="font-semibold text-zinc-700">Headers</h3>
        {Object.entries(config.headers).map(([key, value]) => (
          <ValueSourceField
            key={key}
            label={key}
            value={value}
            envKeys={envKeys}
            nodeIds={availableNodeIds}
            executionContext={executionContext}
            onChange={(next) =>
              updateConfig({ headers: { ...config.headers, [key]: next } })
            }
          />
        ))}
        <button
          type="button"
          className="text-[11px] text-blue-600 underline"
          onClick={() => {
            const name = prompt("Nom du header ?");
            if (!name) return;
            updateConfig({
              headers: { ...config.headers, [name]: { type: "static", value: "" } },
            });
          }}
        >
          + Ajouter un header
        </button>
      </section>

      {/* Query params */}
      <section className="space-y-2">
        <h3 className="font-semibold text-zinc-700">Query params</h3>
        {Object.entries(config.query).map(([key, value]) => (
          <ValueSourceField
            key={key}
            label={key}
            value={value}
            envKeys={envKeys}
            nodeIds={availableNodeIds}
            executionContext={executionContext}
            onChange={(next) =>
              updateConfig({ query: { ...config.query, [key]: next } })
            }
          />
        ))}
        <button
          type="button"
          className="text-[11px] text-blue-600 underline"
          onClick={() => {
            const name = prompt("Nom du paramètre ?");
            if (!name) return;
            updateConfig({
              query: { ...config.query, [name]: { type: "static", value: "" } },
            });
          }}
        >
          + Ajouter un paramètre
        </button>
      </section>

      {/* Body */}
      <section className="space-y-2">
        <h3 className="font-semibold text-zinc-700">Body (Payload brut)</h3>
        <ValueSourceField
          label="Contenu de la requête"
          value={config.body}
          envKeys={envKeys}
          nodeIds={availableNodeIds}
          executionContext={executionContext}
          multiline={true}
          onChange={(next) => updateConfig({ body: next })}
        />
      </section>

      {/* Résultat d'exécution inline */}
      {executionContext && executionContext[node.id] && (
        <section className="mt-auto space-y-1 border-t border-zinc-100 pt-3">
          <h3 className="font-semibold text-zinc-700">
            Résultat{" "}
            <span
              className={`ml-1 text-[10px] font-bold ${executionContext[node.id].status >= 200 &&
                executionContext[node.id].status < 300
                ? "text-emerald-600"
                : "text-red-600"
                }`}
            >
              {executionContext[node.id].status} · {executionContext[node.id].duration}ms
            </span>
          </h3>
          {executionContext[node.id].error ? (
            <p className="rounded bg-red-50 p-2 text-[11px] text-red-700">
              {executionContext[node.id].error}
            </p>
          ) : (
            <pre className="max-h-48 overflow-auto rounded bg-zinc-50 p-2 text-[10px] text-zinc-700">
              {JSON.stringify(executionContext[node.id].response, null, 2)}
            </pre>
          )}
        </section>
      )}
    </div>
  );
}
