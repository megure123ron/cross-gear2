// 全スキンの見本一覧（見た目の確認用）。Playwright から開いてスクリーンショットを撮る。
import { createRoot } from 'react-dom/client';
import '../../src/ui/styles.css';
import { SkinPreview } from '../../src/ui/Shop.tsx';
import { SKINS } from '../../src/ui/skins.ts';

createRoot(document.getElementById('root')!).render(
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 8, padding: 10, background: '#0b0d12', color: '#fff', fontSize: 11 }}>
    {SKINS.map((s) => (<div key={s.id} style={{ textAlign: 'center' }}><SkinPreview board={s} piece={s} /><div>{s.name}</div></div>))}
  </div>,
);
