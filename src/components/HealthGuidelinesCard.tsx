import { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, HeartPulse } from 'lucide-react';
import { HPA_OFFICIAL_URL, VEGETARIAN_DIET_GUIDELINES } from '../lib/healthGuidelines';

export function HealthGuidelinesCard() {
  const [open, setOpen] = useState(false);

  return (
    <section className="card">
      <div className="row-between">
        <div className="row-wrap">
          <HeartPulse size={18} color="var(--primary)" />
          <h3 style={{ fontSize: '1.02rem' }}>健康飲食參考：衛福部國健署「素食飲食指標」8 項</h3>
        </div>
        <button
          type="button"
          className="btn btn-sm no-print"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <>
              收合 <ChevronUp size={15} />
            </>
          ) : (
            <>
              展開指標 <ChevronDown size={15} />
            </>
          )}
        </button>
      </div>

      {open && (
        <div className="stack-sm" style={{ marginTop: '0.85rem' }}>
          <div className="grid-2">
            {VEGETARIAN_DIET_GUIDELINES.map((item) => (
              <div key={item.number} className="card-soft">
                <div style={{ fontWeight: 700, marginBottom: '0.2rem', color: 'var(--primary)' }}>
                  {item.number}. {item.title}
                </div>
                <div className="help-text">{item.detail}</div>
              </div>
            ))}
          </div>
          <div className="row-between" style={{ marginTop: '0.35rem' }}>
            <span className="help-text">AI 生成每日菜單與小建議時，皆會將以上原則納入考量。</span>
            <a
              href={HPA_OFFICIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="row-wrap"
              style={{ fontSize: '0.85rem', fontWeight: 600 }}
            >
              前往衛生福利部國民健康署 <ExternalLink size={14} />
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
