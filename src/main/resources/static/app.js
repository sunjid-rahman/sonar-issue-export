// The Export issues page, shared by global.js and project.js.
// Read-only: it only sends GET requests, and only to the SonarQube server it runs on.
(function () {
  "use strict";

  const SEVERITIES = ["BLOCKER", "HIGH", "MEDIUM", "LOW", "INFO"];
  const PAGE_SIZE = 500;
  const MAX_RESULTS = 10000; // SonarQube refuses to return results past this.
  const COLUMNS = ["Project", "Kind", "Severity", "Quality", "File", "Line", "Message", "Rule",
    "Status", "Effort", "Assignee", "Author", "Tags", "Created", "Updated", "Link"];

  const CSS = `
.ix { color: var(--echoes-color-text-default, #1c2330); max-width: 960px; margin: 0 auto; padding: 32px 20px 96px; font-size: 14px; line-height: 1.5; text-align: left; }
.ix * { box-sizing: border-box; }
.ix [hidden] { display: none !important; }
.ix h1 { font-size: 24px; line-height: 1.3; font-weight: 600; margin: 0 0 20px; color: inherit; }
.ix h2 { font-size: 16px; font-weight: 600; margin: 0; color: inherit; }
.ix section { background: var(--echoes-color-surface-default, #fff); border: 1px solid var(--echoes-color-border-weak, #d8dde6); border-radius: 8px; padding: 16px; margin: 0 0 16px; }
.ix .ix-row { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.ix .ix-between { justify-content: space-between; }
.ix .ix-filters { margin: 12px 0; }
.ix .ix-muted { color: var(--echoes-color-text-subtle, #5a6475); font-size: 13px; }
.ix input[type=search], .ix select, .ix button, .ix a.ix-button { font: inherit; color: inherit; background: var(--echoes-color-surface-default, #fff); border: 1px solid var(--echoes-color-border-bolder, #8a94a6); border-radius: 6px; padding: 6px 12px; min-height: 36px; text-decoration: none; display: inline-block; }
.ix input[type=search] { flex: 1 1 220px; }
.ix button, .ix a.ix-button, .ix label { cursor: pointer; }
.ix button:disabled { opacity: .5; cursor: default; }
.ix :focus-visible { outline: 2px solid #4b56bb; outline-offset: 2px; }
.ix button.ix-primary, .ix a.ix-primary { background: #4b56bb; border-color: #4b56bb; color: #fff; font-weight: 600; padding: 8px 18px; }
.ix button.ix-primary { margin: 0 0 16px; }
.ix input[type=checkbox] { width: 15px; height: 15px; margin: 0; accent-color: #4b56bb; }
.ix ul { list-style: none; margin: 0; padding: 0; max-height: 340px; overflow: auto; border: 1px solid var(--echoes-color-border-weak, #d8dde6); border-radius: 6px; }
.ix li + li { border-top: 1px solid var(--echoes-color-border-weak, #d8dde6); }
.ix li label { display: flex; align-items: center; gap: 10px; padding: 8px 12px; margin: 0; }
.ix li .ix-name { flex: 1; overflow-wrap: anywhere; }
.ix .ix-empty { padding: 16px; }
.ix fieldset { border: 0; padding: 0; margin: 12px 0 0; min-width: 0; display: flex; flex-wrap: wrap; gap: 6px 20px; }
.ix legend { padding: 0; margin: 0 0 4px; border: 0; width: 100%; }
.ix fieldset label { display: inline-flex; align-items: center; gap: 7px; margin: 0; }
.ix .ix-notice { border: 1px solid #b3261e; border-radius: 8px; padding: 12px 16px; margin: 0 0 16px; }
.ix .ix-scroll { overflow-x: auto; }
.ix table { width: 100%; border-collapse: collapse; margin: 10px 0; font-variant-numeric: tabular-nums; }
.ix th, .ix td { text-align: right; padding: 7px 8px; border-bottom: 1px solid var(--echoes-color-border-weak, #d8dde6); }
.ix th { font-size: 13px; font-weight: 600; }
.ix th:first-child, .ix td:first-child, .ix th:last-child, .ix td:last-child { text-align: left; }
.ix td:first-child { overflow-wrap: anywhere; min-width: 200px; }
.ix td:last-child { min-width: 180px; }
.ix td.ix-bad { font-weight: 600; }
@media (max-width: 640px) {
  .ix { padding: 20px 12px 64px; }
  .ix input[type=search], .ix select { flex: 1 1 100%; }
  .ix li label { flex-wrap: wrap; gap: 2px 10px; }
  .ix li .ix-name { flex: 1 1 calc(100% - 30px); }
  .ix li .ix-name + .ix-muted { margin-left: 25px; }
}
`;

  // ---------- Small helpers ----------

  function h(tag, props, ...children) {
    const el = Object.assign(document.createElement(tag), props || {});
    el.append(...children);
    return el;
  }

  const apiDate = (ms) => new Date(ms).toISOString().slice(0, 19) + "+0000";
  const count = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

  // ---------- SonarQube API ----------

  function createApi(baseUrl) {
    async function get(path, params) {
      const res = await fetch(`${baseUrl}/api/${path}?${new URLSearchParams(params)}`, {
        credentials: "same-origin", cache: "no-store",
      });
      if (res.status === 401) throw new Error("Your session has ended. Sign in again");
      if (res.status === 403) throw new Error("Your account can't view this project");
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error((body && body.errors && body.errors[0] && body.errors[0].msg) || `SonarQube returned error ${res.status}`);
      }
      return res.json();
    }

    async function projects() {
      const all = [];
      for (let p = 1; ; p++) {
        const data = await get("components/search_projects", { ps: PAGE_SIZE, p, f: "analysisDate" });
        all.push(...data.components);
        if (!data.components.length || p * PAGE_SIZE >= data.paging.total) break;
      }
      return all.sort((a, b) => a.name.localeCompare(b.name));
    }

    async function project(key) {
      const { component } = await get("components/show", { component: key });
      return { key: component.key, name: component.name, analysisDate: component.analysisDate };
    }

    // Reads every issue. Above 10,000 results, splits the creation dates in half and repeats.
    async function issues(key, severities, onProgress) {
      const base = { components: key, issueStatuses: "OPEN,CONFIRMED", ps: PAGE_SIZE };
      if (severities.length < SEVERITIES.length) base.impactSeverities = severities.join(",");
      const found = new Map();
      let expected = 0;

      async function read(range) {
        const params = range
          ? { ...base, createdAfter: apiDate(range[0]), createdBefore: apiDate(range[1]) }
          : base;
        let page = await get("issues/search", { ...params, p: 1 });
        const total = page.paging.total;
        if (!range) expected = total;

        if (total > MAX_RESULTS) {
          const [from, to] = range || [0, Math.ceil(Date.now() / 1000) * 1000 + 86400000];
          const middle = Math.floor((from + to) / 2000) * 1000;
          if (middle <= from) throw new Error("Over 10,000 issues share one creation time. Export fewer severities at a time");
          await read([from, middle]);
          await read([middle, to]);
          return;
        }
        for (let p = 1; ; p++) {
          page.issues.forEach((i) => found.set(i.key, i));
          onProgress(found.size, expected);
          if (p * PAGE_SIZE >= total) break;
          page = await get("issues/search", { ...params, p: p + 1 });
        }
      }

      await read(null);
      if (found.size !== expected) {
        throw new Error(`Got ${found.size} of ${expected} issues. A scan may be running, so try again`);
      }
      return [...found.values()];
    }

    async function hotspots(key) {
      const all = [];
      for (let p = 1; ; p++) {
        const data = await get("hotspots/search", { project: key, status: "TO_REVIEW", ps: PAGE_SIZE, p });
        all.push(...data.hotspots);
        if (!data.hotspots.length || p * PAGE_SIZE >= data.paging.total) return all;
      }
    }

    return { projects, project, issues, hotspots };
  }

  // ---------- CSV ----------

  function severityRank(issue) {
    const ranks = (issue.impacts || []).map((x) => SEVERITIES.indexOf(x.severity)).filter((r) => r >= 0);
    return ranks.length ? Math.min(...ranks) : SEVERITIES.length;
  }

  function countBySeverity(issues) {
    const counts = SEVERITIES.map(() => 0);
    for (const issue of issues) {
      const rank = severityRank(issue);
      if (rank < counts.length) counts[rank]++;
    }
    return counts;
  }

  const byFileAndLine = (a, b) => a.component.localeCompare(b.component) || (a.line || 0) - (b.line || 0);
  const fileOf = (project, component) =>
    component.startsWith(project.key + ":") ? component.slice(project.key.length + 1) : component;

  const issueUrl = (site, key, i) => `${site}/project/issues?id=${encodeURIComponent(key)}&issues=${i.key}&open=${i.key}`;
  const hotspotUrl = (site, key, x) => `${site}/security_hotspots?id=${encodeURIComponent(key)}&hotspots=${x.key}`;

  const issueRow = (site, project, i) => [project.name, "Issue",
    (i.impacts || []).map((x) => x.severity).join("; "),
    (i.impacts || []).map((x) => x.softwareQuality).join("; "),
    fileOf(project, i.component), i.line, i.message, i.rule, i.issueStatus || i.status, i.effort,
    i.assignee, i.author, (i.tags || []).join("; "), i.creationDate, i.updateDate,
    issueUrl(site, project.key, i)];

  const hotspotRow = (site, project, x) => [project.name, "Security hotspot",
    x.vulnerabilityProbability, "SECURITY", fileOf(project, x.component), x.line, x.message, x.ruleKey,
    x.status, "", x.assignee, x.author, x.securityCategory, x.creationDate, x.updateDate,
    hotspotUrl(site, project.key, x)];

  function cell(value) {
    let text = String(value === undefined || value === null ? "" : value);
    // Stops spreadsheets from running text that looks like a formula.
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return `"${text.replace(/"/g, '""')}"`;
  }

  const toCsv = (rows) => "\ufeff" + [COLUMNS, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");

  // ---------- ZIP: browsers often block several downloads in a row, so many files become one ----------

  const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function zip(files) {
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const body = [], directory = [];
    let offset = 0, directorySize = 0;

    for (const file of files) {
      const name = new TextEncoder().encode(file.name);
      const data = new TextEncoder().encode(file.data);
      const crc = crc32(data);
      // Fields shared by the local header and the directory entry (no compression, UTF-8 names).
      const common = (view, at) => {
        view.setUint16(at, 20, true); view.setUint16(at + 2, 0x0800, true); view.setUint16(at + 4, 0, true);
        view.setUint16(at + 6, time, true); view.setUint16(at + 8, day, true); view.setUint32(at + 10, crc, true);
        view.setUint32(at + 14, data.length, true); view.setUint32(at + 18, data.length, true);
        view.setUint16(at + 22, name.length, true);
      };
      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      common(local, 4);
      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      common(entry, 6);
      entry.setUint32(42, offset, true);
      body.push(local.buffer, name, data);
      directory.push(entry.buffer, name);
      offset += 30 + name.length + data.length;
      directorySize += 46 + name.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, offset, true);
    return new Blob([...body, ...directory, end.buffer], { type: "application/zip" });
  }

  // ---------- Page ----------

  function start(options, single) {
    const root = options.el;
    const baseUrl = options.baseUrl || "";
    const site = window.location.origin + baseUrl;
    const api = createApi(baseUrl);
    const selected = new Set();
    let projects = [];
    let alive = true;
    let busy = false;
    let fileUrl = null;

    // SonarQube may start the page again without stopping it first.
    if (root.issueExportStop) root.issueExportStop();

    const check = (value, label, checked) => {
      const input = h("input", { type: "checkbox", value, checked });
      input.addEventListener("change", update);
      return { input, label: h("label", {}, input, label) };
    };

    const notice = h("p", { className: "ix-notice", hidden: true });
    notice.setAttribute("role", "alert");
    const selectedCount = h("span", { className: "ix-muted" });
    const search = h("input", { type: "search", placeholder: "Search projects" });
    search.setAttribute("aria-label", "Search projects");
    const group = h("select", {}, new Option("All groups", ""));
    group.setAttribute("aria-label", "Project group");
    const selectShown = h("button", { type: "button", textContent: "Select shown" });
    const clear = h("button", { type: "button", textContent: "Clear" });
    const list = h("ul", {}, h("li", { className: "ix-empty", textContent: "Loading projects…" }));
    const picker = h("section", { hidden: single },
      h("div", { className: "ix-row ix-between" }, h("h2", { textContent: "Projects" }), selectedCount),
      h("div", { className: "ix-row ix-filters" }, search, group, selectShown, clear),
      list);

    const severityBoxes = SEVERITIES.map((s) => check(s, s[0] + s.slice(1).toLowerCase(), true));
    const hotspotBox = check("hotspots", "Security hotspots to review", false);
    const combinedBox = check("combined", "One combined file", false);
    combinedBox.label.hidden = single;
    const choices = h("section", {},
      h("h2", { textContent: "What to include" }),
      h("fieldset", {}, h("legend", { className: "ix-muted", textContent: "Severity" }), ...severityBoxes.map((b) => b.label)),
      h("fieldset", {}, h("legend", { className: "ix-muted", textContent: "Options" }), hotspotBox.label, combinedBox.label));

    const exportButton = h("button", { type: "button", className: "ix-primary", disabled: true, textContent: "Export" });
    const resultBody = h("tbody");
    const summary = h("p");
    summary.setAttribute("aria-live", "polite");
    const download = h("a", { className: "ix-button ix-primary", hidden: true });
    const headings = ["Project", "Blocker", "High", "Medium", "Low", "Info", "Issues", "Hotspots", "Status"];
    const results = h("section", { hidden: true },
      h("h2", { textContent: "Results" }),
      h("div", { className: "ix-scroll" }, h("table", {},
        h("thead", {}, h("tr", {}, ...headings.map((t) => h("th", { scope: "col", textContent: t })))), resultBody)),
      summary, download);

    // Newer SonarQube versions (seen in 26.8) put plugin pages in a two-column grid: span the full width.
    root.style.gridColumn = "1 / -1";
    root.style.minWidth = "0";
    root.replaceChildren(h("div", { className: "ix" }, h("style", { textContent: CSS }),
      h("h1", { textContent: "Export issues" }), notice, picker, choices, exportButton, results));

    // Groups projects by the text before a slash, for example "prod/shop" and "test/shop".
    const groupOf = (p) => (p.name.includes("/") ? p.name.split("/")[0] : "");

    function shown() {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      return projects.filter((p) => (!group.value || groupOf(p) === group.value) &&
        words.every((w) => `${p.name} ${p.key}`.toLowerCase().includes(w)));
    }

    function renderProjects() {
      const items = shown().map((p) => {
        const box = h("input", { type: "checkbox", checked: selected.has(p.key) });
        box.addEventListener("change", () => {
          if (box.checked) selected.add(p.key); else selected.delete(p.key);
          update();
        });
        const scanned = p.analysisDate
          ? "Scanned " + new Date(p.analysisDate).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
          : "Never scanned";
        return h("li", {}, h("label", {}, box,
          h("span", { className: "ix-name", textContent: p.name }),
          h("span", { className: "ix-muted", textContent: scanned })));
      });
      list.replaceChildren(...(items.length ? items : [h("li", { className: "ix-empty", textContent: "No matching projects" })]));
      update();
    }

    const chosenSeverities = () => severityBoxes.filter((b) => b.input.checked).map((b) => b.input.value);

    function exportLabel(n) {
      if (busy) return "Exporting…";
      return single || !n ? "Export" : `Export ${count(n, "project")}`;
    }

    function update() {
      const n = selected.size;
      selectedCount.textContent = `${n} selected`;
      exportButton.disabled = busy || !n || !(chosenSeverities().length || hotspotBox.input.checked);
      exportButton.textContent = exportLabel(n);
    }

    function resultRow(project) {
      const cells = headings.map(() => h("td"));
      cells[0].textContent = project.name;
      resultBody.append(h("tr", {}, ...cells));
      return {
        counts(issues, hotspots) {
          countBySeverity(issues).forEach((n, rank) => {
            cells[rank + 1].textContent = n.toLocaleString();
          });
          cells[6].textContent = issues.length.toLocaleString();
          cells[7].textContent = hotspots ? hotspots.length.toLocaleString() : "–";
        },
        status(text, bad) {
          cells[8].textContent = text;
          cells[8].className = bad ? "ix-bad" : "";
        },
      };
    }

    function releaseFile() {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
      fileUrl = null;
      download.hidden = true;
    }

    function offer(blob, name) {
      fileUrl = URL.createObjectURL(blob);
      download.href = fileUrl;
      download.download = name;
      download.textContent = "Download again";
      download.hidden = false;
      download.click();
    }

    // Reads one project, sorted with the most severe issues first.
    async function readProject(project, severities, withHotspots, row) {
      row.status("Reading…");
      const issues = severities.length
        ? await api.issues(project.key, severities, (n, of) => row.status(`Reading ${n.toLocaleString()} of ${of.toLocaleString()}`))
        : [];
      const hotspots = withHotspots ? await api.hotspots(project.key) : null;
      issues.sort((a, b) => severityRank(a) - severityRank(b) || byFileAndLine(a, b));
      if (hotspots) hotspots.sort(byFileAndLine);
      row.counts(issues, hotspots);
      const rows = [...issues.map((i) => issueRow(site, project, i)),
        ...(hotspots || []).map((x) => hotspotRow(site, project, x))];
      row.status(rows.length ? "Exported" : "Nothing to export");
      return { project, rows, issueCount: issues.length };
    }

    // Returns what was read, or null if the project couldn't be exported.
    async function tryProject(project, severities, withHotspots) {
      const row = resultRow(project);
      if (!project.analysisDate) {
        row.status("Never scanned, no report", true);
        return null;
      }
      try {
        return await readProject(project, severities, withHotspots, row);
      } catch (e) {
        row.status(e.message, true);
        return null;
      }
    }

    function toFiles(exported, date) {
      const filled = exported.filter((x) => x.rows.length);
      if (!filled.length) return [];
      if (combinedBox.input.checked && !single) {
        return [{ name: `sonar-issues-combined-${date}.csv`, data: toCsv(filled.flatMap((x) => x.rows)) }];
      }
      return filled.map((x) => ({
        name: `${x.project.key.replace(/[^\w.-]+/g, "-")}-issues-${date}.csv`, data: toCsv(x.rows),
      }));
    }

    // Downloads the files, as one ZIP if there are several, and returns a message about it.
    function deliver(files, date) {
      if (!files.length) return "Nothing to download.";
      if (files.length === 1) {
        offer(new Blob([files[0].data], { type: "text/csv" }), files[0].name);
        return `Downloading ${files[0].name}.`;
      }
      const name = `sonar-issues-${date}.zip`;
      offer(zip(files), name);
      return `Downloading ${name} with ${files.length} CSV files.`;
    }

    function today() {
      const now = new Date();
      return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
    }

    async function runExport() {
      const severities = chosenSeverities();
      const withHotspots = hotspotBox.input.checked;
      const date = today();

      busy = true;
      update();
      notice.hidden = true;
      releaseFile();
      results.hidden = false;
      resultBody.replaceChildren();
      summary.textContent = "";

      const exported = [];
      let problems = 0;
      for (const project of projects.filter((p) => selected.has(p.key))) {
        const result = await tryProject(project, severities, withHotspots);
        if (!alive) return; // The user left the page.
        if (result) exported.push(result);
        else problems++;
      }

      const total = exported.reduce((sum, x) => sum + x.issueCount, 0);
      const saved = deliver(toFiles(exported, date), date);
      summary.textContent = `${count(total, "issue")} exported. ${saved}` +
        (problems ? ` ${count(problems, "project")} not exported: see Status.` : "");
      busy = false;
      update();
    }

    function showLoadError(e) {
      if (!alive) return;
      list.replaceChildren(h("li", { className: "ix-empty", textContent: "Projects couldn't be loaded" }));
      notice.textContent = `${e.message}. If this keeps happening, reload this page.`;
      notice.hidden = false;
    }

    async function load() {
      try {
        if (single) {
          projects = [await api.project(options.component.key)];
          selected.add(projects[0].key);
        } else {
          projects = await api.projects();
        }
      } catch (e) {
        showLoadError(e);
        return;
      }
      if (!alive) return;
      const groups = [...new Set(projects.map(groupOf).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      groups.forEach((e) => group.add(new Option(e, e)));
      group.hidden = groups.length < 2;
      renderProjects();
    }

    search.addEventListener("input", renderProjects);
    group.addEventListener("change", renderProjects);
    selectShown.addEventListener("click", () => { shown().forEach((p) => selected.add(p.key)); renderProjects(); });
    clear.addEventListener("click", () => { selected.clear(); renderProjects(); });
    exportButton.addEventListener("click", runExport);

    function stop() {
      alive = false;
      releaseFile();
      root.replaceChildren();
      root.issueExportStop = undefined;
    }
    root.issueExportStop = stop;
    load().catch(showLoadError);
    return stop;
  }

  window.issueExportStart = start;
})();
