from playwright.sync_api import sync_playwright
errs=[]
def run(pg, sfen, g=(5,5)):
    pg.goto('file:///tmp/h/harness.html'); pg.evaluate(f"mount({sfen!r}, {{b:{g[0]},w:{g[1]}}})"); pg.wait_for_timeout(200)
def cell(pg,r,c): pg.locator('.cell').nth(r*9+c).click(); pg.wait_for_timeout(120)
def skip(pg):
    if pg.locator('.skip').count(): pg.click('.skip'); pg.wait_for_timeout(150)
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844}, has_touch=True)
    pg=ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
    # 1 wall
    run(pg,'k8/9/9/9/4R4/9/9/9/+P3K4 b - 1'); cell(pg,8,0); pg.click('.ab:has-text("ウォール")'); print('wall prompt:', pg.inner_text('.status'))
    cell(pg,2,4); cell(pg,3,4); skip(pg)
    print('walls', pg.locator('.wall').count(), 'rook dests:'); cell(pg,4,4); print(' marks', pg.locator('.mark-dest').count())
    pg.screenshot(path='/tmp/t_wall.png')
    # 2 royal rush
    run(pg,'k8/9/9/9/9/9/P8/3p5/4K4 b - 1'); cell(pg,8,4); pg.click('.ab:has-text("ロイヤルラッシュ")'); print('rush prompt:', pg.inner_text('.status'))
    cell(pg,6,0); skip(pg); cell(pg,8,4); cell(pg,7,4); print('after 1st:', pg.inner_text('.status'), '| stop btn', pg.locator('.stop').count())
    pg.screenshot(path='/tmp/t_rush.png'); pg.click('.stop'); pg.wait_for_timeout(1500); print('after stop log:', pg.inner_text('.log'))
    # 3 fusion
    run(pg,'4k4/9/9/9/9/9/9/3+B+R4/r6K1 b - 1'); cell(pg,7,3); pg.click('.ab:has-text("馬龍への融合")'); print('fusion prompt:', pg.inner_text('.status'), 'targets', pg.locator('.mark-target').count())
    cell(pg,8,3); skip(pg); print('馬龍 pieces', pg.locator('.piece.k-U').count()); pg.wait_for_timeout(1500)
    pg.screenshot(path='/tmp/t_fusion.png')
    # 4 promotion
    run(pg,'k8/9/9/P8/9/9/9/9/4K4 b - 1'); cell(pg,3,0); cell(pg,2,0); print('promo dialog', pg.locator('text=成りますか').count()); pg.click('.card >> text=成る'); pg.wait_for_timeout(300)
    print('promoted glyph', pg.locator('.piece.promoted').count())
    # 5 result
    run(pg,'+p2lkl3/4R4/4P4/9/9/9/9/9/4K4 w - 1',(2,3)); print('result:', pg.inner_text('.card.result h2'))
    # 6 shadow clone
    run(pg,'k8/9/9/9/9/9/4+S4/9/4K4 b - 1'); cell(pg,6,4); pg.click('.ab:has-text("影分身")'); print('clone prompt:', pg.inner_text('.status'), 'targets', pg.locator('.mark-target').count())
    cell(pg,5,4); skip(pg); print('影銀', pg.locator('.piece.k-Z').count()); cell(pg,5,4); print(' dests', pg.locator('.mark-dest').count()); pg.screenshot(path='/tmp/t_clone.png')
    print('errors', errs); b.close()
