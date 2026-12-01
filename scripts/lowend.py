"""Low-end phone check: CPU slowed 6x and a slow 3G network (Chrome DevTools
emulation), like a ~Rs 8,000 Android phone on a weak connection.

Measures how long until a blind student can actually use the lesson page
(the Start button responds), on the first visit and on a repeat visit, when
the service worker serves saved files. Emulation is not a real phone: still
test on a real device with TalkBack.

Usage: start the app, then  python scripts/lowend.py [base_url]
"""

import sys
import time

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
SLOW_3G = {"offline": False, "latency": 400, "downloadThroughput": 400 * 1024 / 8, "uploadThroughput": 400 * 1024 / 8}
LIMIT_FIRST_S = 15.0
LIMIT_REPEAT_S = 6.0


def usable(page, url):
    t0 = time.perf_counter()
    page.goto(url, wait_until="commit")
    page.get_by_role("button", name="Start lesson").click(timeout=60000)
    expect(page.get_by_role("heading", name="Introduction")).to_be_visible(timeout=60000)
    return time.perf_counter() - t0


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 360, "height": 740}, device_scale_factor=2, is_mobile=True, has_touch=True)
        ctx.add_init_script("localStorage.setItem('vaani-settings', JSON.stringify({onboarded: true}))")
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
        cdp.send("Network.emulateNetworkConditions", SLOW_3G)
        first = usable(page, BASE + "/learn/math-percentages")
        # Let the service worker finish saving pages, then come back.
        page.goto(BASE + "/settings")
        expect(page.get_by_test_id("offline-status")).to_contain_text("Ready to use offline", timeout=180000)
        repeat = usable(page, BASE + "/learn/math-percentages")
        browser.close()
    print(f"first visit:  lesson usable after {first:.1f} s (limit {LIMIT_FIRST_S} s)")
    print(f"repeat visit: lesson usable after {repeat:.1f} s (limit {LIMIT_REPEAT_S} s)")
    if first > LIMIT_FIRST_S or repeat > LIMIT_REPEAT_S:
        raise SystemExit("LOW-END CHECK FAILED")
    print("LOW-END CHECK PASSED")


if __name__ == "__main__":
    main()
