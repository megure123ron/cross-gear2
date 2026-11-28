// UIの動作確認用（Playwright から任意の局面で App を起動する）
import { createRoot } from 'react-dom/client';
import App from '../../src/ui/App.tsx';
import '../../src/ui/styles.css';
import { createGame } from '../../src/engine/game/index.ts';
import { parseSfen } from '../../src/engine/shogi/index.ts';

const w = window as unknown as { mount: (s?: string, g?: { b: number; w: number }) => void };
w.mount = (sfen, gauge) => {
  const initialCore = sfen ? createGame({ shogi: parseSfen(sfen), gauge: gauge ?? { b: 5, w: 5 }, seed: 5 }) : undefined;
  createRoot(document.getElementById('root')!).render(<App initialCore={initialCore} />);
};
