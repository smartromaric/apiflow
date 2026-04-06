"use client";

import type { ExecutionContext, ValueSource } from "@/types/flow";

type Props = {
  label: string;
  value: ValueSource;
  onChange: (value: ValueSource) => void;
  envKeys: string[];
  /** IDs des nœuds disponibles dans le flow pour le mode "From node" */
  nodeIds?: string[];
  executionContext?: ExecutionContext | null;
  multiline?: boolean;
};

export function ValueSourceField({
  label,
  value,
  onChange,
  envKeys,
  nodeIds = [],
  multiline = false,
}: Props) {
  const type = value.type;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs text-zinc-600">
        <span className="font-medium">{label}</span>
        <select
          className="rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-[11px]"
          value={type}
          onChange={(e) => {
            const nextType = e.target.value as ValueSource["type"];
            if (nextType === "static") {
              onChange({ type: "static", value: "" });
            } else if (nextType === "env") {
              onChange({ type: "env", key: envKeys[0] ?? "" });
            } else {
              onChange({ type: "node", nodeId: nodeIds[0] ?? "", path: "response" });
            }
          }}
        >
          <option value="static">Static</option>
          <option value="node">From node</option>
          <option value="env">Env var</option>
        </select>
      </div>

      {type === "static" && multiline && (
        <textarea
          className="w-full min-h-[80px] rounded border border-zinc-300 bg-white px-2 py-1 text-xs font-mono"
          placeholder='{"key": "value"}'
          value={String((value as any).value ?? "")}
          onChange={(e) =>
            onChange({ type: "static", value: e.target.value })
          }
        />
      )}

      {type === "static" && !multiline && (
        <input
          className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
          value={String((value as any).value ?? "")}
          onChange={(e) =>
            onChange({ type: "static", value: e.target.value })
          }
        />
      )}

      {type === "env" && (
        <select
          className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
          value={(value as any).key ?? ""}
          onChange={(e) => onChange({ type: "env", key: e.target.value })}
        >
          {envKeys.length === 0 && <option value="">Aucune variable env</option>}
          {envKeys.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      )}

      {type === "node" && (
        <div className="space-y-1 text-xs">
          {/* Sélecteur de nœud source */}
          <select
            className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
            value={(value as any).nodeId ?? ""}
            onChange={(e) =>
              onChange({
                type: "node",
                nodeId: e.target.value,
                path: (value as any).path ?? "response",
              })
            }
          >
            {nodeIds.length === 0 && <option value="">Aucun nœud disponible</option>}
            {nodeIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
          {/* Chemin dans la réponse */}
          <input
            className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs font-mono"
            placeholder="response.data.token"
            value={(value as any).path ?? ""}
            onChange={(e) =>
              onChange({
                type: "node",
                nodeId: (value as any).nodeId ?? "",
                path: e.target.value,
              })
            }
          />
          <p className="text-[11px] text-zinc-400">
            Chemin dans le résultat du nœud sélectionné
          </p>
        </div>
      )}
    </div>
  );
}
