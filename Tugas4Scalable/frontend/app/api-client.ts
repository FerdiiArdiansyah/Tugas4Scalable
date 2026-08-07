const BASE = "http://localhost:8080/api";

async function post(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function getState() {
  const res = await fetch(`${BASE}/state`);
  return res.json();
}

export async function writeValue(nodeId: string, value: number) {
  return post("/write", { nodeId, value });
}

export async function partitionNodes(isolateNodes: string[]) {
  return post("/partition", { isolateNodes });
}

export async function healNetwork() {
  return post("/heal", {});
}

export async function syncNodes() {
  return post("/sync", {});
}

export async function setMode(mode: string) {
  return post("/mode", { mode });
}

export async function resetSimulation(value = 100) {
  return post("/reset", { value });
}

export async function addNode(id: string, value: number) {
  return post("/add-node", { id, value });
}
