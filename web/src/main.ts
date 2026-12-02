interface StepLike {
  kind: string;
  at?: { target: string };
}

async function checkHealth(): Promise<void> {
  const el = document.getElementById("health");
  if (!el) return;
  try {
    const res = await fetch("/api/health");
    const body = (await res.json()) as { ok: boolean; version: string };
    el.textContent = body.ok ? `server ok, v${body.version}` : "server unhealthy";
  } catch {
    el.textContent = "server unreachable";
  }
}

async function showSample(): Promise<void> {
  const list = document.getElementById("step-list");
  if (!list) return;
  const res = await fetch("/sample-workflow.json");
  if (!res.ok) return;
  const wf = (await res.json()) as { steps: StepLike[] };
  for (const step of wf.steps) {
    const li = document.createElement("li");
    li.textContent = step.kind + " ";
    if (step.at) {
      const code = document.createElement("code");
      code.textContent = step.at.target;
      li.appendChild(code);
    }
    list.appendChild(li);
  }
}

void checkHealth();
void showSample();
