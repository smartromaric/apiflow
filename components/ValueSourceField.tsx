"use client";

import type { ExecutionContext, ValueSource } from "@/types/flow";

type Props = {
  label: string;
  value: ValueSource;
  onChange: (value: ValueSource) => void;
  envKeys: string[];
  executionContext?: ExecutionContext | null;
};

export function ValueSourceField({
  label,
  value,
  onChange,
  envKeys,
}: Props) {
  const type = value.type;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs text-zinc-600">
        <span>{label}</span>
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
              onChange({ type: "node", nodeId: "", path: "" });
            }
          }}
        >
          <option value="static">Static</option>
          <option value="node">From node</option>
          <option value="env">Env</option>
        </select>
      </div>

      {type === "static" && (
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
          {envKeys.length === 0 && <option value="">No env vars</option>}
          {envKeys.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
      )}

      {type === "node" && (
        <div className="space-y-1 text-xs">
          <input
            className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
            placeholder="nodeId"
            value={(value as any).nodeId ?? ""}
            onChange={(e) =>
              onChange({
                type: "node",
                nodeId: e.target.value,
                path: (value as any).path ?? "",
              })
            }
          />
          <input
            className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-xs"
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
          <p className="text-[11px] text-zinc-500">
            Ex: <code>response.data.token</code> ou{" "}
            <code>request.headers.Authorization</code>
          </p>
        </div>
      )}
    </div>
  );
}

