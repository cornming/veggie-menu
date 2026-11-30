import { useState } from 'react';
import { Eye, EyeOff, ShieldAlert, Trash2 } from 'lucide-react';
import { adminAction, fetchAdminOverview, type AdminOverview } from '../lib/apiClient';

export function AdminPage() {
  const [password, setPassword] = useState('');
  const [authed, setAuthed] = useState(false);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadOverview = async (pwd: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAdminOverview(pwd);
      setOverview(data);
      setAuthed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : '驗證失敗');
      setAuthed(false);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    void loadOverview(password);
  };

  const handleAction = async (
    targetType: 'post' | 'comment',
    targetId: string,
    action: 'unhide' | 'hide' | 'delete',
  ) => {
    if (action === 'delete' && !window.confirm('確定要永久刪除此內容嗎？')) return;
    setError('');
    try {
      await adminAction(password, { targetType, targetId, action });
      await loadOverview(password);
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失敗');
    }
  };

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <div className="row-wrap">
          <ShieldAlert size={20} color="var(--primary)" />
          <h1 style={{ fontSize: '1.3rem' }}>管理員審核後台</h1>
        </div>

        {!authed ? (
          <form className="row-wrap" onSubmit={handleLogin}>
            <input
              type="password"
              className="input"
              style={{ maxWidth: '320px' }}
              placeholder="請輸入 Netlify ADMIN_PASSWORD"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '驗證中…' : '登入後台'}
            </button>
          </form>
        ) : (
          <div className="row-between">
            <span className="help-text">顯示所有曾被檢舉或已自動隱藏的貼文與留言。</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void loadOverview(password)}
            >
              重新整理
            </button>
          </div>
        )}

        {error && <div className="alert alert-danger">{error}</div>}
      </section>

      {authed && overview && (
        <>
          <section className="card stack-md">
            <h2 style={{ fontSize: '1.15rem' }}>被檢舉／隱藏的貼文（{overview.posts.length}）</h2>
            {overview.posts.length === 0 ? (
              <span className="help-text">目前沒有待處理的貼文。</span>
            ) : (
              <div className="stack-sm">
                {overview.posts.map((p) => (
                  <div key={p.id} className="card-soft row-between">
                    <div className="stack-sm" style={{ gap: '0.2rem' }}>
                      <div className="row-wrap">
                        <strong>{p.title}</strong>
                        <span className={`badge ${p.hidden ? 'badge-danger' : 'badge-warn'}`}>
                          {p.hidden ? '已隱藏' : '未隱藏'} · 檢舉 {p.report_count} 次
                        </span>
                      </div>
                      <span className="help-text">
                        分享者：{p.nickname} · {p.description || '無說明'}
                      </span>
                    </div>
                    <div className="row-wrap">
                      {p.hidden ? (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleAction('post', p.id, 'unhide')}
                        >
                          <Eye size={14} /> 取消隱藏
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleAction('post', p.id, 'hide')}
                        >
                          <EyeOff size={14} /> 隱藏
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleAction('post', p.id, 'delete')}
                      >
                        <Trash2 size={14} /> 永久刪除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card stack-md">
            <h2 style={{ fontSize: '1.15rem' }}>被檢舉／隱藏的留言（{overview.comments.length}）</h2>
            {overview.comments.length === 0 ? (
              <span className="help-text">目前沒有待處理的留言。</span>
            ) : (
              <div className="stack-sm">
                {overview.comments.map((c) => (
                  <div key={c.id} className="card-soft row-between">
                    <div className="stack-sm" style={{ gap: '0.2rem' }}>
                      <div className="row-wrap">
                        <strong>{c.nickname}</strong>
                        <span className={`badge ${c.hidden ? 'badge-danger' : 'badge-warn'}`}>
                          {c.hidden ? '已隱藏' : '未隱藏'} · 檢舉 {c.report_count} 次
                        </span>
                      </div>
                      <span>{c.body}</span>
                    </div>
                    <div className="row-wrap">
                      {c.hidden ? (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleAction('comment', c.id, 'unhide')}
                        >
                          <Eye size={14} /> 取消隱藏
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleAction('comment', c.id, 'hide')}
                        >
                          <EyeOff size={14} /> 隱藏
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleAction('comment', c.id, 'delete')}
                      >
                        <Trash2 size={14} /> 永久刪除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
