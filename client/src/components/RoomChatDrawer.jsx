import { useEffect, useRef, useState } from "react";

export default function RoomChatDrawer({ messages, onSend, onClose }) {
  const [text, setText] = useState("");
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText("");
  }

  return (
    <aside style={styles.drawer}>
      <div style={styles.header}>
        <div>
          <div style={styles.title}>ROOM CHAT</div>
          <div style={styles.subtitle}>Real-time messages with your partner</div>
        </div>
        <button onClick={onClose} style={styles.closeBtn} title="Close Chat">
          ✕
        </button>
      </div>

      <div style={styles.messages}>
        {messages.length === 0 && (
          <div style={styles.empty}>No messages yet. Say hi to your partner!</div>
        )}
        {messages.map((m) => (
          <div key={m.id} style={styles.msgCard}>
            <div style={styles.msgMeta}>
              <span style={styles.sender}>
                <span style={{ ...styles.dot, background: m.color || "#818cf8" }} />
                {m.senderName}
              </span>
              <span style={styles.time}>{m.time}</span>
            </div>
            <div style={styles.msgText}>{m.text}</div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSubmit} style={styles.form}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message room..."
          style={styles.input}
          maxLength={500}
        />
        <button type="submit" style={styles.sendBtn}>
          Send
        </button>
      </form>
    </aside>
  );
}

const styles = {
  drawer: {
    width: "330px",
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
  messages: {
    flex: 1,
    overflowY: "auto",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  empty: {
    fontSize: "12px",
    color: "#64748b",
    textAlign: "center",
    marginTop: "24px",
  },
  msgCard: {
    background: "#111827",
    border: "1px solid #1f2937",
    borderRadius: "8px",
    padding: "8px 10px",
  },
  msgMeta: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "4px",
  },
  sender: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "12px",
    fontWeight: 600,
    color: "#e2e8f0",
  },
  dot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
  },
  time: {
    fontSize: "10px",
    color: "#64748b",
  },
  msgText: {
    fontSize: "13px",
    color: "#cbd5e1",
    whiteSpace: "pre-wrap",
    wordBreak: "break-word",
  },
  form: {
    display: "flex",
    gap: "8px",
    padding: "10px 12px",
    borderTop: "1px solid #1e293b",
  },
  input: {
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
