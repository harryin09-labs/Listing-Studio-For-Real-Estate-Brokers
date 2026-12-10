#!/usr/bin/env python3
"""
Test D: Backup and restore.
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

def extra(page, action_id):
    click(page, "btnWsMoreActions")
    click(page, action_id)

def download_via_extra(page, action_id, artifacts, filename):
    with page.expect_download() as pending:
        extra(page, action_id)
    filepath = artifacts / filename
    pending.value.save_as(filepath)
    return filepath

def run_test_d():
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
                # Navigate and create listing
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
                source_title = element(page, "wsCurrentTitle").inner_text()
                print(f"Source title: '{source_title}'")
                results["passed"].append("listing_created_for_backup")

                # Test D1: Export backup (using extra action)
                backup_path = download_via_extra(page, "actExportBackup", artifacts, "project.listingstudio.zip")
                import zipfile
                with zipfile.ZipFile(backup_path) as archive:
                    assert archive.testzip() is None, "Backup ZIP should be valid"
                    manifest = json.loads(archive.read("listing-project.json"))
                    # Just verify it has assets (count may vary)
                    assert len(manifest["assets"]) >= 4, f"Expected at least 4 assets, got {len(manifest['assets'])}"
                results["passed"].append("backup_export_valid")

                # Test D2: Create second listing and restore backup
                click(page, "btnWsNewListing")
                expect(element(page, "factLocality")).to_have_value("")
                expect(page.locator(".photo-card")).to_have_count(0)
                field(page, "factHomeType", "Studio")
                field(page, "factLocality", "Second fictional listing")
                wait_saved(page)
                second_title = element(page, "wsCurrentTitle").inner_text()
                print(f"Second title: '{second_title}'")
                assert second_title != source_title

                # Import backup
                element(page, "importBackupFileInput").set_input_files(str(backup_path))
                contains(page, "msg-1", "Restored backup")
                expect(page.locator(".photo-card")).to_have_count(4)
                expect(element(page, "factLocality")).to_have_value(FACTS["Locality"])
                imported_title = element(page, "wsCurrentTitle").inner_text()
                print(f"Imported title: '{imported_title}'")
                # The imported title should contain the locality from the original listing
                assert FACTS["Locality"] in imported_title, f"Restored title should contain original locality. Got: {imported_title}"
                results["passed"].append("backup_restore_works")

                # Test D3: Corrupted ZIP rejected
                invalid_zip = artifacts / "corrupted.zip"
                invalid_zip.write_bytes(backup_path.read_bytes()[:-30])
                element(page, "importBackupFileInput").set_input_files(str(invalid_zip))
                contains(page, "msg-workspace", "ZIP")
                current_title = element(page, "wsCurrentTitle").inner_text()
                assert current_title == imported_title, "Workspace should not change on invalid ZIP"
                results["passed"].append("corrupted_zip_rejected")

                # Test D4: Foreign asset reference rejected (cross-listing protection)
                foreign_zip = artifacts / "foreign.zip"
                with zipfile.ZipFile(backup_path) as original, zipfile.ZipFile(foreign_zip, "w", zipfile.ZIP_STORED) as corrupted:
                    for name in original.namelist():
                        if name == "listing-project.json":
                            manifest["listing"]["state"]["photos"][0]["origAssetId"] = "unlisted-original"
                            corrupted.writestr(name, json.dumps(manifest))
                        else:
                            corrupted.writestr(name, original.read(name))
                element(page, "importBackupFileInput").set_input_files(str(foreign_zip))
                contains(page, "msg-workspace", "asset reference is invalid")
                current_title = element(page, "wsCurrentTitle").inner_text()
                assert current_title == imported_title, "Workspace should not change on foreign ZIP"
                results["passed"].append("foreign_reference_rejected")

            except Exception as e:
                results["failed"].append(f"Backup test error: {e}")
                import traceback
                traceback.print_exc()
            finally:
                context.close()
                browser.close()

    if errors:
        results["errors"].extend(errors)

    result_file = ROOT / "tests" / "independent" / "test_d_results.json"
    result_file.write_text(json.dumps(results, indent=2))
    print(f"\n=== TEST D RESULTS ===")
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
    success = run_test_d()
    exit(0 if success else 1)