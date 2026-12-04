import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout.jsx';
import { GamePage } from './pages/GamePage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { LeaderboardPage } from './pages/LeaderboardPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/play/:sceneSlug" element={<GamePage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/leaderboard/:sceneSlug" element={<LeaderboardPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
