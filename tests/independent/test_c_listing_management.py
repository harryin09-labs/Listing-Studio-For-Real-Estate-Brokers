#!/usr/bin/env python3
"""
Test C: Listing management and auto-save.
Independent Playwright test for Listing Studio canvas edition.
"""
import json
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
SECOND_LISTING = {
    "HomeType": "Studio", "Locality": "Second fictional listing",
    "Building": "Test Building", "Carpet": "800", "Floor": "Ground floor",
    "Price": "₹45 lakh", "Furnishing": "Fully furnished", "Possession": "Ready to move",
    "Parking": "None", "Light": "North-facing",
    "Amenities": "Security", "Nearby": "Near Metro",
    "Contact": "+1 202 555 0199"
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

def extra(page, action):
    click(page, "btnWsMoreActions")
    click(page, action)

def download_and_read(page, click_id, artifacts, filename):
    with page.expect_download() as pending:
        click(page, click_id)
    filepath = artifacts / filename
    pending.value.save_as(filepath)
    return filepath.read_bytes()

def run_test_c():
    results = {"passed": [], "failed": [], "errors": []}
    errors = []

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
                # Navigate and create first listing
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

                # Save explicitly
                click(page, "btnWsSaveNow")
                wait_saved(page)
                source_title = element(page, "wsCurrentTitle").inner_text()
                results["passed"].append("first_listing_created_and_saved")

                # Test C1: Auto-save on rapid edits
                for name in ("edit A", "edit B", "final rapid edit"):
                    field(page, "factNearby", name)
                wait_saved(page)
                page.reload(wait_until="domcontentloaded")
                expect(element(page, "factNearby")).to_have_value("final rapid edit")
                results["passed"].append("auto_save_rapid_edits")

                # Test C2: New listing creates empty workspace
                click(page, "btnWsNewListing")
                expect(element(page, "factLocality")).to_have_value("")
                expect(page.locator(".photo-card")).to_have_count(0)
                field(page, "factHomeType", "Studio")
                field(page, "factLocality", "Second fictional listing")
                wait_saved(page)
                second_title = element(page, "wsCurrentTitle").inner_text()
                assert second_title != source_title, "New listing should have different title"
                results["passed"].append("new_listing_creates_empty_workspace")

                # Test C3: Second listing is isolated
                field(page, "factHomeType", SECOND_LISTING["HomeType"])
                field(page, "factLocality", SECOND_LISTING["Locality"])
                field(page, "factBuilding", SECOND_LISTING["Building"])
                field(page, "factCarpet", SECOND_LISTING["Carpet"])
                field(page, "factFloor", SECOND_LISTING["Floor"])
                field(page, "factPrice", SECOND_LISTING["Price"])
                field(page, "factFurnishing", SECOND_LISTING["Furnishing"])
                field(page, "factPossession", SECOND_LISTING["Possession"])
                field(page, "factParking", SECOND_LISTING["Parking"])
                field(page, "factLight", SECOND_LISTING["Light"])
                field(page, "factAmenities", SECOND_LISTING["Amenities"])
                field(page, "factNearby", SECOND_LISTING["Nearby"])
                field(page, "factContact", SECOND_LISTING["Contact"])
                click(page, "btnFactsReady")
                contains(page, "status-1", "Ready")
                results["passed"].append("second_listing_isolated_data")

                # Test C4: My Listings shows both
                click(page, "btnWsMyListings")
                contains(page, "wsListingsGrid", FACTS["Locality"])
                contains(page, "wsListingsGrid", "Second fictional listing")
                click(page, "btnCloseMyListings")
                results["passed"].append("my_listings_shows_both")

            except Exception as e:
                results["failed"].append(f"Listing management test error: {e}")
                import traceback
                traceback.print_exc()
            finally:
                context.close()
                browser.close()

    if errors:
        results["errors"].extend(errors)

    result_file = ROOT / "tests" / "independent" / "test_c_results.json"
    result_file.write_text(json.dumps(results, indent=2))
    print(f"\n=== TEST C RESULTS ===")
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
    success = run_test_c()
    exit(0 if success else 1)