# Unblocked Games Directory

A clean, static HTML/CSS/JS directory powered by a single `config.json` file — no database required.

## Features
- **Single-file config (`config.json`)** for categories, links, tags, tab title/favicon, panic key, and Discord webhook.
- **Google Docs Tab & Favicon** (`tabTitle`, `tabIcon`, `cloakTitle`, `cloakIcon`) using `favicon.png`.
- **Panic Key** (defaults to `Escape`, redirects to `https://docs.google.com`).
- **`about:blank` Cloaker** for both the whole directory and individual link cards.
- **Search, Category Tabs & Tag Filter Chips**.
- **Built-in Report / Suggest Modal** that posts directly to a Discord webhook.

## How to Edit `config.json`

- **Discord Webhook**: Paste your Discord channel webhook URL into `"discordWebhookUrl"` inside `"site"`.
  > Note: Since GitHub Pages is static, anyone viewing your site's `config.json` can see this URL. Use a dedicated report channel webhook so you can easily regenerate it if needed.
- **Panic Key**: Change `"panicKey"` (e.g. `"Escape"` or ``"`"``) and `"panicUrl"` in `"site"`.
- **Add a category**: Add an object to `"categories"` with a unique `"id"`, `"name"`, `"description"`, and `"links"` array.
- **Add a link**: Add an object to any category's `"links"` array with `"name"`, `"url"`, `"description"`, and `"tags"`.

## How to Run Locally

Because `config.json` is loaded via `fetch()`, run a quick local server:

```bash
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser, or push the folder to GitHub Pages.
