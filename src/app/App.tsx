import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { GamePage } from './pages/GamePage';
import { GamesPage } from './pages/GamesPage';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './pages/RoomPage';
import { StagePage } from './pages/StagePage';

/**
 * HashRouter keeps deep links working on GitHub Pages (a refresh never hits the server
 * with an unknown path). Routes:
 *   #/            home (open a table / sit at a table)
 *   #/oyunlar     game catalogue and recommender
 *   #/oyunlar/:id one game: rules, play time, settings
 *   #/m/:code     player screen
 *   #/m/:code/tv  Kıraathane TV (read-only stage screen)
 */
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/oyunlar" element={<GamesPage />} />
        <Route path="/oyunlar/:id" element={<GamePage />} />
        <Route path="/m/:code" element={<RoomPage />} />
        <Route path="/m/:code/tv" element={<StagePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
