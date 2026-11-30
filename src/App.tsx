import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { FridgePage } from './pages/FridgePage';
import { BoardPage } from './pages/BoardPage';
import { BoardDetailPage } from './pages/BoardDetailPage';
import { PrivateLinkPage } from './pages/PrivateLinkPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminPage } from './pages/AdminPage';

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/fridge" element={<FridgePage />} />
        <Route path="/board" element={<BoardPage />} />
        <Route path="/board/:id" element={<BoardDetailPage />} />
        <Route path="/m/:id" element={<PrivateLinkPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </Layout>
  );
}
