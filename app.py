"""
BigQuery Release Notes Viewer
Flask application that fetches and displays BigQuery release notes
from the official Google Cloud RSS feed.
"""

import xml.etree.ElementTree as ET
from datetime import datetime

import requests
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://cloud.google.com/feeds/bigquery-release-notes.xml"


def parse_feed(xml_text: str) -> list[dict]:
    """Parse the Atom XML feed and return a list of release note entries."""
    root = ET.fromstring(xml_text)
    # Atom namespace
    ns = {"atom": "http://www.w3.org/2005/Atom"}

    entries = []
    for entry in root.findall("atom:entry", ns):
        title = entry.findtext("atom:title", default="", namespaces=ns).strip()
        link_el = entry.find("atom:link", ns)
        link = link_el.get("href", "") if link_el is not None else ""
        updated = entry.findtext("atom:updated", default="", namespaces=ns).strip()
        content_el = entry.find("atom:content", ns)
        content = (content_el.text or "").strip() if content_el is not None else ""

        # Parse date for display
        display_date = updated
        try:
            dt = datetime.fromisoformat(updated.replace("Z", "+00:00"))
            display_date = dt.strftime("%B %d, %Y")
        except (ValueError, AttributeError):
            pass

        entries.append(
            {
                "title": title,
                "link": link,
                "updated": updated,
                "display_date": display_date,
                "content": content,
            }
        )

    return entries


@app.route("/")
def index():
    """Serve the main page."""
    return render_template("index.html")


@app.route("/api/releases")
def get_releases():
    """Fetch and return BigQuery release notes as JSON."""
    try:
        resp = requests.get(FEED_URL, timeout=15)
        resp.raise_for_status()
        entries = parse_feed(resp.text)
        return jsonify({"ok": True, "entries": entries})
    except requests.RequestException as exc:
        return jsonify({"ok": False, "error": str(exc)}), 502
    except ET.ParseError as exc:
        return jsonify({"ok": False, "error": f"XML parse error: {exc}"}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
