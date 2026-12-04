from pathlib import Path
DEFAULT_URL = Path(__file__).resolve().parents[2].joinpath('dist', 'play.html').as_uri()
from playwright.sync_api import sync_playwright
errs=[]
URL=DEFAULT_URL
def cell(pg,i,j): pg.locator('.cell').nth(i*9+j).click(); pg.wait_for_timeout(150)
def dismiss(pg):
    pg.wait_for_timeout(200)
    if pg.locator('text=ログインボーナス').count(): pg.click('.card >> text=OK'); pg.wait_for_timeout(150)
with sync_playwright() as p:
    b=p.chromium.launch()
    A=b.new_context(viewport={'width':390,'height':844}).new_page(); B=b.new_context(viewport={'width':390,'height':844}).new_page()
    for pg in (A,B):
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
        pg.add_init_script("localStorage.setItem('cg.server', 'ws://localhost:8787')")
        pg.goto(URL); pg.wait_for_timeout(300); dismiss(pg); pg.click('.mode.versus')
    A.screenshot(path='/tmp/o1_lobby.png')
    A.click('text=部屋を作る'); A.wait_for_selector('.roomcode'); code=A.inner_text('.roomcode'); print('room code', code)
    A.screenshot(path='/tmp/o2_wait.png')
    B.fill('input[placeholder^="部屋番号"]', code); B.click('button:has-text("入る")')
    A.wait_for_selector('.board'); B.wait_for_selector('.board'); A.wait_for_timeout(300)
    sa, sb = A.inner_text('.status'), B.inner_text('.status'); print('status A/B:', sa, '/', sb)
    blk, wht = (A,B) if 'あなたのターン' in sa else (B,A)
    # 先手: 7六歩
    cell(blk,6,2); cell(blk,5,2); blk.wait_for_timeout(500)
    print('white sees:', wht.inner_text('.log'), '|', wht.inner_text('.status'))
    # 後手(画面は180度回転): 盤(2,2)の歩 → 盤(3,2)  表示は (8-r,8-c)
    cell(wht,6,6); cell(wht,5,6); wht.wait_for_timeout(500)
    print('black sees:', blk.inner_text('.log'), '|', blk.inner_text('.status'))
    # 先手: ダブルステップを使う → 後手側にも演出が出て盤が同期する
    cell(blk,6,4); blk.click('.ab:has-text("ダブルステップ")'); blk.wait_for_timeout(300)
    print('fx on white page:', wht.locator('.fx2').count()); wht.wait_for_timeout(1700)
    print('white log:', wht.inner_text('.log'))
    cell(blk,6,4); print('dest marks (black):', blk.locator('.mark-dest').count()); cell(blk,4,4); blk.wait_for_timeout(500)
    print('white sees:', wht.inner_text('.log'), '| status', wht.inner_text('.status'))
    # 同じ盤か（駒の数と並び）
    sig=lambda pg: pg.evaluate("Array.from(document.querySelectorAll('.cell')).map(c=>c.querySelector('.glyph')?.textContent||'').join('')")
    sa, sb = sig(blk), sig(wht)
    print('board identical (mirrored):', sa == sb[::-1])
    wht.screenshot(path='/tmp/o3_white.png')
    # 退出
    blk.click('.back'); wht.wait_for_timeout(500); print('peer left modal:', wht.locator('text=相手が退出しました').count())
    print('errors', errs); b.close()
