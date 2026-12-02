export default async function teardown() {
  try { const response = await fetch("http://localhost:3001/__fixture/shutdown", { method: "POST", headers: { Origin: "http://localhost:4173" } }); await response.body?.cancel(); }
  catch { /* The fixture may already have stopped after a failed startup. */ }
}
