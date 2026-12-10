#!/usr/bin/env python3
"""
Test E: Concurrent-tab data protection.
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

def run_test_e():
    results = {"passed": [], "failed": [], "errors": []}
    errors = []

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
            # Create initial listing in first tab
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

            click(page, "btnWsSaveNow")
            wait_saved(page)
            
            # Verify initial value
            expect(element(page, "factNearby")).to_have_value(FACTS["Nearby"])
            results["passed"].append("initial_listing_created")

            # Open second tab (peer)
            peer = context.new_page()
            peer.goto(URL, wait_until="domcontentloaded")
            expect(peer.locator("#factNearby")).to_have_value("Near Willow Park")
            results["passed"].append("peer_tab_loads_same_data")

            # Edit in first tab and save
            field(page, "factNearby", "Winning tab edit")
            click(page, "btnWsSaveNow")
            wait_saved(page)
            results["passed"].append("first_tab_edit_saved")

            # Try to edit in second tab (stale) and save - should detect conflict
            peer.locator("#factNearby").fill("Stale tab edit")
            peer.locator("#btnWsSaveNow").click()
            expect(peer.locator("#wsAutoSaveText")).to_contain_text("changed in another tab", timeout=10000)
            results["passed"].append("stale_tab_save_detects_conflict")

            # New listing in peer tab should not affect original
            peer.locator("#btnWsNewListing").click()
            expect(peer.locator("#factNearby")).to_have_value("Stale tab edit")
            results["passed"].append("peer_new_listing_preserves_stale_edit")

            # Reload peer tab - should get the winning edit
            peer.reload(wait_until="domcontentloaded")
            expect(peer.locator("#factNearby")).to_have_value("Winning tab edit")
            results["passed"].append("peer_reload_gets_winning_edit")

            peer.close()
            results["passed"].append("concurrency_protection_works")

        except Exception as e:
            results["failed"].append(f"Concurrency test error: {e}")
            import traceback
            traceback.print_exc()
        finally:
            context.close()
            browser.close()

    if errors:
        results["errors"].extend(errors)

    result_file = ROOT / "tests" / "independent" / "test_e_results.json"
    result_file.write_text(json.dumps(results, indent=2))
    print(f"\n=== TEST E RESULTS ===")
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
    success = run_test_e()
    exit(0 if success else 1)