import { useEffect, useState } from 'react';
import { Share2, X } from 'lucide-react';
import { createPost } from '../lib/apiClient';
import { loadSavedNickname, saveNickname, savePostManagePassword } from '../lib/storage';
import type { LocalMenuRecord } from '../lib/types';

interface ShareToBoardModalProps {
  record: LocalMenuRecord;
  onClose: () => void;
  onSuccess: (postId: string) => void;
}

const SUGGESTED_TAGS = ['快速', '便當', '省錢', '高蛋白', '學生', '電鍋料理'];

export function ShareToBoardModal({ record, onClose, onSuccess }: ShareToBoardModalProps) {
  const [title, setTitle] = useState(record.title);
  const [nickname, setNickname] = useState(() => loadSavedNickname());
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');
  const [promptPublic, setPromptPublic] = useState(true);
  const [managePassword, setManagePassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleAddCustomTag = () => {
    const t = customTag.trim();
    if (t && !tags.includes(t) && tags.length < 8) {
      setTags((prev) => [...prev, t]);
      setCustomTag('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!nickname.trim()) {
      setError('請填寫你的暱稱');
      return;
    }
    if (!title.trim()) {
      setError('請填寫貼文標題');
      return;
    }
    if (managePassword.length < 4) {
      setError('請設定至少 4 個字元的管理密碼（日後修改或刪除貼文用）');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createPost({
        nickname: nickname.trim(),
        title: title.trim(),
        description: description.trim(),
        tags,
        promptPublic,
        managePassword,
        content: record.data,
      });
      saveNickname(nickname);
      savePostManagePassword(res.id, managePassword);
      onSuccess(res.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : '分享失敗，請稍後再試');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="分享至菜單佈告欄"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="modal-panel stack-md" onSubmit={handleSubmit}>
        <div className="row-between">
          <div className="row-wrap">
            <Share2 size={20} color="var(--primary)" />
            <h3 style={{ fontSize: '1.15rem' }}>分享到「菜單分享佈告欄」</h3>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="關閉">
            <X size={16} />
          </button>
        </div>

        <p className="help-text" style={{ margin: 0 }}>
          分享後將以「第 1 天、第 2 天……」呈現，不會公開你的實際日期。
        </p>

        <div>
          <label className="label" htmlFor="share-title">貼文標題 *</label>
          <input
            id="share-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
          />
        </div>

        <div>
          <label className="label" htmlFor="share-nickname">顯示暱稱 *</label>
          <input
            id="share-nickname"
            className="input"
            placeholder="例如：阿綠小廚"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={30}
          />
        </div>

        <div>
          <label className="label" htmlFor="share-desc">心得說明（選填）</label>
          <textarea
            id="share-desc"
            className="textarea"
            rows={3}
            placeholder="分享這份菜單的特色、備料技巧或推薦原因…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
          />
        </div>

        <div>
          <span className="label">標籤（最多 8 個）</span>
          <div className="pill-group" style={{ marginBottom: '0.45rem' }}>
            {SUGGESTED_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                className={`pill ${tags.includes(t) ? 'selected' : ''}`}
                onClick={() => toggleTag(t)}
              >
                #{t}
              </button>
            ))}
          </div>
          <div className="row-wrap">
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="自訂標籤"
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
            />
            <button type="button" className="btn btn-sm" onClick={handleAddCustomTag}>
              新增標籤
            </button>
          </div>
        </div>

        <label className="row-wrap" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={promptPublic}
            onChange={(e) => setPromptPublic(e.target.checked)}
          />
          <span>公開我當初給 AI 的提示詞（方便其他素友參考）</span>
        </label>

        <div>
          <label className="label" htmlFor="share-password">管理密碼 *（至少 4 碼，用於日後編輯／刪文）</label>
          <input
            id="share-password"
            type="password"
            className="input"
            placeholder="本機也會幫您暫存此密碼"
            value={managePassword}
            onChange={(e) => setManagePassword(e.target.value)}
          />
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? '發布中…' : '確認發布到佈告欄'}
          </button>
        </div>
      </form>
    </div>
  );
}
