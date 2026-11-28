from pathlib import Path
DEFAULT_URL = Path(__file__).resolve().parents[2].joinpath('dist', 'play.html').as_uri()
# 演出の確認: 各演出で canvas に描画されること、スキップ、演出後に盤が更新されること、3段階の切替、フレーム時間
from playwright.sync_api import sync_playwright
import sys
BASE = DEFAULT_URL
HARN = 'file:///tmp/h/harness.html'
ok = True
def check(name, cond):
    global ok; ok &= bool(cond); print(('OK  ' if cond else 'NG  ') + name)
PIX = "(()=>{const c=document.querySelector('.fx2 canvas'); if(!c) return -1; const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>20) n++; return n})()"
def dismiss(pg):
    pg.wait_for_timeout(200)
    if pg.locator('text=ログインボーナス').count(): pg.click('.card >> text=OK'); pg.wait_for_timeout(150)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 844}); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE); dismiss(pg)
    pg.click('text=ルール・駒と能力'); pg.click('.tabs >> text=演出')
    for name, ms in [('リリース', 600), ('ウォール', 800), ('ホース・トレイル', 900), ('ドラゴン・ストライク', 1000), ('ロイヤルラッシュ', 1300), ('クロスムーブ', 700), ('馬龍への融合', 2300)]:
        pg.click(f'.previews >> text={name}'); pg.wait_for_timeout(ms)
        n = pg.evaluate(PIX); check(f'{name}: 演出の途中で canvas に描画されている({n}px)', n > 500)
        pg.click('.skip'); pg.wait_for_timeout(150)
        check(f'{name}: スキップで閉じる', pg.locator('.fx2').count() == 0)
    # フレーム時間（ソフトウェア描画のヘッドレスでの目安）
    pg.click('.previews >> text=馬龍への融合'); pg.wait_for_timeout(1500)
    pg.evaluate("window.__f=[];let l=performance.now();(function f(){const n=performance.now();window.__f.push(n-l);l=n;requestAnimationFrame(f)})()")
    pg.wait_for_timeout(1200); fr = pg.evaluate("window.__f.slice(2)"); avg = sum(fr) / len(fr)
    print(f'     融合の演出中 平均フレーム {avg:.1f}ms（目安）'); check('平均フレームが50ms未満', avg < 50)
    pg.click('.skip')
    # 演出モードの切替（ホーム）
    pg.click('.back'); txt = lambda: pg.inner_text('.subs')
    check('既定は豪華', '演出 豪華' in txt()); pg.click('.subs >> text=演出'); check('簡易に切替', '演出 簡易' in txt())
    pg.click('.subs >> text=演出'); check('OFFに切替', '演出 OFF' in txt()); pg.click('.subs >> text=演出'); check('豪華に戻る', '演出 豪華' in txt())
    check('JSエラーなし', not errs)
    # ゲーム中: 壁の演出 → 演出が終わってから盤が更新される
    pg2 = ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
    pg2.goto(HARN); pg2.evaluate("mount('k8/9/9/9/4R4/9/9/9/+P3K4 b - 1',{b:5,w:5})"); pg2.wait_for_timeout(300)
    pg2.locator('.cell').nth(8*9+0).click(); pg2.wait_for_timeout(120); pg2.click('.ab:has-text("ウォール")'); pg2.locator('.cell').nth(2*9+4).click(); pg2.locator('.cell').nth(3*9+4).click(); pg2.wait_for_timeout(700)
    check('壁の演出中は盤の壁がまだ無い（演出→更新の順）', pg2.locator('.fx2').count() == 1 and pg2.locator('.wall').count() == 0)
    check('演出中に canvas へ描画', pg2.evaluate(PIX) > 500)
    pg2.wait_for_timeout(1400); check('演出が終わると壁が盤に出る', pg2.locator('.fx2').count() == 0 and pg2.locator('.wall').count() == 1)
    check('JSエラーなし(対局中)', not errs)
    b.close()
sys.exit(0 if ok else 1)
