import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { execFile } from 'child_process';
import fsSync from 'fs';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { getAiStatus, generateInlineCompletion, runAiAgent, runCodeReview } from './ai.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;

const DEFAULT_CODE = `console.log("Hello JavaScript");`;
const USER_COLORS = [
  '#818cf8',
  '#34d399',
  '#f472b6',
  '#fbbf24',
  '#38bdf8',
  '#a78bfa',
  '#fb7185',
];

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// roomId -> { files: Array<{id, name, language, content}>, activeFileId, messages: Array, users: Map, cleanupTimer }
const rooms = new Map();

function createDefaultFiles() {
  return [
    {
      id: 'file-1',
      name: 'main.js',
      language: 'javascript',
      content: DEFAULT_CODE,
    },
  ];
}

function getOrCreateRoom(roomId) {
  let room = rooms.get(roomId);
  if (!room) {
    const files = createDefaultFiles();
    room = {
      files,
      activeFileId: files[0].id,
      messages: [],
      users: new Map(),
      cleanupTimer: null,
    };
    rooms.set(roomId, room);
  }
  if (room.cleanupTimer) {
    clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }
  return room;
}

function serializeUsers(room) {
  return Array.from(room.users.values());
}

io.on('connection', (socket) => {
  socket.on('join-room', ({ roomId, userName }) => {
    if (!roomId) return;
    const normalizedRoomId = String(roomId).trim();
    const room = getOrCreateRoom(normalizedRoomId);

    socket.join(normalizedRoomId);

    const color = USER_COLORS[room.users.size % USER_COLORS.length];
    const cleanName = (userName || '').trim() || `Guest-${socket.id.slice(0, 4)}`;

    room.users.set(socket.id, {
      id: socket.id,
      name: cleanName,
      color,
    });

    socket.emit('room-state', {
      files: room.files,
      activeFileId: room.activeFileId,
      messages: room.messages,
      users: serializeUsers(room),
    });

    io.to(normalizedRoomId).emit('users-update', {
      users: serializeUsers(room),
    });
  });

  socket.on('file-change', ({ roomId, fileId, content }) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const target = room.files.find((f) => f.id === fileId);
    if (target) {
      target.content = content;
    }
    socket.to(roomId).emit('file-update', { fileId, content, senderId: socket.id });
  });

  socket.on('files-sync', ({ roomId, files, activeFileId }) => {
    const room = rooms.get(roomId);
    if (!room || !Array.isArray(files) || files.length === 0) return;
    room.files = files;
    if (activeFileId) room.activeFileId = activeFileId;
    socket.to(roomId).emit('files-updated', {
      files: room.files,
      activeFileId: room.activeFileId,
      senderId: socket.id,
    });
  });

  socket.on('chat-message', ({ roomId, text }) => {
    const room = rooms.get(roomId);
    if (!room || !text || !String(text).trim()) return;
    const sender = room.users.get(socket.id) || {
      name: 'Guest',
      color: '#818cf8',
    };
    const msg = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: socket.id,
      senderName: sender.name,
      color: sender.color,
      text: String(text).trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    room.messages.push(msg);
    if (room.messages.length > 100) {
      room.messages.shift();
    }
    io.to(roomId).emit('chat-message', msg);
  });

  socket.on('cursor-change', (payload) => {
    const roomId = payload?.roomId;
    if (!roomId) return;
    const room = rooms.get(roomId);
    if (!room) return;
    const sender = room.users.get(socket.id);
    if (!sender) return;

    socket.to(roomId).volatile.emit('cursor-update', {
      userId: socket.id,
      userName: sender.name,
      color: sender.color,
      fileId: payload.fileId,
      lineNumber: payload.lineNumber,
      column: payload.column,
      selectionStartLine: payload.selectionStartLine,
      selectionStartColumn: payload.selectionStartColumn,
      selectionEndLine: payload.selectionEndLine,
      selectionEndColumn: payload.selectionEndColumn,
    });
  });

  socket.on('disconnecting', () => {
    for (const roomId of socket.rooms) {
      if (roomId === socket.id) continue;
      const room = rooms.get(roomId);
      if (!room) continue;

      room.users.delete(socket.id);
      io.to(roomId).emit('users-update', {
        users: serializeUsers(room),
      });

      if (room.users.size === 0) {
        room.cleanupTimer = setTimeout(() => {
          rooms.delete(roomId);
        }, 5 * 60 * 1000);
      }
    }
  });
});

function runCommand(cmd, args, cwd) {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd, timeout: 5000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        if (err.code === 'ENOENT') {
          resolve({
            output: '',
            error: `Runtime "${cmd}" is not installed on this machine.`,
            exitCode: 1,
          });
          return;
        }
        if (err.killed) {
          resolve({
            output: stdout || '',
            error: 'Execution timed out (5s limit).',
            exitCode: 124,
          });
          return;
        }
        resolve({
          output: stdout || '',
          error: stderr || err.message,
          exitCode: typeof err.code === 'number' ? err.code : 1,
        });
        return;
      }
      resolve({
        output: stdout || '',
        error: stderr || '',
        exitCode: 0,
      });
    });
  });
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', activeRooms: rooms.size });
});

app.get('/api/ai/status', async (_req, res) => {
  const status = await getAiStatus();
  res.json(status);
});

app.post('/api/ai/complete', async (req, res) => {
  const { model, language, prefix, suffix } = req.body || {};
  if (typeof prefix !== 'string') {
    return res.status(400).json({ completion: '' });
  }
  const result = await generateInlineCompletion({ model, language, prefix, suffix });
  res.json(result);
});

app.post('/api/ai/agent', async (req, res) => {
  const { model, language, code, prompt } = req.body || {};
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'Prompt is required.' });
  }
  const result = await runAiAgent({
    model,
    language: language || 'javascript',
    code: typeof code === 'string' ? code : '',
    prompt,
  });
  res.json(result);
});

app.post('/api/extensions/coderabbit-review', async (req, res) => {
  const { model, language, code } = req.body || {};
  if (typeof code !== 'string') {
    return res.status(400).json({ error: 'Code is required.' });
  }
  const result = await runCodeReview({
    model,
    language: language || 'javascript',
    code,
  });
  res.json(result);
});

app.post('/api/run', async (req, res) => {
  const { language, code, roomId, userName } = req.body || {};
  if (typeof code !== 'string') {
    return res.status(400).json({ error: 'Code is required.' });
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'collab-run-'));
  let result;

  try {
    if (language === 'javascript') {
      const filePath = path.join(tmpDir, 'main.mjs');
      await fs.writeFile(filePath, code, 'utf8');
      result = await runCommand('node', [filePath], tmpDir);
    } else if (language === 'python') {
      const filePath = path.join(tmpDir, 'main.py');
      await fs.writeFile(filePath, code, 'utf8');
      result = await runCommand('python', [filePath], tmpDir);
    } else if (language === 'java') {
      const filePath = path.join(tmpDir, 'Main.java');
      await fs.writeFile(filePath, code, 'utf8');
      const compile = await runCommand('javac', [filePath], tmpDir);
      if (compile.exitCode !== 0) {
        result = compile;
      } else {
        result = await runCommand('java', ['-cp', tmpDir, 'Main'], tmpDir);
      }
    } else if (language === 'cpp') {
      const srcPath = path.join(tmpDir, 'main.cpp');
      const outPath = path.join(tmpDir, process.platform === 'win32' ? 'main.exe' : 'main');
      await fs.writeFile(srcPath, code, 'utf8');
      const compile = await runCommand('g++', [srcPath, '-o', outPath], tmpDir);
      if (compile.exitCode !== 0) {
        result = compile;
      } else {
        result = await runCommand(outPath, [], tmpDir);
      }
    } else {
      result = { output: '', error: `Unsupported language: ${language}`, exitCode: 1 };
    }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }

  const combined =
    [result.output, result.error].filter(Boolean).join('\n').trim() ||
    '(Program finished with no output)';

  if (roomId) {
    io.to(roomId).emit('run-output', {
      output: combined,
      ranBy: userName || 'Someone',
    });
  }

  res.json({
    output: combined,
    exitCode: result.exitCode,
  });
});

const clientDistPath = path.resolve(__dirname, '../client/dist');
if (fsSync.existsSync(path.join(clientDistPath, 'index.html'))) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`OpenPane server listening on http://localhost:${PORT}`);
});
