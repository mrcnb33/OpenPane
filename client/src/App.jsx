import { Routes, Route, Navigate } from 'react-router-dom';
import CodeEditor from './components/CodeEditor.jsx';
import Dashboard from './components/Dashboard.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/code-editor" element={<CodeEditor />} />
      <Route path="/room/:roomId" element={<CodeEditor />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
