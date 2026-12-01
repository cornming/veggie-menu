import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarPlus, Lock } from 'lucide-react';
import { DayCard } from '../components/DayCard';
import { fetchPrivateLink } from '../lib/apiClient';
import { DIET_RULES } from '../lib/dietRules';
import {
  createLocalMenuRecord,
  getLocalTodayIso,
  loadMenus,
  saveMenus,
  setActiveMenuId,
} from '../lib/storage';
import type { MenuData } from '../lib/types';

export function PrivateLinkPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const [content, setContent] = useState<MenuData | null>(null);
  const [createdAt, setCreatedAt] = useState('');
  const [applyDate, setApplyDate] = useState(() => getLocalTodayIso());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetchPrivateLink(id);
        if (!active) return;
        setContent(res.content);
        setCreatedAt(res.created_at);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : '無法讀取私人連結');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleImport = () => {
    if (!content) return;
    const title = `${DIET_RULES[content.settings.dietType]?.label ?? '素食'} ${content.days.length} 天菜單`;
    const rec = createLocalMenuRecord(title, applyDate, content);
    saveMenus([rec, ...loadMenus()]);
    setActiveMenuId(rec.id);
    navigate('/');
  };

  if (loading) return <div className="card">載入私人菜單中…</div>;
  if (!content) {
    return (
      <div className="card stack-sm">
        <div className="alert alert-danger">{error || '找不到此私人連結'}</div>
        <Link to="/" className="btn btn-sm" style={{ width: 'fit-content' }}>
          <ArrowLeft size={14} /> 回到首頁
        </Link>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <div className="row-between">
          <div className="row-wrap">
            <Lock size={18} color="var(--primary)" />
            <h1 style={{ fontSize: '1.3rem' }}>私人分享菜單（唯讀）</h1>
          </div>
          {createdAt && (
            <span className="help-text">
              建立於 {new Date(createdAt).toLocaleDateString('zh-TW')}
            </span>
          )}
        </div>

        <div className="row-wrap">
          <span className="badge">{DIET_RULES[content.settings.dietType]?.label}</span>
          <span className="badge badge-accent">{content.days.length} 天</span>
          <span className="ingredient-chip">{content.settings.servings} 人份</span>
        </div>

        <div className="card-soft row-wrap">
          <label className="row-wrap" style={{ fontSize: '0.88rem' }}>
            <span>匯入起始日期：</span>
            <input
              type="date"
              className="input"
              style={{ width: 'auto', padding: '0.3rem 0.5rem' }}
              value={applyDate}
              onChange={(e) => setApplyDate(e.target.value)}
            />
          </label>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleImport}>
            <CalendarPlus size={15} /> 匯入到我的本機菜單
          </button>
        </div>
      </section>

      {content.summary && (
        <div className="card">
          <strong style={{ color: 'var(--primary)' }}>菜單總結建議：</strong>
          <p style={{ margin: '0.35rem 0 0' }}>{content.summary}</p>
        </div>
      )}

      <div className="days-grid">
        {content.days.map((day) => (
          <DayCard
            key={day.dayIndex}
            day={day}
            dietType={content.settings.dietType}
            avoidList={content.settings.avoid}
            showDate={false}
            readOnly
          />
        ))}
      </div>
    </div>
  );
}
