import { Suspense, lazy } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';

const FridgePage = lazy(() =>
  import('./pages/FridgePage').then((m) => ({ default: m.FridgePage })),
);
const BoardPage = lazy(() =>
  import('./pages/BoardPage').then((m) => ({ default: m.BoardPage })),
);
const BoardDetailPage = lazy(() =>
  import('./pages/BoardDetailPage').then((m) => ({ default: m.BoardDetailPage })),
);
const PrivateLinkPage = lazy(() =>
  import('./pages/PrivateLinkPage').then((m) => ({ default: m.PrivateLinkPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })),
);

function NotFoundPage() {
  return (
    <section className="card stack-md" style={{ maxWidth: '560px', margin: '1rem auto' }}>
      <h1 style={{ fontSize: '1.35rem' }}>找不到這個頁面（404）</h1>
      <p className="help-text" style={{ margin: 0 }}>
        您造訪的網址可能已變更或不存在，歡迎回到我的菜單或前往佈告欄逛逛。
      </p>
      <div className="row-wrap">
        <Link to="/" className="btn btn-primary btn-sm">
          回到我的菜單
        </Link>
        <Link to="/board" className="btn btn-sm">
          前往菜單分享佈告欄
        </Link>
      </div>
    </section>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <Layout>
        <Suspense fallback={<div className="card">載入頁面中…</div>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/fridge" element={<FridgePage />} />
            <Route path="/board" element={<BoardPage />} />
            <Route path="/board/:id" element={<BoardDetailPage />} />
            <Route path="/m/:id" element={<PrivateLinkPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </Layout>
    </ErrorBoundary>
  );
}
