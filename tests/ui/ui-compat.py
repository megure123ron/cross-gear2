from pathlib import Path
DEFAULT_URL = Path(__file__).resolve().parents[2].joinpath('dist', 'play.html').as_uri()
# 互換性チェック: 旧形式の保存データ（コイン・所持スキン・装備・戦績）が、画面を作り替えても壊れないこと
from playwright.sync_api import sync_playwright
import json, sys
URL = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
OLD = {'coins': 777, 'owned': ['cg', 'kaya', 'ebony', 'neon', 'crossgold'], 'board': 'kaya', 'piece': 'crossgold', 'games': 12, 'wins': 7, 'eco': {'login': {'last': '2099-01-01', 'idx': 6}}}
ok = True
def check(name, cond):
    global ok; ok &= bool(cond); print(('OK  ' if cond else 'NG  ') + name)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("if(!localStorage.getItem('cg.profile')) localStorage.setItem('cg.profile', %s)" % json.dumps(json.dumps(OLD)))
    pg.goto(URL); pg.wait_for_timeout(300)
    check('ホームにコイン777が表示される', '777' in pg.inner_text('.coinbar'))
    pg.click('text=スキン・ガチャ'); pg.wait_for_timeout(200)
    check('ショップのコインが777', '777' in pg.inner_text('.coins'))
    pg.click('.tabs >> text=コレクション'); pg.wait_for_timeout(200)
    check('所持数が 5/100', '5/100' in pg.inner_text('.tabs'))
    check('使用中の表示が盤・駒それぞれにある', pg.locator('.skin .eq').count() == 2)
    # 保存データはそのまま（描画で書き換わらない）
    saved = json.loads(pg.evaluate("localStorage.getItem('cg.profile')"))
    check('保存データの所持・装備が不変', saved['owned'] == OLD['owned'] and saved['board'] == 'kaya' and saved['piece'] == 'crossgold' and saved['coins'] == 777)
    # 古い形式（games/wins なし）でも読める
    pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
    pg2.add_init_script("localStorage.setItem('cg.profile', JSON.stringify({coins: 50, owned: ['cg']}))")
    pg2.goto(URL); pg2.wait_for_timeout(300)
    check('旧データ（新項目なし）でもログインボーナスが出る', pg2.locator('text=ログインボーナス').count() == 1)
    pg2.click('.card >> text=OK'); pg2.wait_for_timeout(150)
    check('旧データのコイン50＋ボーナス30＝80', '80' in pg2.inner_text('.coinbar'))
    check('JSエラーなし', not errs)
    b.close()
sys.exit(0 if ok else 1)
