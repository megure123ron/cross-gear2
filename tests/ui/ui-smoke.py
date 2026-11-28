from pathlib import Path
DEFAULT_URL = Path(__file__).resolve().parents[2].joinpath('dist', 'play.html').as_uri()
from playwright.sync_api import sync_playwright
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, has_touch=True)
    pg=ctx.new_page(); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(DEFAULT_URL); pg.wait_for_timeout(300)
    pg.screenshot(path='/tmp/s1_title.png')
    pg.click('text=中級'); pg.click('text=対局開始'); pg.wait_for_timeout(400)
    pg.screenshot(path='/tmp/s2_start.png')
    cells=pg.locator('.cell')
    # 7六歩: r6 c2 -> r5 c2
    cells.nth(6*9+2).click(); pg.wait_for_timeout(100); pg.screenshot(path='/tmp/s3_sel.png')
    cells.nth(5*9+2).click(); pg.wait_for_timeout(2500)
    print('status:', pg.inner_text('.status'), '| log:', pg.inner_text('.log'))
    pg.screenshot(path='/tmp/s4_after.png')
    print('errors', errs)
    b.close()
