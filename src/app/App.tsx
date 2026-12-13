import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './pages/RoomPage';
import { StagePage } from './pages/StagePage';

/**
 * HashRouter keeps deep links working on GitHub Pages (a refresh never hits the server
 * with an unknown path). Routes:
 *   #/            home (open a table / sit at a table)
 *   #/m/:code     player screen
 *   #/m/:code/tv  Kıraathane TV (read-only stage screen)
 */
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/m/:code" element={<RoomPage />} />
        <Route path="/m/:code/tv" element={<StagePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
