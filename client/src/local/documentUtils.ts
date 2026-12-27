import { requestApi } from "../api/httpClient";
import type { Doc } from "./Panels";

export const original = (id: string, page?: number | null) =>
  "/v1/files/" + id + "/original" + (page ? "#page=" + page : "");
export const write = <T>(path: string, body: unknown, method = "POST") =>
  requestApi<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
export const fmt = (d: Doc) =>
  [
    d.pages ? d.pages + " 页" : "",
    d.count + " 个片段",
    d.size > 1048576
      ? (d.size / 1048576).toFixed(1) + " MB"
      : Math.ceil(d.size / 1024) + " KB",
  ]
    .filter(Boolean)
    .join("   ·   ");
