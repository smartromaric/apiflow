"use client";

import type { ExecutionContext } from "@/types/flow";
import { Handle, Position, type NodeProps } from "reactflow";
import { memo } from "react";

type HttpNodeData = {
  label: string;
  method: string;
  url: string;
  nodeId: string;
  executionContext?: ExecutionContext | null;
  onSelect?: (nodeId: string) => void;
  onDelete?: (nodeId: string) => void;
};

const METHOD_COLORS: Record<string, string> = {
  GET: "bg-blue-600",
  POST: "bg-emerald-600",
  PUT: "bg-amber-600",
  PATCH: "bg-orange-600",
  DELETE: "bg-red-600",
  HEAD: "bg-zinc-500",
  OPTIONS: "bg-violet-600",
};

function getStatus(
  nodeId: string,
  context?: ExecutionContext | null
): "idle" | "running" | "success" | "error" {
  if (!context) return "idle";
  const result = context[nodeId];
  if (!result) return "idle";
  if (result.error) return "error";
  if (result.status >= 200 && result.status < 300) return "success";
  return "error";
}

function statusRing(status: ReturnType<typeof getStatus>) {
  switch (status) {
    case "success":
      return "ring-2 ring-emerald-400";
    case "error":
      return "ring-2 ring-red-400";
    case "running":
      return "ring-2 ring-blue-400 animate-pulse";
    default:
      return "ring-1 ring-zinc-200";
  }
}

function statusDot(status: ReturnType<typeof getStatus>) {
  switch (status) {
    case "success":
      return "bg-emerald-500";
    case "error":
      return "bg-red-500";
    case "running":
      return "bg-blue-400 animate-pulse";
    default:
      return "bg-zinc-300";
  }
}

function HttpNodeComponent({ data }: NodeProps<HttpNodeData>) {
  const status = getStatus(data.nodeId, data.executionContext);
  const methodColor = METHOD_COLORS[data.method?.toUpperCase()] ?? "bg-zinc-700";

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => data.onSelect?.(data.nodeId)}
      onKeyDown={(e) => e.key === "Enter" && data.onSelect?.(data.nodeId)}
      className={`relative min-w-[180px] max-w-[260px] cursor-pointer select-none rounded-xl bg-white px-3 py-2.5 shadow-md transition-all ${statusRing(status)}`}
    >
      {/* Handle d'entrée — côté gauche */}
      <Handle
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-white !bg-zinc-400"
      />

      {/* Contenu */}
      <div className="flex items-center gap-2">
        <span
          className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ${methodColor}`}
        >
          {data.method}
        </span>
        {/* Indicateur de statut */}
        <span className={`ml-auto h-2 w-2 shrink-0 rounded-full ${statusDot(status)}`} />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            data.onDelete?.(data.nodeId);
          }}
          className="ml-1 flex h-5 w-5 items-center justify-center rounded bg-zinc-100/50 text-zinc-500 hover:bg-red-100 hover:text-red-500"
          title="Supprimer ce nœud"
        >
          ✕
        </button>
      </div>
      <div className="mt-1.5 truncate font-mono text-[11px] text-zinc-700">
        {data.url}
      </div>
      {status !== "idle" && (
        <div className="mt-0.5 text-[10px] capitalize text-zinc-400">{status}</div>
      )}

      {/* Handle de sortie — côté droit */}
      <Handle
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-white !bg-zinc-700"
      />
    </div>
  );
}

export const HttpNode = memo(HttpNodeComponent);
