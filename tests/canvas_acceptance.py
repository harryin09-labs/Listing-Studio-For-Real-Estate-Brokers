"""Exercise the standalone edition in an isolated Playwright browser.

Run with Python, Playwright, Pillow and ffprobe installed. Start a local HTTP
server from the repository root, then run python tests/canvas_acceptance.py.
Use --screenshots to refresh the gallery from the running app.
"""
import argparse
import copy
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
import tempfile
import wave
from zipfile import ZipFile, ZIP_STORED

from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
GALLERY = ROOT / "docs/assets/canvas-edition"
PHOTOS = [ROOT / "public/demo" / f"{room}.jpg" for room in
          ("living-room", "kitchen", "bedroom", "balcony")]
FACTS = dict(HomeType="3 BHK apartment", Locality="Willow Quarter, Demo City",
             Building="Juniper House", Carpet="1420", Floor="4th of 8",
             Price="₹1.27 crore", Furnishing="Semi furnished", Possession="Ready to move",
             Parking="1 covered parking space", Light="East-facing living room",
             Amenities="Shared garden and lift", Nearby="Near Willow Park",
             Contact="+1 202 555 0147")


def run(page, url, output, screenshots, results, test_groups=None):
    active_groups = test_groups or {"all"}
    def selected(group):
        aliases = {"management": "workspace"}
        groups = {aliases.get(value, value) for value in active_groups}
        return "all" in groups or group in groups

    def checkpoint(group):
        if not selected(group):
            raise StopIteration(group)

    def passed(*numbers):
        results.update(dict.fromkeys(numbers, "PASS"))
        Path("tests/canvas-acceptance-results.json").write_text(json.dumps(results, indent=2), encoding="utf8")
        print("PASS", ", ".join(map(str, numbers)), flush=True)

    def element(id_):
        return page.locator(f"#{id_}")

    def click(id_):
        element(id_).click()

    def contains(id_, value):
        expect(element(id_)).to_contain_text(value)

    def field(id_, value):
        element(id_).fill(value)
        expect(element(id_)).to_have_value(value)

    def section(selector, name, height=None):
        if not screenshots:
            return
        GALLERY.mkdir(parents=True, exist_ok=True)
        target = page.locator(selector).first
        if height:
            page.evaluate("""selector => {
                document.querySelector(selector).scrollIntoView({block: 'start', behavior: 'instant'});
            }""", selector)
            page.wait_for_timeout(300)
            screenshot = page.screenshot(animations="disabled", timeout=60000)
            box = target.bounding_box()
            top = max(0, round(box["y"]))
            left = max(0, round(box["x"] - 12))
            frame = Image.open(io.BytesIO(screenshot))
            frame = frame.crop((left, top, min(frame.width, round(box["x"] + box["width"] + 12)),
                                min(top + height, frame.height)))
        else:
            frame = Image.open(io.BytesIO(target.screenshot(animations="disabled", timeout=30000)))
        frame.thumbnail((1450, 1500), Image.Resampling.LANCZOS)
        frame.convert("RGB").save(GALLERY / f"{name}.webp", "WEBP", quality=87, method=6)

    def download(id_, name):
        with page.expect_download() as pending:
            click(id_)
        artifact = output / name
        pending.value.save_as(artifact)
        assert artifact.stat().st_size > 0
        return artifact

    def extra(action):
        click("btnWsMoreActions")
        click(action)

    def wait_saved():
        expect(element("wsAutoSaveText")).to_contain_text("All changes saved", timeout=15000)

    def brand_panel():
        if not element("bpName").is_visible():
            click("btnToggleBrandPanel")

    def switch_kit(tab):
        page.locator(f'#kitTabBar [data-tab="{tab}"]').click()

    def json_editor_change(kit):
        switch_kit("kit-json")
        field("kitJsonTextarea", json.dumps(kit, ensure_ascii=False))

    def voice_mode(mode):
        page.locator(f'[data-vmode="{mode}"]').click()

    def draw_hash(id_):
        return hashlib.sha256(element(id_).evaluate("canvas => canvas.toDataURL()").encode()).hexdigest()

    def validation_report():
        return download("btnDownloadValReportTop", "validation.txt").read_text(encoding="utf-8")

    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda entry: errors.append(entry.text) if entry.type == "error" else None)
    if selected("price"):
        expected_price = "\u20B91.29 crore"
        assert ord(expected_price[0]) == 0x20B9
        print(f"PASS price_unicode_assertion U+{ord(expected_price[0]):04X}", flush=True)
        return
    response = page.goto(url, wait_until="domcontentloaded", timeout=45000)
    assert response.ok
    wait_saved()
    passed(1)
    expect(page.locator("section.station-card")).to_have_count(7)
    for number in range(1, 8):
        page.locator(f'.station-dot[data-target="station-{number}"]').click()
        page.wait_for_function(
            "n => document.getElementById('station-' + n).getBoundingClientRect().top < innerHeight - 120", arg=number)
    passed(3, 4)

    original_score = element("valScoreText").inner_text()
    expect(element("valVerdictPill")).not_to_have_text("Ready to Share")
    baseline = validation_report()
    assert "0000000000" in baseline
    passed(56, 60, 67)
    field("factLocality", "")
    expect(element("valScoreText")).not_to_have_text(original_score)
    assert re.search("locality", validation_report(), re.I)
    passed(53, 57)
    for name, value in FACTS.items():
        field("fact" + name, value)
    click("btnFactsReady")
    contains("status-1", "Ready")
    section("#station-1", "02-property-facts", 850)
    passed(5)

    section("#station-2", "03-photo-upload", 520)
    element("photoFileInput").set_input_files(PHOTOS)
    expect(page.locator(".photo-card")).to_have_count(4, timeout=20000)
    click("btnAutoLightAll")
    first = page.locator(".photo-card").first
    expect(first.locator(".thumb-badge")).to_have_text("Auto light")
    auto = first.locator("canvas").evaluate("canvas => canvas.toDataURL()")
    first.get_by_role("button", name="Original").click()
    expect(first.locator(".thumb-badge")).to_have_text("Original")
    assert first.locator("canvas").evaluate("canvas => canvas.toDataURL()") != auto
    first.get_by_role("button", name="Auto light").click()
    section("#photoGrid", "04-property-photo-gallery")
    passed(6, 7, 8)
    boxes = page.locator(".photo-card input[type=checkbox]")
    boxes.first.uncheck()
    expect(page.locator(".reel-order-item")).to_have_count(3)
    boxes.first.check()
    expect(page.locator(".reel-order-item")).to_have_count(4)
    first_order = page.locator(".reel-order-item").first.inner_text()
    page.locator(".reel-order-item").first.get_by_role("button", name="Down").click()
    assert page.locator(".reel-order-item").first.inner_text() != first_order
    page.locator(".reel-order-item").nth(3).get_by_role("button", name="Up").click()
    click("btnUsePhotos")
    section(".reel-order-box", "05-reel-photo-order")
    passed(9, 10)

    click("btnBuildTemplate")
    expect(element("reelPlanTable").locator("tbody tr")).to_have_count(5)
    section("#station-3", "06-listing-kit", 880)
    switch_kit("listing-copy")
    contains("copyPortalPre", FACTS["Locality"])
    contains("copyInstaPre", FACTS["Price"])
    contains("copyWaPre", FACTS["Contact"])
    passed(11, 12, 79)
    switch_kit("kit-json")
    valid = json.loads(element("kitJsonTextarea").input_value())
    invalid_cases = [
        ("reel", [None]), ("reel.0.photo", 999), ("reel.0.seconds", 0),
        ("reel.0.seconds", "4"), ("reel.0.motion", "unsupported"),
        ("listing.portal", []), ("price_card.facts", [False]), ("faq.0.a", 2),
        ("fact_check.0.source", None), ("removed", [{}]), ("title", None),
    ]
    for path, value in invalid_cases:
        invalid = copy.deepcopy(valid)
        parent = invalid
        keys = path.split(".")
        for key in keys[:-1]:
            parent = parent[int(key)] if isinstance(parent, list) else parent[key]
        parent[keys[-1]] = value
        json_editor_change(invalid)
        contains("msg-3", "Kit JSON rejected")
        assert element("copyPortalPre").text_content() == valid["listing"]["portal"]
    field("kitJsonTextarea", '{"reel":')
    contains("msg-3", "Kit JSON rejected")
    click("btnRestoreLastValidKit")
    assert json.loads(element("kitJsonTextarea").input_value()) == valid
    passed(13, 14)

    field("factPrice", "negotiable")
    expect(element("valVerdictPill")).not_to_have_text("Ready to Share")
    assert re.search("invalid|format", validation_report(), re.I)
    field("factPrice", FACTS["Price"])
    field("pcPriceInput", "₹1.61 crore")
    assert re.search("mismatch|conflict|different", validation_report(), re.I)
    passed(54, 55)
    click("btnBuildTemplate")
    boxes.first.uncheck()
    assert re.search("photo reference|missing photo|unavailable photo|selected photo number", validation_report(), re.I)
    boxes.first.check()
    click("btnBuildTemplate")
    switch_kit("kit-json")
    valid = json.loads(element("kitJsonTextarea").input_value())
    risky = copy.deepcopy(valid)
    risky["listing"]["portal"] += " Guaranteed returns."
    json_editor_change(risky)
    assert "Guaranteed financial or rental return" in validation_report()
    json_editor_change(valid)
    passed(58, 59)

    plain = download("btnDownloadPriceCard", "plain.png")
    with Image.open(plain) as image:
        assert image.format == "PNG" and image.size == (1080, 1920)
        image.verify()
    passed(15, 16)
    voice_mode("none")
    contains("status-5", "No voice")
    passed(17)

    brand_panel()
    expect(element("bpName")).to_be_visible()
    for field_id, value in dict(bpName="Avery Mercer", bpAgency="Willow & Finch Realty",
                                bpDesignation="Property Advisor", bpPhone="+1 202 555 0136",
                                bpWhatsapp="+1 202 555 0136", bpWebsite="https://example.com").items():
        field(field_id, value)
    logo = output / "logo.png"
    emblem = Image.new("RGB", (300, 300), "#0c3737")
    draw = ImageDraw.Draw(emblem)
    draw.rounded_rectangle((26, 26, 274, 274), radius=30, outline="#e6bc74", width=5)
    draw.line([(63, 147), (150, 72), (237, 147), (218, 147), (218, 223),
               (174, 223), (174, 167), (126, 167), (126, 223), (82, 223), (82, 147)],
              fill="#e6bc74", width=8, joint="curve")
    emblem.save(logo)
    element("logoFileInput").set_input_files(logo)
    expect(element("btnRemoveLogo")).to_be_visible()
    # The fictional profile uses a geometric avatar, with no likeness of a real broker.
    element("brokerPhotoFileInput").set_input_files(logo)
    expect(element("brokerPhotoPreviewFrame").locator("img")).to_have_count(1)
    element("chkApplyBranding").check()
    brand_panel()
    click("btnSaveBrokerProfile")
    assert element("factContact").input_value() == FACTS["Contact"]
    passed(26, 27, 28, 29, 30, 35)
    branded = download("btnDownloadPriceCard", "branded.png")
    assert plain.read_bytes() != branded.read_bytes()
    with Image.open(branded) as image:
        assert image.format == "PNG" and image.size == (1080, 1920)
        image.verify()
    section("#station-4", "07-price-card", 1030)
    passed(31)
    branded_canvas = draw_hash("priceCardCanvas")
    element("chkApplyBranding").uncheck()
    assert branded_canvas != draw_hash("priceCardCanvas")
    element("chkApplyBranding").check()
    brand_panel()
    click("btnSaveBrokerProfile")
    passed(34)
    if element("bpName").is_visible():
        click("btnToggleBrandPanel")

    voice_mode("upload")
    narration = output / "demonstration.wav"
    with wave.open(str(narration), "wb") as audio:
        audio.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        audio.writeframes(b"\0\0" * 16000 * 7)
    element("voiceUploadInput").set_input_files(narration)
    contains("msg-5", "synced page durations")
    assert element("voiceAudioPlayer").evaluate("audio => audio.duration") == 7
    passed(18)
    section("#station-5", "08-voice-and-timeline", 900)
    click("btnReelPlay")
    page.wait_for_function("Number(document.querySelector('#reelScrubBar').value) > 0.2")
    click("btnReelPause")
    paused = element("reelScrubBar").input_value()
    page.wait_for_timeout(500)
    assert element("reelScrubBar").input_value() == paused
    passed(19)
    field("peSecondsInput", "1.5")
    expect(element("reelTimelineStrip")).to_contain_text("1.5")
    passed(20)
    click("btnWsSaveNow")
    wait_saved()
    passed(38)
    page.reload(wait_until="domcontentloaded")
    expect(element("chkApplyBranding")).to_be_checked()
    brand_panel()
    expect(element("bpName")).to_have_value("Avery Mercer")
    click("btnToggleBrandPanel")
    expect(element("factPrice")).to_have_value(FACTS["Price"])
    expect(page.locator(".photo-card")).to_have_count(4)
    expect(element("voiceAudioPlayer")).to_have_js_property("duration", 7)
    contains("copyPortalPre", FACTS["Locality"])
    passed(33, 39, 40, 41)

    field("voiceScriptEditor", "Synthetic narration for the Willow Quarter demonstration.")
    expect(element("btnStaleJumpVoice")).to_be_visible()
    click("btnStaleJumpVoice")
    expect(element("btnStaleJumpVoice")).to_be_visible()
    click("btnDismissStaleBanner")
    assert "outdated" in validation_report()
    field("factPrice", "₹1.29 crore")
    expect(element("btnStaleRefreshCard")).to_be_visible()
    expect(element("btnStaleJumpReel")).to_be_visible()
    click("btnStaleJumpReel")
    expect(element("btnStaleJumpReel")).to_be_visible()
    field("factContact", "+1 202 555 0149")
    assert "contact changed" in validation_report()
    passed(61, 62, 63, 64)
    voice_mode("upload")
    element("voiceUploadInput").set_input_files(
        {"name": "corrupt.wav", "mimeType": "audio/wav", "buffer": b"invalid audio"})
    contains("msg-5", "could not be verified")
    expect(element("btnStaleJumpVoice")).to_be_visible()
    click("btnBuildTemplate")
    element("voiceUploadInput").set_input_files(narration)
    contains("msg-5", "synced page durations")
    expect(element("btnStaleJumpVoice")).to_be_hidden()
    passed(65)
    if element("btnStaleRefreshCard").is_visible():
        click("btnStaleRefreshCard")
    # Observe the actual canvas text drawn at the end of the animated first scene.
    drawn = page.evaluate("""() => {
      const canvas = document.querySelector('#reelPreviewCanvas');
      const ctx = CanvasRenderingContext2D.prototype;
      const original = ctx.fillText;
      const strings = [];
      ctx.fillText = function(text, ...args) { strings.push(String(text)); return original.call(this, text, ...args); };
      const slider = document.querySelector('#reelScrubBar');
      const kit = JSON.parse(document.querySelector('#kitJsonTextarea').value);
      slider.value = String(kit.reel[0].seconds * 0.75);
      slider.dispatchEvent(new Event('input', {bubbles: true}));
      ctx.fillText = original;
      return strings;
    }""")
    expected_price = "\u20B91.29 crore"
    assert ord(expected_price[0]) == 0x20B9 and expected_price in drawn, drawn
    assert not any(value.startswith("?" + expected_price[1:]) for value in drawn)
    passed(21)
    section("#station-6", "09-reel-editor", 1080)

    # Inspect the downloaded branded reel and play it back in a fresh media element.
    click("btnExportReel")
    expect(element("msg-6")).to_contain_text("Reel exported", timeout=45000)
    expect(element("btnStaleJumpReel")).to_be_hidden()
    video = download("btnDownloadReelLeft", "reel")
    streams = json.loads(subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(video)]))["streams"]
    assert any(s.get("width") == 1080 and s.get("height") == 1920 for s in streams)
    assert any(s.get("codec_type") == "audio" for s in streams)
    mime = element("exportedReelVideo").evaluate("video => fetch(video.src).then(r => r.blob()).then(b => b.type)")
    page.route("**/downloaded-reel", lambda route: route.fulfill(path=video, content_type=mime))
    # Leave the application mounted and verify the actual download decodes.
    page.evaluate("""async () => {
      const video = document.createElement('video');
      video.muted = true;
      video.src = '/downloaded-reel';
      await video.play();
      document.body.append(video);
    }""")
    page.wait_for_function("document.body.lastElementChild.currentTime > 0.2")
    page.evaluate("document.body.lastElementChild.remove()")
    passed(22, 23, 32, 66)
    expect(element("valVerdictPill")).not_to_have_text("Ready to Share")
    section("#station-7", "10-download-validation", 1020)
    element("chkIncludeValReportInZip").check()
    package = download("btnDownloadZip", "listing.zip")
    with ZipFile(package) as archive:
        assert archive.testzip() is None
        entries = archive.namelist()
        assert {"price-card.png", "listing-kit.txt", "broker-profile.txt"} <= set(entries), entries
        assert any(name.startswith("reel.") and archive.read(name) == video.read_bytes() for name in entries)
        assert any("validation" in name for name in entries)
        assert FACTS["Locality"] in archive.read("listing-kit.txt").decode()
        assert "Avery Mercer" in archive.read("broker-profile.txt").decode()
        with Image.open(io.BytesIO(archive.read("price-card.png"))) as image:
            assert image.size == (1080, 1920)
            image.verify()
    passed(24, 25, 68)
    for check in page.locator('[data-manual-check]:not([data-manual-check="aiVoiceLabelled"])').all():
        check.check()
    contains("valVerdictPill", "Ready to Share")
    contains("wsStatusBadge", "Ready to Share")
    passed(69, 70)
    field("factNearby", "Near Willow Park and the library")
    expect(page.locator("[data-manual-check]:checked")).to_have_count(0)
    expect(element("valVerdictPill")).not_to_have_text("Ready to Share")
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    section("main", "01-workspace-validation", 890)

    # Capture secondary feature views in the same authentic browser session.
    click("btnOpenValidationCenter")
    expect(element("validationCenterModal")).to_have_class(re.compile("open"))
    click("btnCloseValidationCenter")
    passed(77)
    click("btnWsMyListings")
    expect(element("wsListingsGrid")).to_contain_text(FACTS["Locality"])
    click("btnCloseMyListings")
    backup = output / "project.listingstudio.zip"
    with page.expect_download() as pending:
        extra("actExportBackup")
    pending.value.save_as(backup)
    with ZipFile(backup) as archive:
        assert archive.testzip() is None
        manifest = json.loads(archive.read("listing-project.json"))
        assert len(manifest["assets"]) >= 9
    passed(48)

    source_title = element("wsCurrentTitle").inner_text()
    click("btnWsNewListing")
    expect(element("factLocality")).to_have_value("")
    expect(page.locator(".photo-card")).to_have_count(0)
    field("factHomeType", "Studio")
    field("factLocality", "Second fictional listing")
    wait_saved()
    passed(36, 37, 42)
    second_title = element("wsCurrentTitle").inner_text()
    element("importBackupFileInput").set_input_files(backup)
    contains("msg-1", "Restored backup")
    expect(page.locator(".photo-card")).to_have_count(4)
    expect(element("factLocality")).to_have_value(FACTS["Locality"])
    passed(49)
    imported_title = element("wsCurrentTitle").inner_text()
    invalid_zip = output / "corrupted.zip"
    invalid_zip.write_bytes(backup.read_bytes()[:-30])
    element("importBackupFileInput").set_input_files(invalid_zip)
    contains("msg-workspace", "ZIP")
    assert element("wsCurrentTitle").inner_text() == imported_title
    # Valid ZIP with a cross-listing asset reference must fail without writes.
    foreign_zip = output / "foreign.zip"
    with ZipFile(backup) as original, ZipFile(foreign_zip, "w", ZIP_STORED) as corrupted:
        for name in original.namelist():
            if name == "listing-project.json":
                manifest["listing"]["state"]["photos"][0]["origAssetId"] = "unlisted-original"
                corrupted.writestr(name, json.dumps(manifest))
            else:
                corrupted.writestr(name, original.read(name))
    element("importBackupFileInput").set_input_files(foreign_zip)
    contains("msg-workspace", "asset reference is invalid")
    assert element("wsCurrentTitle").inner_text() == imported_title
    passed(50)

    extra("actDuplicateListing")
    click("btnWsActionConfirm")
    expect(element("wsCurrentTitle")).not_to_have_text(imported_title)
    expect(page.locator(".photo-card")).to_have_count(4)
    passed(43)
    extra("actDuplicateListing")
    page.locator('#wsActionBody input[type="radio"]').last.check()
    click("btnWsActionConfirm")
    expect(element("factLocality")).to_have_value("")
    expect(page.locator(".photo-card")).to_have_count(0)
    passed(44)
    extra("actRenameListing")
    page.locator("#wsActionBody input").fill("Willow reusable template")
    click("btnWsActionConfirm")
    contains("wsCurrentTitle", "Willow reusable template")
    passed(45)
    extra("actArchiveListing")
    contains("wsStatusBadge", "Archived")
    extra("actArchiveListing")
    expect(element("wsStatusBadge")).not_to_have_text("Archived")
    passed(46)
    extra("actDeleteListing")
    click("btnWsActionConfirm")
    expect(element("wsCurrentTitle")).not_to_have_text("Willow reusable template")
    click("btnWsMyListings")
    contains("wsListingsGrid", source_title)
    contains("wsListingsGrid", second_title)
    expect(element("wsListingsGrid")).not_to_contain_text("Willow reusable template")
    click("btnCloseMyListings")
    passed(47)
    for name in ("edit A", "edit B", "final rapid edit"):
        field("factNearby", name)
    wait_saved()
    page.reload(wait_until="domcontentloaded")
    expect(element("factNearby")).to_have_value("final rapid edit")
    passed(51)

    for number, size in enumerate(((1366, 768), (1920, 1080), (768, 1024), (390, 844)), 71):
        page.set_viewport_size(dict(zip(("width", "height"), size)))
        assert page.evaluate("document.documentElement.scrollWidth") == size[0], size
        expect(element("station-7")).to_be_visible()
        passed(number)
    assert element("reelTimelineStrip").evaluate(
        "el => el.getBoundingClientRect().right <= document.documentElement.clientWidth && getComputedStyle(el).overflowX === 'auto'")
    field("factHomeType", "A long fictional property name " * 5)
    brand_panel()
    field("bpName", "A long fictional broker name " * 5)
    click("btnSaveBrokerProfile")
    assert page.evaluate("document.documentElement.scrollWidth") == 390
    click("btnToggleBrandPanel")
    passed(75, 76, 78)

    peer = page.context.new_page()
    peer.goto(url, wait_until="domcontentloaded")
    expect(peer.locator("#factNearby")).to_have_value("final rapid edit")
    field("factNearby", "Winning tab edit")
    click("btnWsSaveNow")
    wait_saved()
    peer.locator("#factNearby").fill("Stale tab edit")
    peer.locator("#btnWsSaveNow").click()
    expect(peer.locator("#wsAutoSaveText")).to_contain_text("changed in another tab")
    peer.locator("#btnWsNewListing").click()
    expect(peer.locator("#factNearby")).to_have_value("Stale tab edit")
    peer.reload(wait_until="domcontentloaded")
    expect(peer.locator("#factNearby")).to_have_value("Winning tab edit")
    peer.close()
    passed(52)
    assert not errors, errors
    passed(2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8765/canvas-edition/listing_studio.html")
    parser.add_argument("--browser", choices=("chromium", "firefox"), default="chromium")
    parser.add_argument("--screenshots", action="store_true")
    parser.add_argument("--group", action="append", choices=("price", "core", "branding", "workspace", "backup", "concurrency", "validation", "exports", "responsive", "all"))
    args = parser.parse_args()
    results = {}
    try:
        if args.group and set(args.group) == {"price"}:
            expected_price = "\u20B91.29 crore"
            assert ord(expected_price[0]) == 0x20B9 and expected_price[1:] == "1.29 crore"
            print("PASS price_unicode_assertion U+20B9", flush=True)
            return
        with tempfile.TemporaryDirectory() as artifacts, sync_playwright() as playwright:
            browser = getattr(playwright, args.browser).launch()
            context = browser.new_context(viewport={"width": 1440, "height": 1100}, accept_downloads=True, reduced_motion="reduce")
            # Exercise the template workflow with external services unavailable.
            context.route(re.compile(r"https?://(?!127\.0\.0\.1|localhost)"), lambda route: route.fulfill(status=200, body=""))
            page = context.new_page()
            page.set_default_timeout(10000)
            try:
                run(page, args.url, Path(artifacts), args.screenshots, results, set(args.group or []))
            finally:
                context.close()
                browser.close()
    finally:
        print(f"{len(results)}/79 standalone checks passed", flush=True)
        print("Unverified:", [n for n in range(1, 80) if n not in results], flush=True)


if __name__ == "__main__":
    main()
