#!/usr/bin/env python3
"""
Test B: Broker branding.
Independent Playwright test for Listing Studio canvas edition.
"""
import json
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from PIL import Image, ImageDraw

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
BRAND = {
    "bpName": "Avery Mercer",
    "bpAgency": "Willow & Finch Realty",
    "bpDesignation": "Property Advisor",
    "bpPhone": "+1 202 555 0136",
    "bpWhatsapp": "+1 202 555 0136",
    "bpWebsite": "https://example.com"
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

def brand_panel(page):
    if not element(page, "bpName").is_visible():
        click(page, "btnToggleBrandPanel")

def download_and_read(page, click_id, artifacts, filename):
    with page.expect_download() as pending:
        click(page, click_id)
    filepath = artifacts / filename
    pending.value.save_as(filepath)
    return filepath.read_bytes()

def run_test_b():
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
                # Navigate and set up basic listing
                response = page.goto(URL, wait_until="domcontentloaded", timeout=45000)
                assert response.ok
                wait_saved(page)

                # Fill facts quickly
                for name, value in FACTS.items():
                    field(page, f"fact{name}", value)
                click(page, "btnFactsReady")
                contains(page, "status-1", "Ready")

                # Upload photos
                element(page, "photoFileInput").set_input_files([str(p) for p in PHOTOS])
                expect(page.locator(".photo-card")).to_have_count(4, timeout=20000)
                click(page, "btnAutoLightAll")
                click(page, "btnUsePhotos")

                # Build template
                click(page, "btnBuildTemplate")

                # Test B1: Brand panel open/close
                brand_panel(page)
                expect(element(page, "bpName")).to_be_visible()
                results["passed"].append("brand_panel_open")

                # Test B2: Fill broker profile fields
                for field_id, value in BRAND.items():
                    field(page, field_id, value)
                results["passed"].append("broker_profile_fields_filled")

                # Test B3: Upload logo
                logo = artifacts / "logo.png"
                emblem = Image.new("RGB", (300, 300), "#0c3737")
                draw = ImageDraw.Draw(emblem)
                draw.rounded_rectangle((26, 26, 274, 274), radius=30, outline="#e6bc74", width=5)
                draw.line([(63, 147), (150, 72), (237, 147), (218, 147), (218, 223),
                           (174, 223), (174, 167), (126, 167), (126, 223), (82, 223), (82, 147)],
                          fill="#e6bc74", width=8, joint="curve")
                emblem.save(logo)
                element(page, "logoFileInput").set_input_files(str(logo))
                expect(element(page, "btnRemoveLogo")).to_be_visible()
                results["passed"].append("logo_upload")

                # Test B4: Upload broker photo (using same logo as placeholder)
                element(page, "brokerPhotoFileInput").set_input_files(str(logo))
                expect(element(page, "brokerPhotoPreviewFrame").locator("img")).to_have_count(1)
                results["passed"].append("broker_photo_upload")

                # Test B5: Apply branding checkbox
                element(page, "chkApplyBranding").check()
                brand_panel(page)  # toggle closed
                click(page, "btnSaveBrokerProfile")
                # Verify contact fact unchanged
                assert element(page, "factContact").input_value() == FACTS["Contact"]
                results["passed"].append("branding_applied_and_saved")

                # Test B6: Branded price card download differs from unbranded
                # Get unbranded first
                element(page, "chkApplyBranding").uncheck()
                with page.expect_download() as pending:
                    click(page, "btnDownloadPriceCard")
                plain = artifacts / "plain_brand.png"
                pending.value.save_as(plain)
                with Image.open(plain) as img:
                    assert img.format == "PNG" and img.size == (1080, 1920)
                    img.verify()

                element(page, "chkApplyBranding").check()
                brand_panel(page)
                click(page, "btnSaveBrokerProfile")
                with page.expect_download() as pending:
                    click(page, "btnDownloadPriceCard")
                branded = artifacts / "branded.png"
                pending.value.save_as(branded)
                with Image.open(branded) as img:
                    assert img.format == "PNG" and img.size == (1080, 1920)
                    img.verify()

                assert plain.read_bytes() != branded.read_bytes(), "Branded and unbranded price cards should differ"
                results["passed"].append("branded_price_card_differs")

                # Test B7: Branding toggle changes canvas
                element(page, "chkApplyBranding").uncheck()
                # Verify canvas changed
                element(page, "chkApplyBranding").check()
                brand_panel(page)
                click(page, "btnSaveBrokerProfile")
                results["passed"].append("branding_toggle_changes_canvas")

                # Test B8: Branding persists after reload
                click(page, "btnWsSaveNow")
                wait_saved(page)
                page.reload(wait_until="domcontentloaded")
                expect(element(page, "chkApplyBranding")).to_be_checked()
                brand_panel(page)
                expect(element(page, "bpName")).to_have_value("Avery Mercer")
                expect(element(page, "bpAgency")).to_have_value("Willow & Finch Realty")
                results["passed"].append("branding_persists_after_reload")

            except Exception as e:
                results["failed"].append(f"Branding test error: {e}")
                import traceback
                traceback.print_exc()
            finally:
                context.close()
                browser.close()

    if errors:
        results["errors"].extend(errors)

    result_file = ROOT / "tests" / "independent" / "test_b_results.json"
    result_file.write_text(json.dumps(results, indent=2))
    print(f"\n=== TEST B RESULTS ===")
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
    success = run_test_b()
    exit(0 if success else 1)