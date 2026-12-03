"""اختبار محلي شامل للتصميمين، تعديل التذييل، التقسيم لجزأين، وتصدير PDF."""
import base64
from PIL import Image
from playwright.sync_api import sync_playwright as s

DATE_TEXT = "من تاريخ 2/8/1448 إلى 24/1/1449 هـ الموافق 10/1/2027 إلى 29/6/2027 م"

with s() as p:
    b = p.chromium.launch(channel="msedge")
    pg = b.new_page()
    pg.on("pageerror", lambda e: print("pageerror:", e))
    pg.on("console", lambda m: print("console:", m.type, m.text) if m.type == "error" else None)
    pg.goto("http://localhost:8765/index.html")
    pg.wait_for_timeout(2500)
    pg.fill("#date", DATE_TEXT)
    pg.wait_for_timeout(400)

    # 1. التصميم الأول
    pg.click('button[data-theme="1"]')
    pg.wait_for_timeout(400)
    d1 = pg.evaluate("document.getElementById('cv').toDataURL()")
    open("test1.png", "wb").write(base64.b64decode(d1.split(",")[1]))

    # 2. التصميم الثاني (الجدول كامل)
    pg.click('button[data-theme="2"]')
    pg.wait_for_timeout(500)
    d2 = pg.evaluate("document.getElementById('cv').toDataURL()")
    open("test2.png", "wb").write(base64.b64decode(d2.split(",")[1]))

    # التحقق من صحة PDF المولّد
    pdf_info = pg.evaluate("""async () => {
        const blob = buildPdfFromCanvas();
        const buf = new Uint8Array(await blob.arrayBuffer());
        const head = new TextDecoder().decode(buf.slice(0, 8));
        const tail = new TextDecoder().decode(buf.slice(-8));
        return { size: buf.length, head, tail };
    }""")
    print("PDF check:", pdf_info)
    assert pdf_info["head"].startswith("%PDF-1.4"), pdf_info
    assert "%%EOF" in pdf_info["tail"], pdf_info

    # 3. اختبار الجزء الأول من التقسيم (11 دورة)
    pg.evaluate("draw(rows.slice(0, Math.ceil(rows.length / 2)), 1)")
    pg.wait_for_timeout(300)
    d2p1 = pg.evaluate("document.getElementById('cv').toDataURL()")
    open("test2_part1.png", "wb").write(base64.b64decode(d2p1.split(",")[1]))
    b.close()

# قص لقطات مقربة للهيدر والفوتر من test2.png للفحص البصري
im2 = Image.open("test2.png")
print("test2.png size:", im2.size)
im2.crop((0, 0, im2.width, 960)).save("test2_top.png")
im2.crop((0, im2.height - 1350, im2.width, im2.height)).save("test2_bot.png")
