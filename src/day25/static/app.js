const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const form = $("#research-form");
const resultPanel = $("#result-panel");
const runButton = $("#run-button");
let activeRun = null;

function selectStep(name) {
  $$(".step-tab").forEach(tab => {
    const selected = tab.dataset.step === name;
    tab.classList.toggle("active", selected);
    tab.setAttribute("aria-selected", String(selected));
  });
  $("#brief-panel").classList.toggle("hidden", name !== "brief");
  $("#run-panel").classList.toggle("hidden", name !== "run");
  $("#review-panel").classList.toggle("hidden", name !== "review");
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function safeHref(value = "") {
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? esc(url.href) : "#"; }
  catch { return "#"; }
}
function toast(message) {
  const box = $("#toast"); box.textContent = message; box.classList.add("show");
  setTimeout(() => box.classList.remove("show"), 3000);
}
function setStage(item) {
  const stage = $(`.stage[data-stage="${CSS.escape(item.stage)}"]`);
  if (!stage) return;
  stage.classList.remove("running", "complete", "error");
  stage.classList.add(item.state || "complete");
  $(".stage-status", stage).textContent = item.state === "running" ? "In progress" : item.state === "error" ? "Needs attention" : "Complete";
}
function resetStages() {
  $$(".stage").forEach(el => { el.classList.remove("running", "complete", "error"); $(".stage-status", el).textContent = "Waiting"; });
}

async function readEvents(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    let split;
    while ((split = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, split); buffer = buffer.slice(split + 2);
      const event = block.match(/^event:\s*(.+)$/m)?.[1];
      const data = block.match(/^data:\s*(.+)$/m)?.[1];
      if (!event || !data) continue;
      const payload = JSON.parse(data);
      if (event === "progress") setStage(payload);
      if (event === "result") { activeRun = payload; showRun(payload, resultPanel); await refreshHistory(); selectStep("review"); }
      if (event === "error") throw new Error(payload.message || "The run failed.");
    }
    if (done) break;
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(form));
  resetStages(); activeRun = null; resultPanel.classList.add("hidden"); $("#review-empty").classList.remove("hidden");
  $("#run-error").classList.add("hidden"); $("#run-error").textContent = ""; selectStep("run");
  runButton.disabled = true; $("span:first-child", runButton).textContent = "Researching...";
  try {
    const response = await fetch("/api/runs/stream", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.detail || "Could not start the research run."); }
    await readEvents(response);
  } catch (error) { const errorBox = $("#run-error"); errorBox.textContent = error.message; errorBox.classList.remove("hidden"); toast(error.message); }
  finally { runButton.disabled = false; $("span:first-child", runButton).textContent = "Start research"; }
});

function draftCard(run) {
  const evidence = run.evidence || [];
  const sources = run.sources || [];
  const sourceMap = Object.fromEntries(sources.map(source => [source.source_id, source]));
  const badge = run.status === "needs_more_research" ? `<span class="status-pill warning">Needs more research</span>` : `<span class="status-pill">Ready for your review</span>`;
  const evidenceHtml = evidence.length ? evidence.map(item => {
    const source = sourceMap[item.source_id] || {};
    return `<div class="source-item"><div class="source-meta">${esc(item.confidence || "")} confidence - ${esc(item.why_relevant || "")}</div><div class="angle-text">${esc(item.fact || "")}</div><div class="quote">"${esc(item.exact_quote || "")}"</div><a href="${safeHref(source.url || "#")}" target="_blank" rel="noopener noreferrer">${esc(source.title || source.domain || item.source_id)}</a><div class="source-meta">${esc(source.published_date || "Date not listed")} | ${esc(source.domain || "")}</div></div>`;
  }).join("") : `<div class="rationale-text">${esc(run.rationale || "No source-backed facts passed review.")}</div>`;
  const sourcesHtml = sources.length ? sources.map(source => `<div class="source-item"><a href="${safeHref(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title || source.domain)}</a><div class="source-meta">${esc(source.published_date || "Date not listed")} | ${esc(source.domain || "")}</div></div>`).join("") : `<div class="rationale-text">No public sources were found.</div>`;
  const detailsHtml = `<details class="research-details"><summary>Research details - ${evidence.length} verified facts - ${sources.length} sources</summary><div class="result-grid"><section class="result-block"><h3>Verified evidence</h3>${evidenceHtml}</section><section class="result-block"><h3>Sources</h3>${sourcesHtml}</section></div></details>`;
  return `<div class="card result-card"><div class="result-top"><div><h2>Email draft</h2><p>${esc(run.person_name)} - ${esc(run.company_name)}</p></div>${badge}</div><div class="draft-editor"><label>Subject<input id="draft-subject" value="${esc(run.subject)}" maxlength="300"></label><label>Message<textarea id="draft-body" maxlength="4000">${esc(run.body)}</textarea></label></div><div class="result-actions"><button class="secondary-button" id="copy-draft">Copy draft</button><button class="save-button" id="save-draft">Save for review</button></div>${detailsHtml}</div>`;
}

function showRun(run, target) {
  target.classList.remove("hidden");
  if (target === resultPanel) $("#review-empty").classList.add("hidden");
  target.innerHTML = draftCard(run);
  $("#copy-draft", target)?.addEventListener("click", async () => {
    await navigator.clipboard.writeText(`Subject: ${$("#draft-subject", target).value}\n\n${$("#draft-body", target).value}`);
    toast("Draft copied to clipboard.");
  });
  $("#save-draft", target)?.addEventListener("click", () => saveDraft(run.id, target));
}

async function saveDraft(id, target) {
  try {
    const response = await fetch(`/api/runs/${id}`, {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({subject:$("#draft-subject",target).value,body:$("#draft-body",target).value,reviewed:true})});
    if (!response.ok) throw new Error("Could not save this draft.");
    activeRun = await response.json(); showRun(activeRun, target); await refreshHistory(); toast("Draft saved as reviewed. It has not been sent.");
  } catch (error) { toast(error.message); }
}

async function refreshHistory() {
  const response = await fetch("/api/runs");
  const runs = response.ok ? await response.json() : [];
  $("#run-count").textContent = runs.length;
  const list = $("#history-list");
  list.innerHTML = runs.length ? runs.map(run => `<div class="history-row" data-id="${run.id}"><span class="status-pill ${run.status === "needs_more_research" ? "warning" : ""}">${run.reviewed ? "Reviewed" : run.status === "needs_more_research" ? "Needs research" : "Review"}</span><strong>${esc(run.person_name)} · ${esc(run.company_name)}</strong><small>${new Date(run.created_at).toLocaleString()} · ${esc(run.job_title || "Role not specified")}</small></div>`).join("") : `<div class="empty-state">No saved runs yet. Start with a prospect brief.</div>`;
  $$(".history-row", list).forEach(row => row.addEventListener("click", () => openHistoryRun(row.dataset.id)));
}

async function openHistoryRun(id) {
  $$(".history-row").forEach(row => row.classList.toggle("selected", row.dataset.id === String(id)));
  const response = await fetch(`/api/runs/${id}`);
  if (!response.ok) return toast("Could not open this run.");
  const run = await response.json();
  const detail = $("#history-detail"); detail.classList.remove("empty-detail"); showRun(run, detail);
}

async function initializeSession() {
  try {
    const response = await fetch("/api/session");
    const session = await response.json();
    if (session.auth_required && !session.authenticated) $("#login-gate").classList.remove("hidden");
    else { $("#login-gate").classList.add("hidden"); await refreshHistory(); }
  } catch { toast("Could not check workspace access."); }
}

$("#login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const password = new FormData(event.currentTarget).get("password");
  const errorBox = $("#login-error"); errorBox.textContent = "";
  try {
    const response = await fetch("/api/login", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || "Could not sign in.");
    event.currentTarget.reset(); $("#login-gate").classList.add("hidden"); await refreshHistory();
  } catch (error) { errorBox.textContent = error.message; }
});

async function openView(name) {
  $$(".view").forEach(view => view.classList.toggle("hidden", view.id !== `${name}-view`));
  $$(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.view === name));
  if (name === "history") await refreshHistory();
}
$$('[data-view]').forEach(button => button.addEventListener("click", () => openView(button.dataset.view)));
$$('[data-step]').forEach(button => button.addEventListener("click", () => selectStep(button.dataset.step)));
$("#refresh-history").addEventListener("click", refreshHistory);
initializeSession();
