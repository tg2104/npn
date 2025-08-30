# app.py
from flask import Flask, jsonify, request, render_template, send_from_directory
from flask_cors import CORS
import pandas as pd
import numpy as np
from pathlib import Path

# === Import your backend logic ===
# expects: INPUT_CSV = "Hotel_Reviews_AllCols.csv", functions like hybrid_recommender, city_centroid, etc.
import recommender_engine as eng  # <- your file name
# If your file is named differently, adjust the import

app = Flask(__name__, static_folder="static", template_folder="templates")
CORS(app)

# ---------- Load data once ----------
DATA_PATH = Path("Hotel_Reviews_AllCols.csv")
df = pd.read_csv(DATA_PATH)

# Build a few conveniences for details endpoint
# averages per hotel
hotel_agg = (
    df.groupby("name", as_index=False)
      .agg({
           "city":"first",
           "province":"first",
           "country":"first",
           "address":"first",
           "reviews.rating":"mean",
           "sentiment_score":"mean"
      })
      .rename(columns={
          "reviews.rating":"avg_rating",
          "sentiment_score":"avg_sentiment_score"
      })
)
# for details: recent reviews per hotel
def recent_reviews(hotel_name, n=10):
    sub = df[df["name"] == hotel_name].copy()
    if "reviews.date" in sub.columns:
        sub["reviews.date"] = pd.to_datetime(sub["reviews.date"], errors="coerce")
        sub = sub.sort_values("reviews.date", ascending=False)
    cols = ["reviews.username","reviews.rating","reviews.text","reviews.date"]
    avail = [c for c in cols if c in sub.columns]
    return sub[avail].head(n).to_dict(orient="records")

# simple category text (if present)
def hotel_categories_text(hotel_name):
    if "categories" not in df.columns:
        return None
    sub = df.loc[df["name"] == hotel_name, "categories"].dropna().astype(str)
    # unique chunks joined
    uniq = sorted(set(sub))
    return ", ".join(uniq[:12])

# ---------- Frontend ----------
@app.route("/")
def root():
    return render_template("index.html")

# (Optional) static passthrough if you keep files flat
@app.route("/styles.css")
def css_passthrough():
    return send_from_directory("static", "styles.css")

@app.route("/script.js")
def js_passthrough():
    return send_from_directory("static", "script.js")

# ---------- API ----------
API_BASE = "/api"
HOTELS = f"{API_BASE}/hotels"

def _to_frontend_card_rows(rows):
    """
    Normalize fields so your script.js card renderer shows
    rating, sentiment, city, province/country as expected.  :contentReference[oaicite:4]{index=4}
    """
    out = []
    for r in rows:
        item = dict(r)
        # Normalize rating/sentiment keys your JS checks:
        # script.js reads rating from `reviews.rating` OR `avg_rating`
        if "avg_rating" not in item and "reviews.rating" in item:
            item["avg_rating"] = item.get("reviews.rating", 0)
        # script.js reads sentiment from `sentiment_score` OR `avg_sentiment_score`
        if "avg_sentiment_score" not in item and "sentiment_score" in item:
            item["avg_sentiment_score"] = item.get("sentiment_score", 0)
        out.append(item)
    return out

@app.get(f"{HOTELS}/recommendations")
def get_recommendations():
    """
    Supports the filters your script passes via query string:
    ?city=&min_rating=&min_sentiment=&categories=&limit=  :contentReference[oaicite:5]{index=5}
    """
    city = request.args.get("city", "", type=str)
    min_rating = request.args.get("min_rating", 0, type=float)
    min_sentiment = request.args.get("min_sentiment", 0.0, type=float)
    # give recency a gentle default (0 means no filter; 0.2 is lenient)
    min_recency = request.args.get("min_recency", 0.0, type=float)
    limit = request.args.get("limit", 20, type=int)

    # Categories come as a comma-joined list from JS
    raw_cats = request.args.get("categories", "", type=str).strip()
    categories = None
    if raw_cats:
        categories = [c.strip() for c in raw_cats.split(",") if c.strip()]

    # Desired segments (optional; you can wire a UI later)
    desired_segments = request.args.get("segments", None)

    # If city empty, try the most common city in data so we always show something
    if not city:
        city = df["city"].dropna().astype(str).mode().iat[0]

    # Use your engine’s hybrid_recommender (already built in your file). :contentReference[oaicite:6]{index=6}
    recs = eng.hybrid_recommender(
        user_city=city,
        min_rating=min_rating,
        min_sentiment=min_sentiment,
        min_recency=min_recency,
        desired_categories=categories,
        category_logic="any",
        desired_segments=desired_segments,
        top_k=limit
    )

    # Make rows JSON-serializable
    rows = recs.to_dict(orient="records")
    rows = _to_frontend_card_rows(rows)
    return jsonify({"hotels": rows})

@app.get(f"{HOTELS}/hotel/<path:hotel_name>")
def get_hotel_details(hotel_name):
    # Aggregate stats
    basic = hotel_agg[hotel_agg["name"] == hotel_name]
    if basic.empty:
        return jsonify({"message": "Hotel not found"}), 404

    row = basic.iloc[0].to_dict()
    row["total_reviews"] = int(df[df["name"] == hotel_name].shape[0])

    # Categories text (if your CSV has it)
    row["categories"] = hotel_categories_text(hotel_name)

    # Simple sentiment distribution (if sentiment column exists)
    if "sentiment_score" in df.columns:
        s = df.loc[df["name"] == hotel_name, "sentiment_score"].dropna()
        pos = int((s >= 0.7).sum())
        neu = int(((s < 0.7) & (s >= 0.4)).sum())
        neg = int((s < 0.4).sum())
        row["sentiment_distribution"] = {
            "positive": pos, "neutral": neu, "negative": neg
        }

    # Recent reviews for the modal
    row["reviews"] = recent_reviews(hotel_name, n=6)

    return jsonify(row)

@app.post(f"{HOTELS}/search")
def ai_search():
    """
    Very simple "AI-like" search parser so your Search page works now. :contentReference[oaicite:7]{index=7}
    You can later replace this with a true LLM parse + call to your engine.
    """
    data = request.get_json(force=True) or {}
    prompt = (data.get("prompt") or "").lower()

    # naive parse: look for a city word from your dataset
    cities = df["city"].dropna().astype(str).unique().tolist()
    city_match = next((c for c in cities if c.lower() in prompt), None)
    city = city_match or (df["city"].dropna().astype(str).mode().iat[0])

    # parse min rating like "4 star" or "4.5"
    import re
    m = re.search(r'(\d(\.\d)?)\s*(star|stars|rating)?', prompt)
    min_rating = float(m.group(1)) if m else 0.0

    # categories quick guess
    if "family" in prompt:
        segments = "Family"
    elif "business" in prompt:
        segments = "Business"
    else:
        segments = None

    recs = eng.hybrid_recommender(
        user_city=city,
        min_rating=min_rating,
        min_sentiment=0.0,
        min_recency=0.0,
        desired_categories=None,
        category_logic="any",
        desired_segments=segments,
        top_k=20
    )
    rows = _to_frontend_card_rows(recs.to_dict(orient="records"))

    return jsonify({
        "total_results": len(rows),
        "search_params": {
            "city": city,
            "min_rating": min_rating or None,
            "travel_purpose": segments or None
        },
        "hotels": rows
    })

if __name__ == "__main__":
    # Flask dev server
    app.run(host="0.0.0.0", port=5000, debug=True)