import type { SyncStatus } from "@/types";

export const SYNC_STATES: readonly SyncStatus[] = ["idle", "syncing", "synced", "error"];

export const SYNC_STATE_LABELS: Record<SyncStatus, string> = {
  idle: "كله محفوظ",
  syncing: "بنحفظ…",
  synced: "اتحفظ",
  error: "الحفظ وقف",
};

export const SYNC_STATE_LABELS_EN: Record<SyncStatus, string> = {
  idle: "All saved",
  syncing: "Saving…",
  synced: "Saved",
  error: "Sync paused",
};
