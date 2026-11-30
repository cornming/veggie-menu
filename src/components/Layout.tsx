import { Link, NavLink } from 'react-router-dom';
import { BookOpen, Leaf, Moon, Refrigerator, Settings, Sun, UtensilsCrossed } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { loadTheme, saveTheme } from '../lib/storage';

export function Layout({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <Leaf size={22} color="var(--primary)" />
            <span>智能素食菜單</span>
          </Link>

          <nav className="nav-links" aria-label="主導覽">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <UtensilsCrossed size={16} />
              我的菜單
            </NavLink>
            <NavLink to="/fridge" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Refrigerator size={16} />
              冰箱清庫存
            </NavLink>
            <NavLink to="/board" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <BookOpen size={16} />
              菜單分享佈告欄
            </NavLink>
            <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Settings size={16} />
              AI 設定
            </NavLink>
          </nav>

          <button
            type="button"
            className="icon-btn no-print"
            onClick={toggleTheme}
            title={theme === 'light' ? '切換深色模式' : '切換亮色模式'}
            aria-label="切換深淺色模式"
          >
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </header>

      <main className="main-container">{children}</main>

      <nav className="mobile-bottom-nav no-print" aria-label="手機主導覽">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
          <UtensilsCrossed size={18} />
          <span>我的菜單</span>
        </NavLink>
        <NavLink to="/fridge" className={({ isActive }) => (isActive ? 'active' : '')}>
          <Refrigerator size={18} />
          <span>冰箱清庫存</span>
        </NavLink>
        <NavLink to="/board" className={({ isActive }) => (isActive ? 'active' : '')}>
          <BookOpen size={18} />
          <span>分享佈告欄</span>
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => (isActive ? 'active' : '')}>
          <Settings size={18} />
          <span>AI 設定</span>
        </NavLink>
      </nav>
    </div>
  );
}
