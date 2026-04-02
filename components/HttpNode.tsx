"use client";

import type { ExecutionContext } from "@/types/flow";
import type { NodeProps } from "reactflow";
import { memo } from "react";

type HttpNodeData = {
  label: string;
  method: string;
  url: string;
  nodeId: string;
  executionContext?: ExecutionContext | null;
  onSelect?: (nodeId: string) => void;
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

function statusClasses(status: ReturnType<typeof getStatus>) {
  switch (status) {
    case "success":
      return "border-emerald-500 bg-emerald-50 text-emerald-900";
    case "error":
      return "border-red-500 bg-red-50 text-red-900";
    case "running":
      return "border-blue-500 bg-blue-50 text-blue-900";
    default:
      return "border-zinc-300 bg-white text-zinc-900";
  }
}

function HttpNodeComponent({ data }: NodeProps<HttpNodeData>) {
  const status = getStatus(data.nodeId, data.executionContext);

  return (
    <button
      type="button"
      onClick={() => data.onSelect?.(data.nodeId)}
      className={`rounded-lg border px-3 py-2 text-left shadow-sm transition-colors ${statusClasses(
        status
      )}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded bg-zinc-900 px-2 py-0.5 text-xs font-semibold uppercase text-white">
          {data.method}
        </span>
        <span className="text-xs capitalize">{status}</span>
      </div>
      <div className="mt-1 text-xs font-mono break-all">{data.url}</div>
    </button>
  );
}

export const HttpNode = memo(HttpNodeComponent);

