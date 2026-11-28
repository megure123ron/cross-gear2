from pathlib import Path
DEFAULT_URL = Path(__file__).resolve().parents[2].joinpath('dist', 'play.html').as_uri()
from playwright.sync_api import sync_playwright
errs=[]
def dismiss(pg):
    pg.wait_for_timeout(200)
    if pg.locator('text=ログインボーナス').count(): pg.click('.card >> text=OK'); pg.wait_for_timeout(150)
def skipfx(pg):
    pg.wait_for_timeout(300)
    if pg.locator('.fx2').count(): pg.click('.skip'); pg.wait_for_timeout(200)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=1.5, has_touch=True)
    pg=ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.add_init_script("if(!localStorage.getItem('cg.profile')) localStorage.setItem('cg.profile', JSON.stringify({coins:2000}))")
    pg.goto(DEFAULT_URL); pg.wait_for_timeout(500); dismiss(pg)
    pg.screenshot(path='/tmp/n1_home.png')
    # solo as 後手 (beginner)
    pg.click('.mode.solo'); pg.click('.choices >> nth=0 >> text=初級'); pg.click('.choices >> nth=1 >> text=後手'); pg.screenshot(path='/tmp/n2_solo.png')
    pg.click('.start'); pg.wait_for_timeout(1800)
    print('solo gote status:', pg.inner_text('.status'), '| log:', pg.inner_text('.log'))
    pg.screenshot(path='/tmp/n3_gote.png')
    # 後手の駒（下側）を動かす: 表示上の下から2段目の歩
    pg.locator('.cell').nth(6*9+4).click(); pg.wait_for_timeout(150); print('marks after select', pg.locator('.mark-dest').count())
    pg.locator('.cell').nth(5*9+4).click(); pg.wait_for_timeout(2500); print('after move:', pg.inner_text('.status'), '|', pg.inner_text('.log'))
    # ホームへ
    pg.click('.back'); pg.wait_for_timeout(200)
    # 対人
    pg.click('.mode.versus'); pg.screenshot(path='/tmp/n4_versus.png'); pg.click('button.venue'); pg.wait_for_timeout(300)
    print('local:', pg.inner_text('.status'))
    pg.locator('.cell').nth(6*9+2).click(); pg.locator('.cell').nth(5*9+2).click(); pg.wait_for_timeout(300)
    print('local after b move:', pg.inner_text('.status'), '| bottom gauge label', pg.locator('.gauge >> nth=1').inner_text())
    pg.screenshot(path='/tmp/n5_local.png'); pg.click('.back')
    # ルール
    pg.click('text=ルール・駒と能力'); pg.click('.tabs >> text=駒と動き'); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/n6_pieces.png'); pg.click('.back')
    # ショップ
    pg.click('text=スキン・ガチャ'); pg.click('text=10連'); pg.wait_for_timeout(900); pg.screenshot(path='/tmp/n7_gacha.png'); skipfx(pg); pg.click('.card.pullres >> text=OK')
    print('coins after 10 pull:', pg.inner_text('.coins'))
    pg.click('.tabs >> text=コレクション'); pg.wait_for_timeout(200); pg.screenshot(path='/tmp/n8_coll.png')
    print('errors', errs); b.close()
