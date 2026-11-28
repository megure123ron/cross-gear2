from pathlib import Path
DEFAULT_URL = Path(__file__).resolve().parents[2].joinpath('dist', 'play.html').as_uri()
# ガチャ演出の確認: 演出が再生される→スキップ→結果が出る／簡易・OFFの挙動／経済（コイン・pt・所持）は演出に関係なく同じ／スキン詳細の組み合わせプレビュー
from playwright.sync_api import sync_playwright
import json, sys
URL = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_URL
ok = True
def check(name, cond):
    global ok; ok &= bool(cond); print(('OK  ' if cond else 'NG  ') + name)
PIX = "(()=>{const c=document.querySelector('.fx2 canvas'); if(!c) return -1; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>20) n++; return n})()"
def profile(mode='full', coins=5000):
    return ("localStorage.setItem('cg.profile', %s); localStorage.setItem('cg.fxmode', '%s')" % (json.dumps(json.dumps({'coins': coins, 'owned': ['cg', 'kaya', 'ebony'], 'board': 'cg', 'piece': 'cg', 'eco': {'login': {'last': '2099-01-01', 'idx': 0}}})), mode))
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def page(mode):
        ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.add_init_script(profile(mode)); pg.goto(URL); pg.wait_for_timeout(300); pg.click('text=スキン・ガチャ'); pg.wait_for_timeout(250); return pg
    pg = page('full')
    pg.click('text=10連'); pg.wait_for_timeout(1300)
    check('演出中に canvas へ描画される', pg.evaluate(PIX) > 500)
    check('演出中は結果がまだ出ていない', pg.locator('.card.pullres').count() == 0)
    check('登場でレア度のバナーが出る', pg.locator('.gacha-banner').count() == 1)
    pg.screenshot(path='/tmp/gacha_fx.png')
    pg.click('.skip'); pg.wait_for_timeout(300)
    check('スキップすると結果一覧が出る', pg.locator('.card.pullres').count() == 1 and pg.locator('.pull').count() == 10)
    saved = json.loads(pg.evaluate("localStorage.getItem('cg.profile')"))
    check('経済は演出と無関係に精算（pt+10・コイン減）', saved['eco']['pts'] == 10 and saved['coins'] < 5000 - 900 + 10 * 300)
    pg.click('.card.pullres >> text=OK')
    pg.click('.tabs >> text=コレクション'); pg.wait_for_timeout(200)
    own = [s for s in pg.locator('.skin:not(.locked)').all()]
    own[-1].click(); pg.wait_for_timeout(200)
    check('スキン詳細に組み合わせプレビュー（盤だけ／駒だけ）', pg.locator('.bigprev .opt').count() == 2)
    pg.screenshot(path='/tmp/skin_detail.png'); pg.click('.card >> text=盤と駒の両方に使う'); pg.wait_for_timeout(200)
    check('装備が切り替わる', json.loads(pg.evaluate("localStorage.getItem('cg.profile')"))['board'] == json.loads(pg.evaluate("localStorage.getItem('cg.profile')"))['piece'])
    pl = page('lite'); pl.click('text=1回'); pl.wait_for_timeout(300)
    check('簡易: canvas なしでバナーだけ', pl.locator('.fx2 canvas').count() == 0 and pl.locator('.gacha-banner').count() == 1)
    pl.wait_for_timeout(700); check('簡易: 0.65秒ほどで結果が出る', pl.locator('.card.pullres').count() == 1)
    po = page('off'); po.click('text=1回'); po.wait_for_timeout(250)
    check('OFF: 演出なしで結果がすぐ出る', po.locator('.fx2').count() == 0 and po.locator('.card.pullres').count() == 1)
    check('画面遷移のアニメ要素がある', po.locator('.screen').count() == 1)
    check('JSエラーなし', not errs)
    b.close()
sys.exit(0 if ok else 1)
