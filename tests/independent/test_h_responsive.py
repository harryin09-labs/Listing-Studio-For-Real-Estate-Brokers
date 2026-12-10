#!/usr/bin/env python3
"""
Test H: Desktop, tablet and mobile responsiveness.
Independent Playwright test for Listing Studio canvas edition.
"""
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
URL = "http://127.0.0.1:8765/canvas-edition/listing_studio.html"
PHOTOS = [ROOT / "public/demo" / f"{room}.jpg" for room in ("living-room", "kitchen", "bedroom", "balcony")]
FACTS = {
    "HomeType": "3 BHK apartment", "Locality": "Willow Quarter, Demo City",
    "Building": "Juniper House", "Carpet": "1420", "Floor": "4th of 8",
    "Price": "₹1.27 crore", "Furnishing": "Semi furnished", "Possession": "Ready to move",
    "Parking": "1 covered parking space", "Light": "East-facing living room",
    "Amenities": "Shared garden and lift", "Nearby": "Near Willow Park",
    "Contact": "+1 202 555 0147"
}

def element(page, id_):
    return page.locator(f"#{id_}")

def click(page, id_):
    element(page, id_).click()

def contains(page, id_, value):
    expect(element(page, id_)).to_contain_text(value)

def field(page, id_, value):
    element(page, id_).fill(value)
    expect(element(page, id_)).to_have_value(value)

def wait_saved(page):
    expect(element(page, "wsAutoSaveText")).to_contain_text("All changes saved", timeout=15000)

def run_test_h():
    results = {"passed": [], "failed": [], "errors": []}
    errors = []

    # Test viewport sizes: desktop, tablet, mobile
    viewports = [
        ("desktop", 1366, 768),
        ("desktop_large", 1920, 1080),
        ("tablet", 768, 1024),
        ("mobile", 390, 844),
    ]

    with tempfile.TemporaryDirectory() as artifacts_dir:
        artifacts = Path(artifacts_dir)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            context = browser.new_context(
                viewport={"width": 1440, "height": 1100},
                accept_downloads=True,
                reduced_motion="reduce"
            )
            context.route("**/*", lambda route: route.fulfill(status=200, body="") if not route.request.url.startswith("http://127.0.0.1") else route.continue_())
            page = context.new_page()
            page.set_default_timeout(10000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda entry: errors.append(entry.text) if entry.type == "error" else None)

            try:
                # Create a basic listing
                response = page.goto(URL, wait_until="domcontentloaded", timeout=45000)
                assert response.ok
                wait_saved(page)

                for name, value in FACTS.items():
                    field(page, f"fact{name}", value)
                click(page, "btnFactsReady")
                contains(page, "status-1", "Ready")

                element(page, "photoFileInput").set_input_files([str(p) for p in PHOTOS])
                expect(page.locator(".photo-card")).to_have_count(4, timeout=20000)
                click(page, "btnAutoLightAll")
                click(page, "btnUsePhotos")
                click(page, "btnBuildTemplate")

                # Test H1-H4: Responsive viewports
                for i, (name, width, height) in enumerate(viewports):
                    page.set_viewport_size({"width": width, "height": height})
                    page.wait_for_timeout(300)
                    # Check no horizontal overflow
                    overflow = page.evaluate("document.documentElement.scrollWidth")
                    assert overflow == width, f"{name}: horizontal overflow detected ({overflow} > {width})"
                    # Check station 7 is visible (last station)
                    expect(element(page, "station-7")).to_be_visible()
                    results["passed"].append(f"responsive_{name}_{width}x{height}")

                # Test H5: Reel timeline horizontal scroll on mobile
                page.set_viewport_size({"width": 390, "height": 844})
                page.wait_for_timeout(300)
                timeline_ok = page.evaluate("""() => {
                    const el = document.querySelector('#reelTimelineStrip');
                    if (!el) return false;
                    const rect = el.getBoundingClientRect();
                    const style = getComputedStyle(el);
                    return rect.right <= document.documentElement.clientWidth && style.overflowX === 'auto';
                }""")
                assert timeline_ok, "Reel timeline should fit within viewport with horizontal scroll"
                results["passed"].append("reel_timeline_mobile_scroll")

                # Test H6: Long content doesn't cause overflow
                field(page, "factHomeType", "A long fictional property name " * 5)
                if not element(page, "bpName").is_visible():
                    click(page, "btnToggleBrandPanel")
                field(page, "bpName", "A long fictional broker name " * 5)
                click(page, "btnSaveBrokerProfile")
                page.wait_for_timeout(300)
                overflow = page.evaluate("document.documentElement.scrollWidth")
                assert overflow == 390, f"Long content caused overflow: {overflow}"
                click(page, "btnToggleBrandPanel")
                results["passed"].append("long_content_no_overflow")

            except Exception as e:
                results["failed"].append(f"Responsive test error: {e}")
                import traceback
                traceback.print_exc()
            finally:
                context.close()
                browser.close()

    if errors:
        results["errors"].extend(errors)

    result_file = ROOT / "tests" / "independent" / "test_h_results.json"
    result_file.write_text(json.dumps(results, indent=2))
    print(f"\n=== TEST H RESULTS ===")
    print(f"Passed: {len(results['passed'])}")
    print(f"Failed: {len(results['failed'])}")
    print(f"Errors: {len(results['errors'])}")
    for p in results["passed"]:
        print(f"  PASS: {p}")
    for f in results["failed"]:
        print(f"  FAIL: {f}")
    for e in results["errors"]:
        print(f"  ERROR: {e}")

    return len(results["failed"]) == 0 and len(results["errors"]) == 0

if __name__ == "__main__":
    import json
    success = run_test_h()
    exit(0 if success else 1)