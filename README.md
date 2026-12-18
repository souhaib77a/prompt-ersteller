# Prompt-Ersteller

Ein Chat-Werkzeug, das beim Schreiben guter KI-Prompts hilft: Modus wählen (Studium, Social Media oder Bild-KI), ein paar Rückfragen beantworten, fertigen Prompt kopieren.

**👉 [Jetzt ausprobieren](https://claude.ai/artifact/1mALJcWb9C5tL3P9VQxwbi)** (läuft auf claude.ai mit deinem eigenen Claude-Konto)

## Was ist in diesem Projekt?

| Ordner / Datei | Inhalt |
|---|---|
| `artifact/index.html` | Die öffentliche Version als Claude-Artifact (HTML, CSS, JavaScript in einer Datei) |
| `docs/index.html` | Die Startseite für GitHub Pages |
| `main.py`, `prompts.py`, `static/` | Die erste, lokale Version mit Python und FastAPI |
| `requirements.txt` | Python-Pakete für die lokale Version |

## Lokale Version starten (Windows)

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
py set_key.py          # Claude-API-Schlüssel in die .env eintragen
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```

Dann im Browser öffnen: http://localhost:8000

Die Datei `.env` mit dem API-Schlüssel wird nie hochgeladen (siehe `.gitignore`).
