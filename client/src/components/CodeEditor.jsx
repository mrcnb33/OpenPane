import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import Editor from "@monaco-editor/react";
import { io } from "socket.io-client";
import ExtensionsDrawer from "./ExtensionsDrawer.jsx";
import RoomChatDrawer from "./RoomChatDrawer.jsx";
import { createZipBlob } from "../utils/zipExport.js";

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ||
  (import.meta.env.DEV ? "http://localhost:5000" : window.location.origin);

const LANGUAGE_TEMPLATES = {
  javascript: `console.log("Hello JavaScript");`,
  python: `print("Hello Python")`,
  java: `public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello Java");\n  }\n}`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n  cout << "Hello C++" << endl;\n  return 0;\n}`,
  html: `<!DOCTYPE html>\n<html>\n  <head>\n    <title>Live Preview</title>\n  </head>\n  <body>\n    <h1>Hello OpenPane!</h1>\n    <p>Edit HTML, CSS, or JS to see live changes.</p>\n  </body>\n</html>`,
  css: `body {\n  font-family: system-ui, sans-serif;\n  padding: 24px;\n  background: #0f172a;\n  color: #f8fafc;\n}\nh1 {\n  color: #818cf8;\n}`,
};

const EXT_TO_LANG = {
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  ts: "javascript",
  py: "python",
  java: "java",
  cpp: "cpp",
  cc: "cpp",
  c: "cpp",
  h: "cpp",
  html: "html",
  htm: "html",
  css: "css",
};

const LANG_TO_EXT = {
  javascript: "js",
  python: "py",
  java: "java",
  cpp: "cpp",
  html: "html",
  css: "css",
};

const DEFAULT_MODELS = [
  { id: "built-in-lite", label: "Built-in Lite (Instant)", available: true, type: "builtin" },
  { id: "qwen2.5-coder:0.5b", label: "Qwen 2.5 Coder 0.5B", available: false, type: "ollama" },
  { id: "qwen2.5-coder:1.5b", label: "Qwen 2.5 Coder 1.5B", available: false, type: "ollama" },
  { id: "deepseek-coder:1.3b", label: "DeepSeek Coder 1.3B", available: false, type: "ollama" },
];

function getUserName() {
  const saved = localStorage.getItem("collab_user_name");
  if (saved && saved.trim()) return saved.trim();
  const generated = `Guest-${Math.floor(1000 + Math.random() * 9000)}`;
  localStorage.setItem("collab_user_name", generated);
  return generated;
}

function detectLanguage(filename) {
  const ext = filename.split(".").pop()?.toLowerCase();
  return EXT_TO_LANG[ext] || "javascript";
}

function detectCodeLanguage(text) {
  if (!text || !text.trim()) return null;
  const src = text.trim();

  // HTML
  if (/<!DOCTYPE\s+html>/i.test(src) || /<\/(html|head|body|div|span|p|h[1-6]|script|style)>/i.test(src) || /<(html|head|body|div|section|main|header|footer|button|input)\b[^>]*>/i.test(src)) {
    return "html";
  }

  // Java
  if (/\bpublic\s+class\s+\w+/.test(src) || /System\.out\.print(ln)?\s*\(/.test(src) || /\bpublic\s+static\s+void\s+main\s*\(/.test(src) || /^import\s+java\./m.test(src)) {
    return "java";
  }

  // C++
  if (/^\s*#include\s*<[^>]+>/m.test(src) || /\busing\s+namespace\s+std\s*;/.test(src) || /\b(std::)?cout\s*<</.test(src) || /\b(std::)?cin\s*>>/.test(src)) {
    return "cpp";
  }

  // CSS
  if (
    /[.#a-zA-Z0-9_-]+\s*\{[^}]*\b(color|background|background-color|display|padding|margin|font-size|font-family|border|width|height|flex|grid)\s*:/s.test(src) &&
    !/\b(function|const|let|var|return|if|for|while)\b/.test(src)
  ) {
    return "css";
  }

  // Python
  if (
    /^\s*def\s+\w+\s*\([^)]*\)\s*:/m.test(src) ||
    /^\s*class\s+\w+(\([^)]*\))?\s*:/m.test(src) ||
    /^\s*(elif\b.*:|except\b.*:|if\s+__name__\s*==\s*['"]__main__['"]\s*:)/m.test(src) ||
    (/^\s*print\s*\(/m.test(src) && !/;/.test(src)) ||
    (/^\s*from\s+\w+\s+import\s+/m.test(src) && !/;/.test(src))
  ) {
    return "python";
  }

  // JavaScript
  if (
    /\bconsole\.(log|error|warn)\s*\(/.test(src) ||
    /\b(const|let|var)\s+\w+\s*=/.test(src) ||
    /\bfunction\s+\w+\s*\(/.test(src) ||
    /=>\s*\{?/.test(src) ||
    /\bexport\s+(default\s+)?(function|const|class)/.test(src)
  ) {
    return "javascript";
  }

  return null;
}

function buildPreviewHtml(files, activeFile) {
  const htmlFile =
    (activeFile?.language === "html" ? activeFile : null) ||
    files.find((f) => f.language === "html");
  const cssContent = files
    .filter((f) => f.language === "css")
    .map((f) => f.content)
    .join("\n");
  const jsContent = files
    .filter((f) => f.language === "javascript")
    .map((f) => f.content)
    .join("\n");

  const baseHtml = htmlFile
    ? htmlFile.content
    : `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body><div id="app"></div></body></html>`;

  const styleTag = cssContent ? `<style>\n${cssContent}\n</style>` : "";
  const scriptTag = jsContent ? `<script>\n${jsContent}\n</script>` : "";

  if (baseHtml.includes("</body>")) {
    return baseHtml.replace("</body>", `${styleTag}\n${scriptTag}\n</body>`);
  }
  return `${baseHtml}\n${styleTag}\n${scriptTag}`;
}

export default function CodeEditor() {
  const navigate = useNavigate();
  const { roomId: paramRoomId } = useParams();
  const [searchParams] = useSearchParams();
  const queryRoomId = searchParams.get("room");
  const roomId = paramRoomId || queryRoomId;

  const [files, setFiles] = useState([
    {
      id: "file-1",
      name: "main.js",
      language: "javascript",
      languageMode: "auto",
      content: LANGUAGE_TEMPLATES.javascript,
      originalContent: LANGUAGE_TEMPLATES.javascript,
    },
  ]);
  const [activeFileId, setActiveFileId] = useState("file-1");
  const [theme, setTheme] = useState("vs-dark");
  const [output, setOutput] = useState("Click Run Code to see output here...");
  const [isRunning, setIsRunning] = useState(false);
  const [users, setUsers] = useState([]);
  const [followingUserId, setFollowingUserId] = useState(null);
  const [connected, setConnected] = useState(false);
  const [copied, setCopied] = useState(false);

  // Live Web Preview & Room Chat
  const [showPreview, setShowPreview] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [unreadChat, setUnreadChat] = useState(0);

  // AI Assistant & Agent state
  const [aiEnabled, setAiEnabled] = useState(() => localStorage.getItem("collab_ai_enabled") !== "false");
  const [models, setModels] = useState(DEFAULT_MODELS);
  const [ollamaOnline, setOllamaOnline] = useState(false);
  const [selectedModel, setSelectedModel] = useState("built-in-lite");
  const [showAgent, setShowAgent] = useState(false);
  const [showExtensions, setShowExtensions] = useState(false);
  const [installedExtensions, setInstalledExtensions] = useState(() => {
    try {
      const saved = localStorage.getItem("collab_installed_extensions");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isReviewing, setIsReviewing] = useState(false);
  const [agentPrompt, setAgentPrompt] = useState("");
  const [agentBusy, setAgentBusy] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "AI Assistant ready. Start typing in the editor for inline ghost-text suggestions (press Tab to accept), or ask me to generate/explain code here.",
      suggestedCode: null,
      engine: "built-in-lite",
    },
  ]);

  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) || files[0],
    [files, activeFileId]
  );
  const language = activeFile?.language || "javascript";
  const code = activeFile?.content ?? "";

  const previewDoc = useMemo(
    () => (showPreview ? buildPreviewHtml(files, activeFile) : ""),
    [showPreview, files, activeFile]
  );

  const socketRef = useRef(null);
  const isRemoteUpdateRef = useRef(false);
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const fileInputRef = useRef(null);
  const decorationsRef = useRef(null);
  const remoteCursorsRef = useRef(new Map());
  const cursorStyleElRef = useRef(null);
  const lastCursorEmitRef = useRef(0);
  const cursorTimerRef = useRef(null);
  const activeFileIdRef = useRef(activeFileId);
  activeFileIdRef.current = activeFileId;
  const followingUserIdRef = useRef(followingUserId);
  followingUserIdRef.current = followingUserId;
  const showChatRef = useRef(showChat);
  showChatRef.current = showChat;
  const aiStateRef = useRef({ aiEnabled, selectedModel, language });
  aiStateRef.current = { aiEnabled, selectedModel, language };

  useEffect(() => {
    if (!roomId) {
      const generatedRoom = Math.random().toString(36).substring(2, 10).toUpperCase();
      navigate(`/code-editor?room=${generatedRoom}`, { replace: true });
    }
  }, [roomId, navigate]);

  useEffect(() => {
    fetch(`${SERVER_URL}/api/ai/status`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.models) && data.models.length > 0) {
          setModels(data.models);
        }
        setOllamaOnline(Boolean(data.ollamaOnline));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!roomId) return;

    const socket = io(SERVER_URL, {
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    const userName = getUserName();

    socket.on("connect", () => {
      setConnected(true);
      socket.emit("join-room", { roomId, userName });
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("room-state", ({ files: serverFiles, activeFileId: serverActiveId, messages: serverMsgs, users: roomUsers }) => {
      isRemoteUpdateRef.current = true;
      if (Array.isArray(serverFiles) && serverFiles.length > 0) {
        setFiles(
          serverFiles.map((f) => ({
            ...f,
            originalContent: f.originalContent ?? f.content,
          }))
        );
        setActiveFileId(serverActiveId || serverFiles[0].id);
      }
      if (Array.isArray(serverMsgs)) {
        setChatMessages(serverMsgs);
      }
      setUsers(roomUsers || []);
      setTimeout(() => {
        isRemoteUpdateRef.current = false;
      }, 0);
    });

    socket.on("users-update", ({ users: roomUsers }) => {
      const list = roomUsers || [];
      setUsers(list);
      const activeIds = new Set(list.map((u) => u.id));
      let changed = false;
      for (const uid of remoteCursorsRef.current.keys()) {
        if (!activeIds.has(uid)) {
          remoteCursorsRef.current.delete(uid);
          changed = true;
        }
      }
      if (followingUserIdRef.current && !activeIds.has(followingUserIdRef.current)) {
        setFollowingUserId(null);
      }
      if (changed) renderRemoteCursors();
    });

    socket.on("cursor-update", (cursor) => {
      if (!cursor?.userId) return;
      remoteCursorsRef.current.set(cursor.userId, cursor);
      if (followingUserIdRef.current === cursor.userId) {
        if (cursor.fileId && cursor.fileId !== activeFileIdRef.current) {
          setActiveFileId(cursor.fileId);
        }
        editorRef.current?.revealPositionInCenterIfOutsideViewport({
          lineNumber: cursor.lineNumber,
          column: cursor.column,
        });
      }
      renderRemoteCursors();
    });

    socket.on("file-update", ({ fileId, content }) => {
      isRemoteUpdateRef.current = true;
      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, content } : f))
      );
      setTimeout(() => {
        isRemoteUpdateRef.current = false;
      }, 0);
    });

    socket.on("files-updated", ({ files: nextFiles, activeFileId: nextActiveId }) => {
      isRemoteUpdateRef.current = true;
      if (Array.isArray(nextFiles) && nextFiles.length > 0) {
        setFiles(nextFiles);
        setActiveFileId((curr) =>
          nextFiles.some((f) => f.id === curr) ? curr : nextActiveId || nextFiles[0].id
        );
      }
      setTimeout(() => {
        isRemoteUpdateRef.current = false;
      }, 0);
    });

    socket.on("chat-message", (msg) => {
      setChatMessages((prev) => [...prev, msg]);
      if (!showChatRef.current) {
        setUnreadChat((c) => c + 1);
      }
    });

    socket.on("run-output", ({ output: sharedOutput, ranBy }) => {
      setOutput(`[Ran by ${ranBy}]\n${sharedOutput}`);
    });

    return () => {
      if (cursorTimerRef.current) clearTimeout(cursorTimerRef.current);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomId]);

  function ensureCursorStyles(cursors) {
    if (!cursorStyleElRef.current) {
      const el = document.createElement("style");
      el.id = "collab-partner-cursors";
      document.head.appendChild(el);
      cursorStyleElRef.current = el;
    }
    const rules = [];
    for (const c of cursors) {
      const safeId = c.userId.replace(/[^a-zA-Z0-9_-]/g, "");
      const color = c.color || "#818cf8";
      const safeName = (c.userName || "Partner").replace(/"/g, '\\"');
      rules.push(
        `.partner-cur-${safeId} { border-left: 2px solid ${color}; margin-left: -1px; position: relative; }`,
        `.partner-cur-${safeId}::after { content: "${safeName}"; position: absolute; top: -16px; left: -1px; background: ${color}; color: #0f172a; font-size: 10px; font-weight: 700; padding: 0 4px; border-radius: 3px; white-space: nowrap; pointer-events: none; z-index: 20; }`,
        `.partner-sel-${safeId} { background: ${color}33; }`
      );
    }
    cursorStyleElRef.current.textContent = rules.join("\n");
  }

  function renderRemoteCursors() {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    if (!decorationsRef.current) {
      decorationsRef.current = editor.createDecorationsCollection();
    }

    const currentFileId = activeFileIdRef.current;
    const visible = Array.from(remoteCursorsRef.current.values()).filter(
      (c) => c.fileId === currentFileId
    );
    ensureCursorStyles(visible);

    const decorations = [];
    for (const c of visible) {
      const safeId = c.userId.replace(/[^a-zA-Z0-9_-]/g, "");
      decorations.push({
        range: new monaco.Range(c.lineNumber, c.column, c.lineNumber, c.column),
        options: {
          className: `partner-cur-${safeId}`,
          stickiness: monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
        },
      });
      const hasSelection =
        c.selectionStartLine !== c.selectionEndLine ||
        c.selectionStartColumn !== c.selectionEndColumn;
      if (hasSelection) {
        decorations.push({
          range: new monaco.Range(
            c.selectionStartLine,
            c.selectionStartColumn,
            c.selectionEndLine,
            c.selectionEndColumn
          ),
          options: {
            className: `partner-sel-${safeId}`,
          },
        });
      }
    }
    decorationsRef.current.set(decorations);
  }

  useEffect(() => {
    renderRemoteCursors();
  }, [activeFileId]);

  function emitCursorThrottled() {
    const editor = editorRef.current;
    const socket = socketRef.current;
    if (!editor || !socket || !roomId || isRemoteUpdateRef.current) return;

    const send = () => {
      lastCursorEmitRef.current = Date.now();
      const pos = editor.getPosition();
      const sel = editor.getSelection();
      if (!pos) return;
      socket.emit("cursor-change", {
        roomId,
        fileId: activeFileIdRef.current,
        lineNumber: pos.lineNumber,
        column: pos.column,
        selectionStartLine: sel ? sel.startLineNumber : pos.lineNumber,
        selectionStartColumn: sel ? sel.startColumn : pos.column,
        selectionEndLine: sel ? sel.endLineNumber : pos.lineNumber,
        selectionEndColumn: sel ? sel.endColumn : pos.column,
      });
    };

    const elapsed = Date.now() - lastCursorEmitRef.current;
    if (elapsed >= 80) {
      send();
    } else if (!cursorTimerRef.current) {
      cursorTimerRef.current = setTimeout(() => {
        cursorTimerRef.current = null;
        send();
      }, 80 - elapsed);
    }
  }

  useEffect(() => {
    if (!monacoRef.current || !aiEnabled) return;

    const monaco = monacoRef.current;
    let debounceTimer = null;
    let activeAbort = null;

    const provider = monaco.languages.registerInlineCompletionsProvider(
      ["javascript", "python", "java", "cpp", "html", "css"],
      {
        provideInlineCompletions: (model, position, _context, token) => {
          return new Promise((resolve) => {
            if (debounceTimer) clearTimeout(debounceTimer);
            if (activeAbort) activeAbort.abort();

            const { aiEnabled: enabled, selectedModel: activeModel, language: activeLang } =
              aiStateRef.current;
            if (!enabled) {
              resolve({ items: [] });
              return;
            }

            const delay = activeModel === "built-in-lite" ? 80 : 320;
            debounceTimer = setTimeout(async () => {
              if (token.isCancellationRequested) {
                resolve({ items: [] });
                return;
              }

              const prefix = model.getValueInRange({
                startLineNumber: 1,
                startColumn: 1,
                endLineNumber: position.lineNumber,
                endColumn: position.column,
              });
              const lastLine = model.getLineCount();
              const suffix = model.getValueInRange({
                startLineNumber: position.lineNumber,
                startColumn: position.column,
                endLineNumber: lastLine,
                endColumn: model.getLineMaxColumn(lastLine),
              });

              activeAbort = new AbortController();
              try {
                const res = await fetch(`${SERVER_URL}/api/ai/complete`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  signal: activeAbort.signal,
                  body: JSON.stringify({
                    model: activeModel,
                    language: activeLang,
                    prefix,
                    suffix,
                  }),
                });
                const data = await res.json();
                if (!data.completion) {
                  resolve({ items: [] });
                  return;
                }
                resolve({
                  items: [
                    {
                      insertText: data.completion,
                      range: new monaco.Range(
                        position.lineNumber,
                        position.column,
                        position.lineNumber,
                        position.column
                      ),
                    },
                  ],
                });
              } catch {
                resolve({ items: [] });
              }
            }, delay);
          });
        },
        freeInlineCompletions: () => {},
      }
    );

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (activeAbort) activeAbort.abort();
      provider.dispose();
    };
  }, [aiEnabled, language]);

  function handleEditorMount(editor, monaco) {
    editorRef.current = editor;
    monacoRef.current = monaco;
    decorationsRef.current = editor.createDecorationsCollection();
    editor.onDidChangeCursorSelection(() => {
      emitCursorThrottled();
    });
    renderRemoteCursors();
  }

  function handleInstallExtension(id) {
    setInstalledExtensions((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      localStorage.setItem("collab_installed_extensions", JSON.stringify(next));
      return next;
    });
  }

  function handleUninstallExtension(id) {
    setInstalledExtensions((prev) => {
      const next = prev.filter((item) => item !== id);
      localStorage.setItem("collab_installed_extensions", JSON.stringify(next));
      return next;
    });
  }

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    const model = editor.getModel();
    if (!model) return;

    if (!installedExtensions.includes("eslint")) {
      monaco.editor.setModelMarkers(model, "collab-eslint", []);
      return;
    }

    const markers = [];
    const lines = code.split("\n");
    lines.forEach((line, idx) => {
      const lineNum = idx + 1;
      if (/\beval\s*\(/.test(line)) {
        markers.push({
          severity: monaco.MarkerSeverity.Error,
          message: "ESLint: Avoid using eval() for security reasons.",
          startLineNumber: lineNum,
          startColumn: 1,
          endLineNumber: lineNum,
          endColumn: line.length + 1,
        });
      }
      if (language === "javascript" && /\bvar\s+/.test(line)) {
        markers.push({
          severity: monaco.MarkerSeverity.Warning,
          message: "ESLint: Unexpected var, use let or const instead.",
          startLineNumber: lineNum,
          startColumn: 1,
          endLineNumber: lineNum,
          endColumn: line.length + 1,
        });
      }
      if (language === "javascript" && /[^=!]==[^=]/.test(line)) {
        markers.push({
          severity: monaco.MarkerSeverity.Warning,
          message: "ESLint: Expected '===' instead of '=='.",
          startLineNumber: lineNum,
          startColumn: 1,
          endLineNumber: lineNum,
          endColumn: line.length + 1,
        });
      }
    });

    monaco.editor.setModelMarkers(model, "collab-eslint", markers);
  }, [code, language, installedExtensions]);

  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco || !installedExtensions.includes("snippets")) return;

    const disposable = monaco.languages.registerCompletionItemProvider(
      ["javascript", "python"],
      {
        provideCompletionItems: (model, position) => {
          const word = model.getWordUntilPosition(position);
          const range = {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: word.startColumn,
            endColumn: word.endColumn,
          };
          return {
            suggestions: [
              {
                label: "clg",
                kind: monaco.languages.CompletionItemKind.Snippet,
                insertText: 'console.log(${1:"value"});',
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                documentation: "Console log snippet",
                range,
              },
              {
                label: "tryc",
                kind: monaco.languages.CompletionItemKind.Snippet,
                insertText: "try {\n  $1\n} catch (err) {\n  console.error(err);\n}",
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                documentation: "Try/Catch block",
                range,
              },
              {
                label: "pymain",
                kind: monaco.languages.CompletionItemKind.Snippet,
                insertText: 'if __name__ == "__main__":\n    ${1:main()}',
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                documentation: "Python main entrypoint",
                range,
              },
            ],
          };
        },
      }
    );

    return () => disposable.dispose();
  }, [installedExtensions]);

  function handlePrettierFormat() {
    const editor = editorRef.current;
    if (editor) {
      editor.getAction("editor.action.formatDocument")?.run();
    }
    const cleaned = code
      .split("\n")
      .map((l) => l.replace(/\s+$/, ""))
      .join("\n");
    if (cleaned !== code) {
      handleCodeChange(cleaned);
    }
  }

  async function handleCodeRabbitReview() {
    setIsReviewing(true);
    setOutput("🐇 CodeRabbit is reviewing your code...");
    try {
      const res = await fetch(`${SERVER_URL}/api/extensions/coderabbit-review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: aiEnabled ? selectedModel : "built-in-lite",
          language,
          code,
        }),
      });
      const data = await res.json();
      const lines = [`🐇 CodeRabbit Review (${data.checkedLines || 0} lines checked):`];
      if (data.findings && data.findings.length > 0) {
        data.findings.forEach((f) => {
          lines.push(`• [${f.severity.toUpperCase()}] Line ${f.line}: ${f.message}`);
        });
      } else {
        lines.push("✓ No static issues found.");
      }
      if (data.aiSummary) {
        lines.push("", "AI Review Notes:", data.aiSummary);
      }
      setOutput(lines.join("\n"));
    } catch {
      setOutput("Could not run CodeRabbit review. Check backend server.");
    } finally {
      setIsReviewing(false);
    }
  }

  function handleToggleAi() {
    const next = !aiEnabled;
    setAiEnabled(next);
    localStorage.setItem("collab_ai_enabled", String(next));
    if (!next) {
      setShowAgent(false);
    }
  }

  function syncFilesToRoom(nextFiles, nextActiveId) {
    setFiles(nextFiles);
    setActiveFileId(nextActiveId);
    if (socketRef.current && roomId) {
      socketRef.current.emit("files-sync", {
        roomId,
        files: nextFiles,
        activeFileId: nextActiveId,
      });
    }
  }

  function handleCodeChange(value) {
    const nextContent = value ?? "";
    const isAuto = activeFile?.languageMode !== "manual";
    const detected = isAuto ? detectCodeLanguage(nextContent) : null;
    const nextLang = detected || language;
    const langChanged = Boolean(detected && detected !== language);

    setFiles((prev) =>
      prev.map((f) => {
        if (f.id !== activeFileId) return f;
        if (langChanged) {
          const baseName = (f.name || "main").split(".")[0];
          const nextExt = LANG_TO_EXT[nextLang] || "txt";
          return { ...f, content: nextContent, language: nextLang, name: `${baseName}.${nextExt}` };
        }
        return { ...f, content: nextContent };
      })
    );

    if (!isRemoteUpdateRef.current && socketRef.current && roomId) {
      if (langChanged) {
        const updatedFiles = files.map((f) => {
          if (f.id !== activeFileId) return f;
          const baseName = (f.name || "main").split(".")[0];
          const nextExt = LANG_TO_EXT[nextLang] || "txt";
          return { ...f, content: nextContent, language: nextLang, name: `${baseName}.${nextExt}` };
        });
        socketRef.current.emit("files-sync", {
          roomId,
          files: updatedFiles,
          activeFileId,
        });
      } else {
        socketRef.current.emit("file-change", {
          roomId,
          fileId: activeFileId,
          content: nextContent,
        });
      }
    }
  }

  function handleLanguageChange(e) {
    const selectedValue = e.target.value;

    if (selectedValue === "auto") {
      const detected = detectCodeLanguage(code) || language;
      const nextExt = LANG_TO_EXT[detected] || "txt";
      const baseName = (activeFile?.name || "main").split(".")[0];
      const nextFiles = files.map((f) =>
        f.id === activeFileId
          ? { ...f, languageMode: "auto", language: detected, name: `${baseName}.${nextExt}` }
          : f
      );
      syncFilesToRoom(nextFiles, activeFileId);
      return;
    }

    const ext = LANG_TO_EXT[selectedValue] || "txt";
    const baseName = (activeFile?.name || "main").split(".")[0];
    const isDefaultTemplate = Object.values(LANGUAGE_TEMPLATES).includes(code.trim()) || !code.trim();
    const nextContent = isDefaultTemplate ? (LANGUAGE_TEMPLATES[selectedValue] || "") : code;

    const nextFiles = files.map((f) =>
      f.id === activeFileId
        ? {
            ...f,
            languageMode: "manual",
            language: selectedValue,
            name: `${baseName}.${ext}`,
            content: nextContent,
          }
        : f
    );
    setOutput("Click Run Code to see output here...");
    syncFilesToRoom(nextFiles, activeFileId);
  }

  function handleAddTab() {
    const defaultName = `file${files.length + 1}.${LANG_TO_EXT[language] || "js"}`;
    const entered = window.prompt("New file name (e.g. index.html, style.css, app.py):", defaultName);
    if (!entered || !entered.trim()) return;
    const cleanName = entered.trim();
    const detectedLang = detectLanguage(cleanName);
    const newFile = {
      id: `file-${Date.now()}`,
      name: cleanName,
      language: detectedLang,
      languageMode: "auto",
      content: LANGUAGE_TEMPLATES[detectedLang] || "",
      originalContent: LANGUAGE_TEMPLATES[detectedLang] || "",
    };
    syncFilesToRoom([...files, newFile], newFile.id);
  }

  function handleCloseTab(e, id) {
    e.stopPropagation();
    if (files.length <= 1) return;
    const nextFiles = files.filter((f) => f.id !== id);
    const nextActive = activeFileId === id ? nextFiles[0].id : activeFileId;
    syncFilesToRoom(nextFiles, nextActive);
  }

  async function handleOpenLocalFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const detectedLang = detectLanguage(file.name);
      const newFile = {
        id: `file-${Date.now()}`,
        name: file.name,
        language: detectedLang,
        languageMode: "auto",
        content,
        originalContent: content,
      };
      syncFilesToRoom([...files, newFile], newFile.id);
    } finally {
      e.target.value = "";
    }
  }

  function handleDownloadFile() {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = activeFile.name || "code.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleExportZip() {
    if (!files.length) return;
    const blob = createZipBlob(files);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `openpane-room-${roomId || "project"}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleSendChat(text) {
    if (socketRef.current && roomId) {
      socketRef.current.emit("chat-message", { roomId, text });
    }
  }

  async function handleRunCode() {
    if (language === "html" || language === "css") {
      setShowPreview(true);
      setOutput("Opened Live Web Preview for HTML/CSS.");
      return;
    }

    setIsRunning(true);
    setOutput("Running code...");

    try {
      const response = await fetch(`${SERVER_URL}/api/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          code,
          roomId,
          userName: getUserName(),
        }),
      });

      const data = await response.json();
      setOutput(data.output || data.error || "No output");
    } catch {
      setOutput("Could not reach the execution server. Make sure the backend server is running on port 5000.");
    } finally {
      setIsRunning(false);
    }
  }

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this share link for your partner:", window.location.href);
    }
  }

  async function handleAskAgent(customPrompt) {
    const text = (typeof customPrompt === "string" ? customPrompt : agentPrompt).trim();
    if (!text || agentBusy || !aiEnabled) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    if (typeof customPrompt !== "string") setAgentPrompt("");
    setAgentBusy(true);

    try {
      const res = await fetch(`${SERVER_URL}/api/ai/agent`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          language,
          code,
          prompt: text,
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply || data.error || "Done.",
          suggestedCode: data.suggestedCode || null,
          engine: data.engine || selectedModel,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Could not reach the AI server.",
          suggestedCode: null,
          engine: "error",
        },
      ]);
    } finally {
      setAgentBusy(false);
    }
  }

  function handleUndo() {
    const editor = editorRef.current;
    if (editor) {
      editor.focus();
      editor.trigger("toolbar", "undo", null);
    }
  }

  function handleRevert() {
    if (!activeFile) return;
    const baseline = activeFile.originalContent ?? "";
    if (activeFile.content === baseline) {
      setOutput("Nothing to revert — file matches its initial state.");
      return;
    }
    if (!window.confirm(`Revert "${activeFile.name}" back to its initial content?`)) {
      return;
    }
    handleCodeChange(baseline);
    setOutput(`Reverted "${activeFile.name}" to its initial state.`);
  }

  function applySuggestedCode(nextCode) {
    if (!nextCode) return;
    handleCodeChange(nextCode);
  }

  return (
    <div style={styles.page}>
      <div style={styles.toolbar}>
        <div style={styles.leftGroup}>
          <button onClick={() => navigate("/")} style={styles.homeButton} title="Back to Home">
            {'</>'} Home
          </button>

          <span style={styles.roomBadge}>
            <span
              style={{
                ...styles.statusDot,
                background: connected ? "#34d399" : "#f87171",
              }}
            />
            Room: <strong>{roomId || "..."}</strong>
          </span>

          <select
            value={activeFile?.languageMode === "manual" ? language : "auto"}
            onChange={handleLanguageChange}
            style={styles.select}
            title="Auto Detect language from code, or select manually"
          >
            <option value="auto">Auto Detect ({language})</option>
            <option value="javascript">JavaScript</option>
            <option value="python">Python</option>
            <option value="java">Java</option>
            <option value="cpp">C++</option>
            <option value="html">HTML</option>
            <option value="css">CSS</option>
          </select>

          <select value={theme} onChange={(e) => setTheme(e.target.value)} style={styles.select}>
            <option value="vs-dark">Dark</option>
            <option value="light">Light</option>
          </select>

          <button onClick={handleRunCode} disabled={isRunning} style={styles.runButton}>
            {isRunning ? "Running..." : "▶ Run"}
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            style={styles.fileButton}
            title="Import a code file from your computer"
          >
            📂 Open
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".js,.jsx,.mjs,.ts,.py,.java,.cpp,.cc,.c,.h,.html,.htm,.css,.txt,.json,.md"
            onChange={handleOpenLocalFile}
            style={{ display: "none" }}
          />

          <button
            onClick={handleUndo}
            style={styles.fileButton}
            title="Undo last edit (Ctrl+Z)"
          >
            ↩ Undo
          </button>

          <button
            onClick={handleRevert}
            style={styles.fileButton}
            title="Revert active file back to its initial content"
          >
            ⟲ Revert
          </button>

          <button
            onClick={handleDownloadFile}
            style={styles.fileButton}
            title="Download active file"
          >
            ⬇ Download
          </button>

          <button
            onClick={handleExportZip}
            style={styles.fileButton}
            title="Export all room tabs as a .zip file"
          >
            📦 Export ZIP
          </button>

          <button
            onClick={() => setShowPreview((v) => !v)}
            style={{
              ...styles.fileButton,
              background: showPreview ? "#0284c7" : "#1f2937",
              borderColor: showPreview ? "#38bdf8" : "#374151",
            }}
            title="Toggle Live HTML/CSS/JS Web Preview"
          >
            🌐 Preview
          </button>

          <button
            onClick={handleToggleAi}
            style={{
              ...styles.aiToggleButton,
              background: aiEnabled ? "rgba(139,92,246,0.22)" : "#1f2937",
              borderColor: aiEnabled ? "#8b5cf6" : "#374151",
              color: aiEnabled ? "#ddd6fe" : "#9ca3af",
            }}
            title="Turn AI inline assistance and agent on or off"
          >
            {aiEnabled ? "✨ AI: ON" : "AI: OFF"}
          </button>

          {aiEnabled && (
            <>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                style={styles.select}
                title="Choose local AI model"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.available ? "● " : "○ "}
                    {m.label}
                  </option>
                ))}
              </select>

              <button
                onClick={() => {
                  setShowAgent((v) => !v);
                  setShowExtensions(false);
                  setShowChat(false);
                }}
                style={{
                  ...styles.agentButton,
                  background: showAgent ? "#6366f1" : "#1f2937",
                }}
              >
                {showAgent ? "Close Agent" : "🤖 AI Agent"}
              </button>
            </>
          )}

          <button
            onClick={() => {
              setShowExtensions((v) => !v);
              setShowAgent(false);
              setShowChat(false);
            }}
            style={{
              ...styles.extButton,
              background: showExtensions ? "#2563eb" : "#1f2937",
            }}
            title="Browse & download verified VS Code-style extensions"
          >
            🧩 Extensions{installedExtensions.length > 0 ? ` (${installedExtensions.length})` : ""}
          </button>

          <button
            onClick={() => {
              setShowChat((v) => {
                if (!v) setUnreadChat(0);
                return !v;
              });
              setShowAgent(false);
              setShowExtensions(false);
            }}
            style={{
              ...styles.extButton,
              background: showChat ? "#4f46e5" : "#1f2937",
            }}
            title="Open Room Chat"
          >
            💬 Chat{unreadChat > 0 ? ` (${unreadChat})` : ""}
          </button>

          {installedExtensions.includes("prettier") && (
            <button onClick={handlePrettierFormat} style={styles.extActionBtn}>
              ✨ Format
            </button>
          )}

          {installedExtensions.includes("coderabbit") && (
            <button
              onClick={handleCodeRabbitReview}
              disabled={isReviewing}
              style={styles.extActionBtn}
            >
              {isReviewing ? "Reviewing..." : "🐇 Review"}
            </button>
          )}
        </div>

        <div style={styles.rightGroup}>
          <div style={styles.usersList}>
            {users.map((u) => {
              const isSelf = u.id === socketRef.current?.id;
              const isFollowing = followingUserId === u.id;
              return (
                <button
                  key={u.id}
                  onClick={() => {
                    if (isSelf) return;
                    setFollowingUserId((curr) => (curr === u.id ? null : u.id));
                  }}
                  style={{
                    ...styles.userPill,
                    borderColor: u.color || "#818cf8",
                    background: isFollowing ? `${u.color || "#818cf8"}33` : "rgba(255,255,255,0.05)",
                    cursor: isSelf ? "default" : "pointer",
                  }}
                  title={
                    isSelf
                      ? `${u.name} (You)`
                      : isFollowing
                      ? `Following ${u.name} (click to stop)`
                      : `Click to follow ${u.name}'s cursor`
                  }
                >
                  <span style={{ ...styles.userDot, background: u.color || "#818cf8" }} />
                  {u.name}
                  {isSelf ? " (You)" : isFollowing ? " 👁️" : ""}
                </button>
              );
            })}
          </div>

          <button onClick={handleCopyShareLink} style={styles.shareButton}>
            {copied ? "✓ Link Copied!" : "🔗 Copy Share Link"}
          </button>
        </div>
      </div>

      {/* Multi-File Tab Bar */}
      <div style={styles.tabBar}>
        {files.map((file) => {
          const isActive = file.id === activeFileId;
          return (
            <div
              key={file.id}
              onClick={() => setActiveFileId(file.id)}
              style={{
                ...styles.tab,
                background: isActive ? "#1e1e1e" : "#0f172a",
                color: isActive ? "#f8fafc" : "#94a3b8",
                borderBottom: isActive ? "2px solid #818cf8" : "2px solid transparent",
              }}
            >
              <span>{file.name}</span>
              {files.length > 1 && (
                <button
                  onClick={(e) => handleCloseTab(e, file.id)}
                  style={styles.tabClose}
                  title="Close tab"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        <button onClick={handleAddTab} style={styles.addTabBtn} title="New File">
          + New File
        </button>
      </div>

      <div style={styles.workspaceBody}>
        <div style={styles.editorWrapper}>
          <Editor
            height="62vh"
            language={language}
            value={code}
            theme={theme}
            onMount={handleEditorMount}
            onChange={handleCodeChange}
            options={{
              fontSize: 15,
              minimap: { enabled: false },
              wordWrap: "on",
              automaticLayout: true,
              scrollBeyondLastLine: false,
              inlineSuggest: { enabled: aiEnabled },
            }}
          />

          <div style={styles.console}>
            <div style={styles.consoleHeader}>Console Output</div>
            <pre style={styles.output}>{output}</pre>
          </div>
        </div>

        {showPreview && (
          <section style={styles.previewPane}>
            <div style={styles.previewHeader}>
              <span>🌐 Live Web Preview</span>
              <button
                onClick={() => setShowPreview(false)}
                style={styles.previewClose}
                title="Close Preview"
              >
                ✕
              </button>
            </div>
            <iframe
              title="Live Web Preview"
              srcDoc={previewDoc}
              sandbox="allow-scripts"
              style={styles.previewFrame}
            />
          </section>
        )}

        {aiEnabled && showAgent && (
          <aside style={styles.agentPanel}>
            <div style={styles.agentHeader}>
              <div>
                <div style={styles.agentTitle}>AI Coding Agent</div>
                <div style={styles.agentSub}>
                  {ollamaOnline ? "Ollama connected" : "Using Built-in Lite (Ollama optional)"}
                </div>
              </div>
              <span style={styles.modelTag}>{selectedModel}</span>
            </div>

            <div style={styles.quickChips}>
              {["Explain this code", "Add error handling", "Write Fibonacci", "Write Binary Search"].map(
                (chip) => (
                  <button
                    key={chip}
                    onClick={() => handleAskAgent(chip)}
                    disabled={agentBusy}
                    style={styles.chipBtn}
                  >
                    {chip}
                  </button>
                )
              )}
            </div>

            <div style={styles.chatList}>
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  style={{
                    ...styles.chatBubble,
                    alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
                    background: msg.role === "user" ? "#4f46e5" : "#1e293b",
                  }}
                >
                  <div style={styles.chatText}>{msg.text}</div>
                  {msg.suggestedCode && (
                    <div style={styles.codePreviewBox}>
                      <pre style={styles.codePreview}>{msg.suggestedCode}</pre>
                      <button
                        onClick={() => applySuggestedCode(msg.suggestedCode)}
                        style={styles.applyBtn}
                      >
                        Apply to Editor
                      </button>
                    </div>
                  )}
                </div>
              ))}
              {agentBusy && <div style={styles.thinking}>Generating with {selectedModel}...</div>}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskAgent();
              }}
              style={styles.agentForm}
            >
              <input
                type="text"
                value={agentPrompt}
                onChange={(e) => setAgentPrompt(e.target.value)}
                placeholder="Ask AI to write or fix code..."
                style={styles.agentInput}
              />
              <button type="submit" disabled={agentBusy} style={styles.sendBtn}>
                Send
              </button>
            </form>
          </aside>
        )}

        {showExtensions && (
          <ExtensionsDrawer
            installedIds={installedExtensions}
            onInstall={handleInstallExtension}
            onUninstall={handleUninstallExtension}
            onClose={() => setShowExtensions(false)}
          />
        )}

        {showChat && (
          <RoomChatDrawer
            messages={chatMessages}
            onSend={handleSendChat}
            onClose={() => setShowChat(false)}
          />
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    height: "100vh",
    display: "flex",
    flexDirection: "column",
    background: "#1e1e1e",
    color: "white",
  },
  toolbar: {
    minHeight: "52px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "8px",
    padding: "8px 14px",
    background: "#111827",
    borderBottom: "1px solid #1f2937",
  },
  leftGroup: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexWrap: "wrap",
  },
  rightGroup: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
  },
  homeButton: {
    padding: "7px 12px",
    borderRadius: "6px",
    border: "1px solid #374151",
    background: "#1f2937",
    color: "#e5e7eb",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  roomBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "6px 10px",
    borderRadius: "6px",
    background: "#1f2937",
    fontSize: "13px",
    color: "#cbd5e1",
  },
  statusDot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    display: "inline-block",
  },
  select: {
    padding: "7px 10px",
    borderRadius: "6px",
    border: "1px solid #374151",
    background: "#1f2937",
    color: "#f8fafc",
    fontSize: "13px",
  },
  runButton: {
    padding: "7px 13px",
    borderRadius: "6px",
    border: "none",
    background: "#10b981",
    color: "#022c22",
    cursor: "pointer",
    fontWeight: 700,
    fontSize: "13px",
  },
  fileButton: {
    padding: "7px 11px",
    borderRadius: "6px",
    border: "1px solid #374151",
    background: "#1f2937",
    color: "#e2e8f0",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "12px",
  },
  aiToggleButton: {
    padding: "7px 12px",
    borderRadius: "6px",
    border: "1px solid",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  agentButton: {
    padding: "7px 12px",
    borderRadius: "6px",
    border: "1px solid #4f46e5",
    color: "#eef2ff",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  extButton: {
    padding: "7px 12px",
    borderRadius: "6px",
    border: "1px solid #374151",
    color: "#e2e8f0",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  extActionBtn: {
    padding: "7px 11px",
    borderRadius: "6px",
    border: "1px solid #334155",
    background: "#0f172a",
    color: "#93c5fd",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "12px",
  },
  shareButton: {
    padding: "7px 14px",
    borderRadius: "6px",
    border: "none",
    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    color: "#ffffff",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  usersList: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    flexWrap: "wrap",
  },
  userPill: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    padding: "4px 10px",
    borderRadius: "999px",
    border: "1px solid",
    background: "rgba(255,255,255,0.05)",
    fontSize: "12px",
    color: "#e2e8f0",
  },
  userDot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
  },
  tabBar: {
    display: "flex",
    alignItems: "center",
    gap: "2px",
    background: "#0f172a",
    borderBottom: "1px solid #1e293b",
    padding: "0 10px",
    overflowX: "auto",
    minHeight: "36px",
  },
  tab: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "7px 12px",
    fontSize: "13px",
    cursor: "pointer",
    userSelect: "none",
    whiteSpace: "nowrap",
  },
  tabClose: {
    background: "transparent",
    border: "none",
    color: "#94a3b8",
    cursor: "pointer",
    fontSize: "14px",
    lineHeight: 1,
    padding: "0 2px",
  },
  addTabBtn: {
    marginLeft: "6px",
    padding: "4px 10px",
    borderRadius: "5px",
    border: "1px dashed #334155",
    background: "transparent",
    color: "#94a3b8",
    cursor: "pointer",
    fontSize: "12px",
    whiteSpace: "nowrap",
  },
  workspaceBody: {
    flex: 1,
    display: "flex",
    minHeight: 0,
  },
  editorWrapper: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
    minWidth: 0,
  },
  console: {
    flex: 1,
    minHeight: "120px",
    background: "#0f172a",
    borderTop: "1px solid #334155",
    overflowY: "auto",
  },
  consoleHeader: {
    padding: "8px 12px",
    background: "#020617",
    fontWeight: "bold",
    fontSize: "13px",
    borderBottom: "1px solid #334155",
  },
  output: {
    margin: 0,
    padding: "12px",
    whiteSpace: "pre-wrap",
    fontFamily: "monospace",
    fontSize: "14px",
  },
  previewPane: {
    width: "42%",
    minWidth: "280px",
    display: "flex",
    flexDirection: "column",
    borderLeft: "1px solid #334155",
    background: "#ffffff",
  },
  previewHeader: {
    padding: "8px 12px",
    background: "#0f172a",
    color: "#e2e8f0",
    fontSize: "13px",
    fontWeight: 700,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottom: "1px solid #334155",
  },
  previewClose: {
    background: "transparent",
    border: "none",
    color: "#94a3b8",
    cursor: "pointer",
    fontSize: "14px",
  },
  previewFrame: {
    flex: 1,
    width: "100%",
    border: "none",
    background: "#ffffff",
  },
  agentPanel: {
    width: "350px",
    maxWidth: "40vw",
    background: "#0b1120",
    borderLeft: "1px solid #1e293b",
    display: "flex",
    flexDirection: "column",
  },
  agentHeader: {
    padding: "12px 14px",
    borderBottom: "1px solid #1e293b",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
  },
  agentTitle: {
    fontWeight: 700,
    fontSize: "14px",
  },
  agentSub: {
    fontSize: "11px",
    color: "#94a3b8",
  },
  modelTag: {
    fontSize: "11px",
    padding: "3px 8px",
    borderRadius: "999px",
    background: "rgba(99,102,241,0.2)",
    color: "#a5b4fc",
    border: "1px solid rgba(99,102,241,0.4)",
  },
  quickChips: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    padding: "10px 12px",
    borderBottom: "1px solid #1e293b",
  },
  chipBtn: {
    fontSize: "11px",
    padding: "5px 9px",
    borderRadius: "999px",
    border: "1px solid #334155",
    background: "#1e293b",
    color: "#cbd5e1",
    cursor: "pointer",
  },
  chatList: {
    flex: 1,
    overflowY: "auto",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  chatBubble: {
    maxWidth: "92%",
    padding: "10px 12px",
    borderRadius: "10px",
    fontSize: "13px",
    lineHeight: 1.5,
  },
  chatText: {
    whiteSpace: "pre-wrap",
  },
  codePreviewBox: {
    marginTop: "8px",
    background: "#020617",
    borderRadius: "6px",
    padding: "8px",
    border: "1px solid #334155",
  },
  codePreview: {
    margin: 0,
    fontSize: "12px",
    fontFamily: "monospace",
    whiteSpace: "pre-wrap",
    overflowX: "auto",
    color: "#e2e8f0",
  },
  applyBtn: {
    marginTop: "8px",
    padding: "5px 10px",
    borderRadius: "5px",
    border: "none",
    background: "#10b981",
    color: "#022c22",
    fontWeight: 700,
    fontSize: "12px",
    cursor: "pointer",
  },
  thinking: {
    fontSize: "12px",
    color: "#94a3b8",
    fontStyle: "italic",
  },
  agentForm: {
    display: "flex",
    gap: "8px",
    padding: "10px 12px",
    borderTop: "1px solid #1e293b",
  },
  agentInput: {
    flex: 1,
    padding: "8px 10px",
    borderRadius: "6px",
    border: "1px solid #334155",
    background: "#1e293b",
    color: "#f8fafc",
    fontSize: "13px",
    outline: "none",
  },
  sendBtn: {
    padding: "8px 14px",
    borderRadius: "6px",
    border: "none",
    background: "#6366f1",
    color: "white",
    fontWeight: 600,
    fontSize: "13px",
    cursor: "pointer",
  },
};
