# Local data backend

Run `python3 server.py` and open http://127.0.0.1:8000. Stop the older static server first if port 8000 is occupied. Python 3.9 or newer is required; no packages are needed.

Analysis reports are stored in `data/bowline.sqlite3`, a local SQLite database. Video and image bytes are not accepted by the API. Deleting a report removes its database row. Exports are separate copies. Clearing browser data does not delete backend rows. Back up the database while the server is stopped.

The API exposes health, list/create reviews, and fetch/delete a review by UUID. POST takes the report object directly as JSON (maximum 2 MB), and returns its ID and creation time. GET `/api/reviews` returns summaries under `reviews`; GET `/api/reviews/{id}` returns `id`, `createdAt`, and `report`.

This server intentionally binds only to 127.0.0.1. It has no user accounts or authorization system and must not be exposed publicly. Writes require a matching local Host and, when supplied, Origin. Dotfiles, the data directory, directory listings, and paths escaping the project are not served. This is local development persistence, not a production multiuser service.

Run `python3 -m unittest discover -s tests -p test_server.py` for API checks.

Public MP4 and WebM responses support HTTP byte ranges for native playback/seeking, including bounded and suffix ranges. Private-path and local-host checks run before range serving. Invalid/multiple/out-of-bounds ranges receive HTTP 416.
