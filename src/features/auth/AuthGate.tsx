import { useState, type FormEvent } from 'react';
import { Compass, Github, ShieldCheck, Sparkles, HardDrive } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';

export function AuthGate() {
  const { connectGitHub, startLocalMode, connecting, error } = useAuthStore();
  const [token, setToken] = useState('');
  const [repo, setRepo] = useState('trip-webapp-data');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await connectGitHub(token, repo);
    } catch {
      // handled by store error state
    }
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        padding: '24px',
        background: 'var(--bg-canvas)',
      }}
    >
      <div
        className="surface-card anim-enter"
        style={{
          width: '100%',
          maxWidth: '460px',
          padding: '32px 28px',
          borderRadius: 'var(--radius-xl)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
          <div className="brand-icon" style={{ width: '40px', height: '40px', borderRadius: '12px' }}>
            <Compass size={22} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.8rem', fontWeight: 400, lineHeight: 1.1 }}>
              Atlas Travel
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Map-First 個人旅途空間與美食行程簿
            </p>
          </div>
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-primary-soft)',
            color: 'var(--accent-primary)',
            fontSize: '0.8rem',
            lineHeight: 1.5,
            marginBottom: '20px',
            display: 'flex',
            gap: '10px',
            alignItems: 'flex-start',
          }}
        >
          <Sparkles size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>自動無損承接舊資料：</strong>連結原本的 <code>trip-webapp-data</code> 後，會自動備份 <code>v1</code> 快照並將所有旅程與美食升級為新版結構，完全不影響舊版 App。
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label className="form-label" htmlFor="gh-token">
              GitHub Personal Access Token
            </label>
            <input
              id="gh-token"
              type="password"
              className="form-input"
              placeholder="github_pat_..."
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
              autoComplete="off"
            />
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="gh-repo">
              私有資料儲存庫名稱
            </label>
            <input
              id="gh-repo"
              type="text"
              className="form-input"
              placeholder="trip-webapp-data"
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              required
            />
          </div>

          {error && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--status-danger-soft)',
                color: 'var(--status-danger)',
                fontSize: '0.82rem',
                marginBottom: '14px',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', padding: '11px 16px' }}
            disabled={connecting}
          >
            <Github size={16} />
            {connecting ? '驗證並同步旅程中…' : '連結私有 GitHub 儲存庫'}
          </button>
        </form>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            margin: '18px 0',
            color: 'var(--ink-muted)',
            fontSize: '0.75rem',
          }}
        >
          <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
          <span>或</span>
          <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ width: '100%', padding: '10px 16px' }}
          onClick={() => startLocalMode()}
        >
          <HardDrive size={15} />
          先用本機離線模式體驗
        </button>

        <p
          style={{
            margin: '16px 0 0',
            fontSize: '0.74rem',
            color: 'var(--ink-muted)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <ShieldCheck size={14} />
          Token 僅保存於你的瀏覽器本機，直接與 GitHub API 通訊，不經過任何第三方伺服器。
        </p>
      </div>
    </div>
  );
}
