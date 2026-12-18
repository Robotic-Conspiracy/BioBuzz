const status = document.getElementById("status");

async function ping() {
  try {
    const res = await fetch("/dashboard/api/ping", { cache: "no-store" });
    const body = await res.json();
    status.textContent = `online — ${JSON.stringify(body)}`;
    status.className = "ok";
  } catch (error) {
    status.textContent = `offline — ${error}`;
    status.className = "bad";
  }
}

ping();
