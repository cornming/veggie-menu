import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  PlugZap,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  AI_PRESETS,
  fetchAvailableImageModels,
  fetchAvailableModels,
  groupModelOptions,
  isLikelyImageCapableModel,
  testAiConnection,
} from '../lib/aiClient';
import { loadAiConfig, saveAiConfig } from '../lib/storage';
import type { AiConfig } from '../lib/types';

const CUSTOM_MODEL_VALUE = '__custom__';

export function SettingsPage() {
  const [config, setConfig] = useState<AiConfig>(() => loadAiConfig());
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [fetchedImageModels, setFetchedImageModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsNotice, setModelsNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [customModelMode, setCustomModelMode] = useState(false);
  const [customImageModelMode, setCustomImageModelMode] = useState(false);
  const imageSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.location.hash === '#image-model') {
      imageSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const activePreset = AI_PRESETS.find((p) => p.id === config.presetId);

  const modelOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const id of fetchedModels) {
      map.set(id, id);
    }
    if (activePreset) {
      for (const m of activePreset.models) {
        if (!map.has(m.id)) {
          map.set(m.id, m.label);
        }
      }
    }
    const current = config.model.trim();
    if (current && !map.has(current)) {
      map.set(current, `${current}（目前設定）`);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [fetchedModels, activePreset, config.model]);

  const groupedModels = useMemo(
    () =>
      groupModelOptions(
        modelOptions,
        activePreset ? [activePreset.suggestedModel] : [],
      ),
    [modelOptions, activePreset],
  );

  const imageModelOptions = useMemo(() => {
    const map = new Map<string, string>();
    if (activePreset) {
      for (const m of activePreset.imageModels) {
        map.set(m.id, m.label);
      }
    }
    for (const id of fetchedImageModels) {
      if (!map.has(id)) {
        map.set(id, id);
      }
    }
    const currentImg = (config.imageModel ?? '').trim();
    if (currentImg && !map.has(currentImg)) {
      map.set(currentImg, `${currentImg}（目前設定）`);
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [fetchedImageModels, activePreset, config.imageModel]);

  const currentImageModel = (config.imageModel ?? '').trim();
  const imageModelSuspicious =
    Boolean(currentImageModel) && !isLikelyImageCapableModel(currentImageModel);

  const handleSelectPreset = (presetId: string) => {
    const preset = AI_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const next: AiConfig = {
      ...config,
      presetId: preset.id,
      baseUrl: preset.baseUrl,
      model: preset.suggestedModel,
      imageModel: preset.suggestedImageModel,
    };
    setConfig(next);
    saveAiConfig(next);
    setFetchedModels([]);
    setFetchedImageModels([]);
    setModelsNotice(null);
    setCustomModelMode(false);
    setCustomImageModelMode(false);
    setTestResult(null);
  };

  const handleLoadModels = async () => {
    setLoadingModels(true);
    setModelsNotice(null);
    try {
      const [list, imageList] = await Promise.all([
        fetchAvailableModels(config),
        fetchAvailableImageModels(config).catch(() => [] as string[]),
      ]);
      setFetchedModels(list);
      setFetchedImageModels(imageList);
      setCustomModelMode(false);
      let nextConfig = config;
      let changed = false;
      if (!list.includes(config.model.trim())) {
        const preferred = list.includes('gemini-4-hydrogen') ? 'gemini-4-hydrogen' : list[0];
        if (preferred) {
          nextConfig = { ...nextConfig, model: preferred };
          changed = true;
        }
      }
      if (!nextConfig.imageModel?.trim() && imageList.length > 0) {
        const preferredImg =
          activePreset?.suggestedImageModel && imageList.includes(activePreset.suggestedImageModel)
            ? activePreset.suggestedImageModel
            : imageList[0];
        nextConfig = { ...nextConfig, imageModel: preferredImg };
        changed = true;
      }
      if (changed) {
        setConfig(nextConfig);
        saveAiConfig(nextConfig);
      }
      const imgSummary =
        imageList.length > 0 ? `，並篩選出 ${imageList.length} 個可用生圖模型` : '';
      setModelsNotice({
        ok: true,
        text: `已載入 ${list.length} 個可用模型${imgSummary}，請從下拉選單選擇。`,
      });
    } catch (err) {
      setModelsNotice({
        ok: false,
        text: err instanceof Error ? err.message : '讀取可用模型失敗',
      });
    } finally {
      setLoadingModels(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveAiConfig(config);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleTest = async () => {
    saveAiConfig(config);
    setTesting(true);
    setTestResult(null);
    try {
      const reply = await testAiConnection(config);
      setTestResult({ ok: true, text: `測試成功！模型回覆：「${reply}」` });
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : '連線測試失敗',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <div className="row-wrap">
          <KeyRound size={20} color="var(--primary)" />
          <h1 style={{ fontSize: '1.35rem' }}>AI 服務與 API Key 設定</h1>
        </div>

        <div className="alert alert-success row-wrap">
          <ShieldCheck size={18} style={{ flexShrink: 0 }} />
          <span>
            您的 API Key <strong>只會儲存在您自己的瀏覽器（localStorage）</strong>。呼叫 AI 時優先由瀏覽器直連，若遇到跨網域（CORS）阻擋會自動改走無狀態中繼端點（`/api/ai-proxy`）即時轉發且絕不記錄金鑰。即使沒有 Key，仍可瀏覽佈告欄、套用別人菜單、手動編輯與產生採買清單。
          </span>
        </div>

        <div>
          <span className="label">快速帶入常用 OpenAI 相容服務預設值（帶入後仍可自由修改）</span>
          <div className="pill-group">
            {AI_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`pill ${config.presetId === preset.id ? 'selected' : ''}`}
                onClick={() => handleSelectPreset(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          {activePreset && (
            <p className="help-text" style={{ margin: '0.35rem 0 0' }}>
              {activePreset.note}
            </p>
          )}
        </div>

        <form className="stack-md" onSubmit={handleSave}>
            <div>
              <label className="label" htmlFor="ai-base-url">API Base URL（OpenAI 相容 `/chat/completions` 前綴）</label>
              <input
                id="ai-base-url"
                className="input"
                value={config.baseUrl}
                onChange={(e) => {
                  setConfig({ ...config, baseUrl: e.target.value });
                  setFetchedModels([]);
                  setFetchedImageModels([]);
                  setModelsNotice(null);
                }}
                placeholder="https://generativelanguage.googleapis.com/v1beta/openai"
              />
            </div>

          <div className="grid-2">
            <div>
              <label className="label" htmlFor="ai-key">API Key</label>
              <input
                id="ai-key"
                type="password"
                className="input"
                value={config.apiKey}
                onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                placeholder="貼上您的 API Key（Ollama 本機可留空）"
              />
            </div>

            <div>
              <div
                className="row-wrap"
                style={{ justifyContent: 'space-between', marginBottom: '0.35rem' }}
              >
                <label className="label" htmlFor="ai-model" style={{ marginBottom: 0 }}>
                  模型
                </label>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={loadingModels}
                  onClick={handleLoadModels}
                >
                  <RefreshCw size={13} /> {loadingModels ? '讀取中…' : '讀取可用模型'}
                </button>
              </div>
              <select
                id="ai-model"
                className="select"
                value={customModelMode ? CUSTOM_MODEL_VALUE : config.model}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === CUSTOM_MODEL_VALUE) {
                    setCustomModelMode(true);
                  } else {
                    setCustomModelMode(false);
                    const next = { ...config, model: val };
                    setConfig(next);
                    setTestResult(null);
                  }
                }}
              >
                {groupedModels.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
                <optgroup label="自訂">
                  <option value={CUSTOM_MODEL_VALUE}>自行輸入其他模型名稱…</option>
                </optgroup>
              </select>
              {customModelMode && (
                <input
                  className="input"
                  style={{ marginTop: '0.45rem' }}
                  aria-label="自訂模型名稱"
                  value={config.model}
                  onChange={(e) => setConfig({ ...config, model: e.target.value })}
                  placeholder="例如：gemini-4-hydrogen"
                />
              )}
              {modelsNotice && (
                <p
                  className="help-text"
                  style={{
                    margin: '0.35rem 0 0',
                    color: modelsNotice.ok ? 'var(--primary)' : 'var(--danger)',
                  }}
                >
                  {modelsNotice.text}
                </p>
              )}
            </div>
          </div>

          <div
            id="image-model"
            ref={imageSectionRef}
            className="card-soft stack-sm"
          >
            <div className="row-wrap">
              <ImageIcon size={17} color="var(--primary)" />
              <label className="label" htmlFor="ai-image-model" style={{ marginBottom: 0 }}>
                料理示意圖生圖模型（選填・點菜色「示意圖」時使用）
              </label>
            </div>
            <p className="help-text" style={{ margin: 0 }}>
              規劃菜單用的文字模型（如 <code>gemini-4-hydrogen</code>、<code>gpt-4o-mini</code>）通常無法產圖，因此示意圖會獨立使用這裡指定的產圖模型，並共用上方同一組 API Key。
            </p>
            {activePreset && (
              <p className="help-text" style={{ margin: 0, color: 'var(--primary)' }}>
                {activePreset.imageNote}
              </p>
            )}
            <select
              id="ai-image-model"
              className="select"
              value={customImageModelMode ? CUSTOM_MODEL_VALUE : currentImageModel}
              onChange={(e) => {
                const val = e.target.value;
                if (val === CUSTOM_MODEL_VALUE) {
                  setCustomImageModelMode(true);
                } else {
                  setCustomImageModelMode(false);
                  setConfig({ ...config, imageModel: val });
                }
              }}
            >
              <option value="">不啟用／稍後設定</option>
              {imageModelOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              <option value={CUSTOM_MODEL_VALUE}>自行輸入其他生圖模型名稱…</option>
            </select>
            {customImageModelMode && (
              <input
                className="input"
                aria-label="自訂生圖模型名稱"
                value={config.imageModel ?? ''}
                onChange={(e) => setConfig({ ...config, imageModel: e.target.value })}
                placeholder="例如：gemini-3.1-flash-image 或 gpt-image-1-mini"
              />
            )}
            {imageModelSuspicious && (
              <div className="alert alert-warn row-wrap" style={{ marginTop: '0.25rem' }}>
                <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                <span>
                  「{currentImageModel}」看起來不像支援產圖的模型，生圖可能會失敗；建議改選上方推薦的產圖模型（例如{' '}
                  {activePreset?.suggestedImageModel || 'gemini-3.1-flash-image'}）。
                </span>
              </div>
            )}
          </div>

          <div className="row-wrap">
            <button type="submit" className="btn btn-primary">
              <CheckCircle2 size={16} /> 儲存設定
            </button>
            <button
              type="button"
              className="btn"
              disabled={testing}
              onClick={handleTest}
            >
              <PlugZap size={16} /> {testing ? '測試中…' : '測試連線'}
            </button>
          </div>
        </form>

        {savedNotice && <div className="alert alert-success">已儲存至本機瀏覽器！</div>}
        {testResult && (
          <div className={`alert ${testResult.ok ? 'alert-success' : 'alert-danger'}`}>
            {testResult.text}
          </div>
        )}
      </section>

      <section className="card stack-sm">
        <h2 style={{ fontSize: '1.15rem' }}>免費申請 Google Gemini API Key 教學</h2>
        <ol style={{ margin: '0.25rem 0 0', paddingLeft: '1.25rem' }}>
          <li>
            前往{' '}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="row-wrap"
              style={{ display: 'inline-flex', gap: '0.2rem' }}
            >
              Google AI Studio <ExternalLink size={13} />
            </a>{' '}
            並使用 Google 帳號登入。
          </li>
          <li>點選 <strong>Create API key</strong> 建立一組免費額度金鑰並複製。</li>
          <li>回到本頁上方選擇「Google Gemini」預設值，將金鑰貼入 API Key 欄位。</li>
          <li>點擊「測試連線」確認回覆正常，即可回到「我的菜單」開始 AI 智慧規劃！</li>
        </ol>
      </section>
    </div>
  );
}
