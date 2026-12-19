"""Dev helper: starts `vite preview` and captures WIP screenshots for visual review."""
import os
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "docs", "qa", "wip")
os.makedirs(OUT, exist_ok=True)
PORT = 4173
BASE = f"http://127.0.0.1:{PORT}"


def start_server():
    env = os.environ.copy()
    env["PATH"] = "/workspace/.tools/node/bin:" + env.get("PATH", "")
    proc = subprocess.Popen(
        ["npx", "vite", "preview", "--port", str(PORT), "--strictPort", "--host", "127.0.0.1"],
        cwd=ROOT,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(60):
        try:
            with urllib.request.urlopen(BASE + "/", timeout=1) as r:
                if r.status == 200:
                    return proc
        except Exception:
            time.sleep(0.25)
    proc.kill()
    raise RuntimeError("preview server did not start")


def main():
    proc = start_server()
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            ctx = browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1)
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

            page.goto(BASE + "/", wait_until="networkidle")
            page.wait_for_timeout(400)
            page.screenshot(path=os.path.join(OUT, "home_1280.png"))
            page.screenshot(path=os.path.join(OUT, "home_1280_full.png"), full_page=True)

            m = ctx.new_page()
            m.set_viewport_size({"width": 390, "height": 844})
            m.goto(BASE + "/", wait_until="networkidle")
            m.wait_for_timeout(400)
            m.screenshot(path=os.path.join(OUT, "home_390.png"))
            m.screenshot(path=os.path.join(OUT, "home_390_full.png"), full_page=True)

            # load sample
            page.set_viewport_size({"width": 390, "height": 844})
            page.goto(BASE + "/", wait_until="networkidle")
            page.click('[data-qa="load-sample"]')
            page.wait_for_url("**/score", timeout=15000)
            page.wait_for_timeout(800)
            page.screenshot(path=os.path.join(OUT, "score_390.png"))
            page.screenshot(path=os.path.join(OUT, "score_390_full.png"), full_page=True)

            page.set_viewport_size({"width": 1280, "height": 900})
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(OUT, "score_1280.png"))

            # pack
            page.click('data-qa="cta-primary"') if False else page.locator('[data-qa="cta-primary"]').click()
            page.wait_for_url("**/pack", timeout=15000)
            page.wait_for_timeout(700)
            page.screenshot(path=os.path.join(OUT, "pack_1280.png"))
            page.screenshot(path=os.path.join(OUT, "pack_1280_full.png"), full_page=True)
            page.click('[data-qa="tab-timeline"]')
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(OUT, "pack_timeline_1280.png"))
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(OUT, "pack_timeline_390.png"))
            page.click('[data-qa="tab-letter"]')
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(OUT, "pack_letter_390.png"))

            # filing
            page.set_viewport_size({"width": 1280, "height": 900})
            page.locator('[data-qa="goto-filing"]').click()
            page.wait_for_url("**/filing", timeout=15000)
            page.wait_for_timeout(500)
            page.screenshot(path=os.path.join(OUT, "filing_1280.png"))
            page.screenshot(path=os.path.join(OUT, "filing_1280_full.png"), full_page=True)
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(300)
            page.screenshot(path=os.path.join(OUT, "filing_390.png"))

            # intake
            page.goto(BASE + "/case/new", wait_until="networkidle")
            page.wait_for_timeout(400)
            page.screenshot(path=os.path.join(OUT, "intake_390.png"))
            page.set_viewport_size({"width": 1280, "height": 900})
            page.wait_for_timeout(200)
            page.screenshot(path=os.path.join(OUT, "intake_1280.png"))
            browser.close()
    finally:
        proc.kill()

    print("errors:", errors)
    print("shots in", OUT)


if __name__ == "__main__":
    main()
