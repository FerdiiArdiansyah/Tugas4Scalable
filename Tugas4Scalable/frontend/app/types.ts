// Types shared across the frontend simulation
export type CAPMode = "CP" | "AP";

export interface NodeSnapshot {
  id: string;
  data: number;
  online: boolean;
  partitionId: number;
  lastUpdated: string;
  updatedBy: string;
}

export interface NetworkMatrix {
  [from: string]: { [to: string]: boolean };
}

export interface ReplicationMessage {
  from: string;
  to: string;
  value: number;
  success: boolean;
  timestamp: string;
  note: string;
}

export interface CAPDecision {
  mode: CAPMode;
  allowed: boolean;
  reason: string;
  partitioned: boolean;
}

export interface SimState {
  nodes: NodeSnapshot[];
  network: NetworkMatrix;
  mode: CAPMode;
}

export interface WSEvent {
  type: string;
  payload: SimState & { extra?: unknown };
  timestamp: string;
}

export interface LogEntry {
  id: number;
  time: string;
  type: string;
  message: string;
  variant: "info" | "success" | "error" | "warning";
}
