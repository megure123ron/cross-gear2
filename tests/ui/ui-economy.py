from pathlib import Path
DEFAULT_URL = Path(__file__).resolve().parents[2].joinpath('dist', 'play.html').as_uri()
# 経済の画面確認: ログインボーナス、能力の初回ボーナス、ミッション受取、ガチャptと交換
from playwright.sync_api import sync_playwright
import json, sys
URL = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
ok = True
def check(name, cond):
    global ok; ok &= bool(cond); print(('OK  ' if cond else 'NG  ') + name)
def skipfx(pg):
    pg.wait_for_timeout(300)
    if pg.locator('.fx2').count(): pg.click('.skip'); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(400)
    check('初回起動でログインボーナス画面が出る', pg.locator('text=ログインボーナス').count() == 1)
    pg.click('.card >> text=OK'); pg.wait_for_timeout(150)
    check('初期300＋1日目30＝330', '330' in pg.inner_text('.coinbar'))
    pg.reload(); pg.wait_for_timeout(400)
    check('同じ日は2回目の画面が出ない', pg.locator('text=ログインボーナス').count() == 0)
    # 能力を使う → 初回ボーナスのトースト＋ミッション進捗
    pg.click('.mode.solo'); pg.click('.choices >> nth=0 >> text=初級'); pg.click('.start'); pg.wait_for_timeout(500)
    pg.locator('.cell').nth(6 * 9 + 4).click(); pg.wait_for_timeout(120); pg.click('.ab:has-text("ダブルステップ")'); pg.wait_for_timeout(300)
    pg.wait_for_selector('.toast', timeout=3000)
    check('「初めて使った」トーストが出る', '初めて使った' in pg.inner_text('.toasts'))
    pg.click('.fx2 >> text=スキップ') if pg.locator('.fx2').count() else None
    pg.wait_for_timeout(300); pg.click('.back'); pg.wait_for_timeout(200)
    check('ホームのミッションにバッジ（受取可）は未達成なので無し', pg.locator('.badge').count() == 0)
    pg.click('text=ミッション'); pg.wait_for_timeout(200)
    check('デイリーに「能力を3回使う」1/3', '1/3' in pg.inner_text('.scroll'))
    pg.click('.tabs >> text=実績'); pg.wait_for_timeout(100)
    check('実績に能力の初回 1/17', '1/17' in pg.inner_text('.scroll'))
    pg.click('.back')
    # ガチャ: 1回引いてptが増える
    pg.click('text=スキン・ガチャ'); pg.click('text=1回'); pg.wait_for_timeout(600)
    skipfx(pg); pg.click('.card.pullres >> text=OK')
    check('ガチャpt 1', 'ガチャpt 1' in pg.inner_text('.ptbox').replace('\n', ' '))
    saved = json.loads(pg.evaluate("localStorage.getItem('cg.profile')"))
    check('保存データにeco（pts=1, 能力の初回）が入る', saved['eco']['pts'] == 1 and 'a_double_step' in saved['eco']['once'])
    check('JSエラーなし', not errs)
    b.close()
sys.exit(0 if ok else 1)
