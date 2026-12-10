#!/usr/bin/env python3
"""
Test G: Price card, reel and ZIP exports.
Independent Playwright test for Listing Studio canvas edition.
"""
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import zipfile
import io
from PIL import Image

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

def download_file(page, click_id, artifacts, filename):
    with page.expect_download() as pending:
        click(page, click_id)
    filepath = artifacts / filename
    pending.value.save_as(filepath)
    return filepath

def run_test_g():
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
            page.set_default_timeout(60000)  # Increase timeout for reel export
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda entry: errors.append(entry.text) if entry.type == "error" else None)

            try:
                # Create complete listing with branding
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

                # Basic branding for branded exports
                if not element(page, "bpName").is_visible():
                    click(page, "btnToggleBrandPanel")
                field(page, "bpName", "Test Broker")
                field(page, "bpAgency", "Test Agency")
                field(page, "bpDesignation", "Agent")
                field(page, "bpPhone", "+1 202 555 0136")
                field(page, "bpWhatsapp", "+1 202 555 0136")
                field(page, "bpWebsite", "https://example.com")
                element(page, "chkApplyBranding").check()
                click(page, "btnSaveBrokerProfile")
                if element(page, "bpName").is_visible():
                    click(page, "btnToggleBrandPanel")

                # Test G1: Price card download (unbranded)
                element(page, "chkApplyBranding").uncheck()
                price_card_unbranded = download_file(page, "btnDownloadPriceCard", artifacts, "price_card_unbranded.png")
                with Image.open(price_card_unbranded) as img:
                    assert img.format == "PNG" and img.size == (1080, 1920)
                    img.verify()
                results["passed"].append("price_card_unbranded_download")

                # Test G2: Price card download (branded)
                element(page, "chkApplyBranding").check()
                price_card_branded = download_file(page, "btnDownloadPriceCard", artifacts, "price_card_branded.png")
                with Image.open(price_card_branded) as img:
                    assert img.format == "PNG" and img.size == (1080, 1920)
                    img.verify()
                assert price_card_unbranded.read_bytes() != price_card_branded.read_bytes()
                results["passed"].append("price_card_branded_download")

                # Test G3: Reel export - use longer timeout
                # Navigate to station 6 (reel editor) first
                page.locator('.station-dot[data-target="station-6"]').click()
                page.wait_for_timeout(500)
                click(page, "btnExportReel")
                expect(element(page, "msg-6")).to_contain_text("Reel exported", timeout=60000)
                expect(element(page, "btnStaleJumpReel")).to_be_hidden()
                reel_file = download_file(page, "btnDownloadReelLeft", artifacts, "reel.mp4")
                assert reel_file.stat().st_size > 0, "Reel file should not be empty"
                
                # Verify reel has video and audio streams using ffprobe
                import subprocess, json as json_mod
                probe_result = subprocess.run(
                    ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(reel_file)],
                    capture_output=True, text=True
                )
                streams = json_mod.loads(probe_result.stdout)["streams"]
                assert any(s.get("width") == 1080 and s.get("height") == 1920 for s in streams), "Reel should have 1080x1920 video"
                assert any(s.get("codec_type") == "audio" for s in streams), "Reel should have audio track"
                results["passed"].append("reel_export_valid")

                # Test G4: ZIP package download
                element(page, "chkIncludeValReportInZip").check()
                zip_file = download_file(page, "btnDownloadZip", artifacts, "listing.zip")
                with zipfile.ZipFile(zip_file) as archive:
                    assert archive.testzip() is None, "ZIP should be valid"
                    entries = archive.namelist()
                    print(f"ZIP entries: {entries}")
                    assert "price-card.png" in entries, "ZIP should contain price-card.png"
                    assert "listing-kit.txt" in entries, "ZIP should contain listing-kit.txt"
                    assert "broker-profile.txt" in entries, "ZIP should contain broker-profile.txt"
                    # Check for reel file
                    reel_entries = [e for e in entries if e.startswith("reel.")]
                    assert len(reel_entries) > 0, "ZIP should contain reel file"
                    # Verify reel content matches
                    reel_bytes = archive.read(reel_entries[0])
                    assert reel_bytes == reel_file.read_bytes(), "ZIP reel should match downloaded reel"
                    # Check for validation report
                    val_entries = [e for e in entries if "validation" in e.lower()]
                    assert len(val_entries) > 0, "ZIP should contain validation report"
                    # Verify content
                    assert FACTS["Locality"] in archive.read("listing-kit.txt").decode(), "listing-kit should contain locality"
                    assert "Test Broker" in archive.read("broker-profile.txt").decode(), "broker-profile should contain broker name"
                    with Image.open(io.BytesIO(archive.read("price-card.png"))) as img:
                        assert img.size == (1080, 1920)
                        img.verify()
                results["passed"].append("zip_package_valid")

                # Test G5: Reel playback verification (basic)
                mime = element(page, "exportedReelVideo").evaluate("video => fetch(video.src).then(r => r.blob()).then(b => b.type)")
                page.route("**/downloaded-reel", lambda route: route.fulfill(path=str(reel_file), content_type=mime))
                page.evaluate("""async () => {
                    const video = document.createElement('video');
                    video.muted = true;
                    video.src = '/downloaded-reel';
                    await video.play();
                    document.body.append(video);
                }""")
                page.wait_for_function("document.body.lastElementChild.currentTime > 0.2")
                page.evaluate("document.body.lastElementChild.remove()")
                results["passed"].append("reel_playback_works")

            except Exception as e:
                results["failed"].append(f"Export test error: {e}")
                import traceback
                traceback.print_exc()
            finally:
                context.close()
                browser.close()

    if errors:
        results["errors"].extend(errors)

    result_file = ROOT / "tests" / "independent" / "test_g_results.json"
    result_file.write_text(json.dumps(results, indent=2))
    print(f"\n=== TEST G RESULTS ===")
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
    success = run_test_g()
    exit(0 if success else 1)