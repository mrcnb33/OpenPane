import { useState } from "react";

export const VERIFIED_EXTENSIONS = [
  {
    id: "coderabbit",
    name: "CodeRabbit AI Review",
    publisher: "CodeRabbit",
    version: "1.4.0",
    icon: "🐇",
    category: "Code Review & Security",
    description:
      "Runs on-demand code reviews for bugs, security anti-patterns, and code quality.",
  },
  {
    id: "prettier",
    name: "Prettier - Code Formatter",
    publisher: "Prettier",
    version: "11.0.0",
    icon: "✨",
    category: "Formatter",
    description:
      "Adds a one-click Format button to clean up indentation and formatting across the room.",
  },
  {
    id: "eslint",
    name: "ESLint / Static Linter",
    publisher: "Microsoft",
    version: "3.0.10",
    icon: "🛡️",
    category: "Linters",
    description:
      "Highlights common bugs, loose equality, and unsafe patterns directly in the editor.",
  },
  {
    id: "snippets",
    name: "VS Code Snippets Pack",
    publisher: "OpenPane",
    version: "1.2.0",
    icon: "⚡",
    category: "Snippets",
    description:
      "Adds quick IntelliSense snippets (clg, tryc, fn, pymain) while typing.",
  },
];

export default function ExtensionsDrawer({
  installedIds,
  onInstall,
  onUninstall,
  onClose,
}) {
  const [search, setSearch] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);

  const filtered = VERIFIED_EXTENSIONS.filter(
    (ext) =>
      ext.name.toLowerCase().includes(search.toLowerCase()) ||
      ext.description.toLowerCase().includes(search.toLowerCase()) ||
      ext.publisher.toLowerCase().includes(search.toLowerCase())
  );

  function handleDownload(id) {
    setDownloadingId(id);
    setTimeout(() => {
      onInstall(id);
      setDownloadingId(null);
    }, 450);
  }

  return (
    <aside style={styles.drawer}>
      <div style={styles.header}>
        <div>
          <div style={styles.title}>EXTENSIONS</div>
          <div style={styles.subtitle}>Verified &amp; Safe (Opt-in Download)</div>
        </div>
        <button onClick={onClose} style={styles.closeBtn} title="Close Extensions">
          ✕
        </button>
      </div>

      <div style={styles.searchWrap}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search verified extensions..."
          style={styles.searchInput}
        />
      </div>

      <div style={styles.list}>
        {filtered.map((ext) => {
          const isInstalled = installedIds.includes(ext.id);
          const isDownloading = downloadingId === ext.id;

          return (
            <div key={ext.id} style={styles.card}>
              <div style={styles.cardTop}>
                <span style={styles.icon}>{ext.icon}</span>
                <div style={styles.meta}>
                  <div style={styles.extName}>{ext.name}</div>
                  <div style={styles.publisher}>
                    <span style={styles.verifiedBadge}>✓ Verified</span> {ext.publisher} · v
                    {ext.version}
                  </div>
                </div>
              </div>
              <p style={styles.desc}>{ext.description}</p>
              <div style={styles.actions}>
                <span style={styles.category}>{ext.category}</span>
                {isInstalled ? (
                  <button
                    onClick={() => onUninstall(ext.id)}
                    style={styles.uninstallBtn}
                  >
                    Uninstall
                  </button>
                ) : (
                  <button
                    onClick={() => handleDownload(ext.id)}
                    disabled={isDownloading}
                    style={styles.installBtn}
                  >
                    {isDownloading ? "Downloading..." : "⬇ Install"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

const styles = {
  drawer: {
    width: "350px",
    maxWidth: "40vw",
    background: "#0b1120",
    borderLeft: "1px solid #1e293b",
    display: "flex",
    flexDirection: "column",
  },
  header: {
    padding: "12px 14px",
    borderBottom: "1px solid #1e293b",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontWeight: 700,
    fontSize: "13px",
    letterSpacing: "0.8px",
    color: "#e2e8f0",
  },
  subtitle: {
    fontSize: "11px",
    color: "#94a3b8",
  },
  closeBtn: {
    background: "transparent",
    border: "none",
    color: "#94a3b8",
    cursor: "pointer",
    fontSize: "15px",
  },
  searchWrap: {
    padding: "10px 12px",
    borderBottom: "1px solid #1e293b",
  },
  searchInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "8px 10px",
    borderRadius: "6px",
    border: "1px solid #334155",
    background: "#1e293b",
    color: "#f8fafc",
    fontSize: "13px",
    outline: "none",
  },
  list: {
    flex: 1,
    overflowY: "auto",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  card: {
    background: "#111827",
    border: "1px solid #1f2937",
    borderRadius: "8px",
    padding: "12px",
  },
  cardTop: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  icon: {
    fontSize: "24px",
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  extName: {
    fontWeight: 700,
    fontSize: "13px",
    color: "#f1f5f9",
  },
  publisher: {
    fontSize: "11px",
    color: "#94a3b8",
    marginTop: "2px",
  },
  verifiedBadge: {
    color: "#34d399",
    fontWeight: 700,
  },
  desc: {
    fontSize: "12px",
    color: "#cbd5e1",
    lineHeight: 1.45,
    margin: "8px 0 10px",
  },
  actions: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  category: {
    fontSize: "11px",
    color: "#94a3b8",
  },
  installBtn: {
    padding: "5px 12px",
    borderRadius: "5px",
    border: "none",
    background: "#2563eb",
    color: "#ffffff",
    fontWeight: 600,
    fontSize: "12px",
    cursor: "pointer",
  },
  uninstallBtn: {
    padding: "5px 12px",
    borderRadius: "5px",
    border: "1px solid #475569",
    background: "#1e293b",
    color: "#cbd5e1",
    fontWeight: 600,
    fontSize: "12px",
    cursor: "pointer",
  },
};
