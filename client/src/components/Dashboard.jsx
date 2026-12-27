import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function getStoredName() {
  const existing = localStorage.getItem('collab_user_name');
  if (existing) return existing;
  const generated = `Guest-${Math.floor(1000 + Math.random() * 9000)}`;
  localStorage.setItem('collab_user_name', generated);
  return generated;
}

function extractRoomId(input) {
  const trimmed = input.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const queryRoom = url.searchParams.get('room');
      if (queryRoom) return queryRoom.trim();
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts[0] === 'room' && parts[1]) return parts[1].trim();
    }
  } catch {
    // Fall through and treat as plain room ID
  }
  return trimmed;
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [userName, setUserName] = useState(getStoredName);
  const [roomIdInput, setRoomIdInput] = useState('');
  const [joinError, setJoinError] = useState('');

  function handleNameChange(e) {
    const val = e.target.value;
    setUserName(val);
    localStorage.setItem('collab_user_name', val);
  }

  function handleCreateRoom() {
    const roomId = Math.random().toString(36).substring(2, 10).toUpperCase();
    navigate(`/code-editor?room=${roomId}`);
  }

  function handleJoinRoom(e) {
    e.preventDefault();
    const id = extractRoomId(roomIdInput);
    if (!id) {
      setJoinError('Please enter a room ID or paste a share link.');
      return;
    }
    navigate(`/code-editor?room=${encodeURIComponent(id)}`);
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.logoIcon}>{'</>'}</span>
          <span style={styles.logoText}>OpenPane</span>
        </div>
        <div style={styles.headerRight}>
          <label htmlFor="guest-name-input" style={styles.nameLabel}>
            Your Name:
          </label>
          <input
            id="guest-name-input"
            type="text"
            value={userName}
            onChange={handleNameChange}
            placeholder="Guest name"
            maxLength={24}
            style={styles.nameInput}
          />
        </div>
      </header>

      <section style={styles.hero}>
        <h1 style={styles.heroTitle}>
          Code together,{' '}
          <span style={styles.heroAccent}>in real time.</span>
        </h1>
        <p style={styles.heroSub}>
          No login required. Create a room and share the URL with your partner to start coding together immediately.
        </p>
      </section>

      <main style={styles.cards}>
        <div style={styles.card}>
          <div style={styles.cardIcon}>🚀</div>
          <h2 style={styles.cardTitle}>Create a Room</h2>
          <p style={styles.cardDesc}>
            Start a new collaborative session and invite your partner with a shareable URL.
          </p>
          <button
            id="dashboard-create-room"
            style={styles.btnPrimary}
            onClick={handleCreateRoom}
          >
            Create Room
          </button>
        </div>

        <div style={styles.card}>
          <div style={styles.cardIcon}>🔗</div>
          <h2 style={styles.cardTitle}>Join a Room</h2>
          <p style={styles.cardDesc}>
            Have a room ID or share link? Paste it below to jump right in.
          </p>
          <form onSubmit={handleJoinRoom} style={styles.joinForm} noValidate>
            <input
              id="dashboard-room-id"
              style={styles.joinInput}
              type="text"
              placeholder="Paste room ID or share URL…"
              value={roomIdInput}
              onChange={(e) => {
                setRoomIdInput(e.target.value);
                setJoinError('');
              }}
              autoComplete="off"
              maxLength={200}
            />
            {joinError && <p style={styles.joinError}>{joinError}</p>}
            <button
              id="dashboard-join-room"
              type="submit"
              style={styles.btnSecondary}
            >
              Join Room
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)',
    fontFamily: "'Inter', sans-serif",
    color: '#f1f5f9',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '18px 32px',
    borderBottom: '1px solid rgba(255,255,255,0.07)',
    background: 'rgba(255,255,255,0.03)',
    backdropFilter: 'blur(12px)',
    position: 'sticky',
    top: 0,
    zIndex: 100,
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: '10px' },
  logoIcon: { fontSize: '22px', color: '#818cf8', fontWeight: 700, fontFamily: 'monospace' },
  logoText: {
    fontSize: '18px',
    fontWeight: 700,
    background: 'linear-gradient(90deg, #818cf8, #c084fc)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  headerRight: { display: 'flex', alignItems: 'center', gap: '10px' },
  nameLabel: { fontSize: '13px', color: '#94a3b8' },
  nameInput: {
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.15)',
    borderRadius: '8px',
    padding: '8px 12px',
    fontSize: '13px',
    color: '#f1f5f9',
    outline: 'none',
    width: '150px',
  },
  hero: {
    textAlign: 'center',
    padding: '80px 24px 40px',
  },
  heroTitle: {
    fontSize: 'clamp(28px, 5vw, 48px)',
    fontWeight: 800,
    margin: '0 0 16px',
    lineHeight: 1.2,
  },
  heroAccent: {
    background: 'linear-gradient(90deg, #818cf8, #c084fc)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  heroSub: {
    fontSize: '16px',
    color: '#94a3b8',
    maxWidth: '520px',
    margin: '0 auto',
    lineHeight: 1.7,
  },
  cards: {
    display: 'flex',
    gap: '24px',
    justifyContent: 'center',
    flexWrap: 'wrap',
    padding: '40px 24px 80px',
  },
  card: {
    background: 'rgba(255,255,255,0.05)',
    backdropFilter: 'blur(20px)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '20px',
    padding: '36px 32px',
    width: '100%',
    maxWidth: '340px',
    boxShadow: '0 20px 50px rgba(0,0,0,0.4)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    textAlign: 'center',
  },
  cardIcon: { fontSize: '40px' },
  cardTitle: { fontSize: '20px', fontWeight: 700, margin: 0 },
  cardDesc: { fontSize: '14px', color: '#94a3b8', lineHeight: 1.6, margin: 0 },
  btnPrimary: {
    marginTop: '8px',
    padding: '13px 28px',
    borderRadius: '10px',
    border: 'none',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    color: '#fff',
    fontSize: '15px',
    fontWeight: 600,
    cursor: 'pointer',
    letterSpacing: '0.3px',
    width: '100%',
  },
  btnSecondary: {
    padding: '12px 28px',
    borderRadius: '10px',
    border: '1px solid rgba(99,102,241,0.5)',
    background: 'rgba(99,102,241,0.12)',
    color: '#818cf8',
    fontSize: '14px',
    fontWeight: 600,
    cursor: 'pointer',
    width: '100%',
  },
  joinForm: { width: '100%', display: 'flex', flexDirection: 'column', gap: '10px' },
  joinInput: {
    width: '100%',
    background: 'rgba(255,255,255,0.07)',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: '10px',
    padding: '12px 14px',
    fontSize: '14px',
    color: '#f1f5f9',
    outline: 'none',
    boxSizing: 'border-box',
  },
  joinError: {
    fontSize: '12px',
    color: '#fca5a5',
    margin: 0,
    textAlign: 'left',
  },
};
