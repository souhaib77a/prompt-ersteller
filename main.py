# Unser Web-Server (Backend) mit FastAPI.
# Starten mit:  .\.venv\Scripts\python.exe -m uvicorn main:app --reload
# Dann im Browser öffnen:  http://localhost:8000  (Testseite: /docs)

from pathlib import Path
from typing import Literal

import anthropic
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

# Unsere eigene Datei prompts.py: liefert die Anweisungen für jeden Modus
from prompts import system_prompt

# API-Schlüssel aus der .env laden, BEVOR wir den Claude-Client erstellen
load_dotenv()

# Verbindung zu Claude (einmal beim Start, dann für alle Anfragen wiederverwendet)
client = anthropic.Anthropic()

MODELL = "claude-opus-5-5"

# Ordner mit HTML, CSS und JavaScript. Path(__file__).parent ist der Ordner,
# in dem main.py liegt – so klappt es egal, von wo der Server gestartet wird.
STATIC_ORDNER = Path(__file__).parent / "static"

# Das "app"-Objekt ist unser Server. Der Titel erscheint auf der Testseite /docs.
app = FastAPI(title="Prompt-Ersteller")

# Alle Dateien im Ordner "static" sind unter /static/... abrufbar,
# z. B. static/style.css -> http://localhost:8000/static/style.css
app.mount("/static", StaticFiles(directory=STATIC_ORDNER), name="static")


# ---------- Datenformate ----------
# Mit "BaseModel" beschreiben wir, wie die Daten aussehen müssen.
# FastAPI prüft jede Anfrage automatisch und lehnt falsche Daten ab (Fehler 422).

class Nachricht(BaseModel):
    role: Literal["user", "assistant"]  # wer spricht: Nutzer oder Claude
    content: str = Field(min_length=1)  # der Text (darf nicht leer sein)


class ChatAnfrage(BaseModel):
    # Erlaubt sind nur diese drei Modi
    modus: Literal["studium", "social_media", "bild_ki"]
    # Der komplette bisherige Gesprächsverlauf (mindestens eine Nachricht)
    nachrichten: list[Nachricht] = Field(min_length=1)


class ChatAntwort(BaseModel):
    antwort: str


# ---------- Endpunkte ----------

# @app.get("/") bedeutet: Wenn der Browser die Adresse "/" (Startseite)
# abruft, führt FastAPI die Funktion darunter aus.
@app.get("/")
def startseite():
    # Statt JSON schicken wir jetzt unsere Webseite
    return FileResponse(STATIC_ORDNER / "index.html")


# POST statt GET, weil der Browser hier Daten (den Gesprächsverlauf) mitschickt.
@app.post("/api/chat")
def chat(anfrage: ChatAnfrage) -> ChatAntwort:
    # Claude erwartet: Die letzte Nachricht kommt vom Nutzer
    if anfrage.nachrichten[-1].role != "user":
        raise HTTPException(status_code=422, detail="Die letzte Nachricht muss vom Nutzer sein.")

    # Unsere Nachrichten-Objekte in einfache Dictionaries umwandeln
    verlauf = [n.model_dump() for n in anfrage.nachrichten]

    try:
        antwort = client.beta.messages.create(
            model=MODELL,
            max_tokens=16000,                    # Obergrenze für die Länge der Antwort
            output_config={"effort": "medium"},  # wie gründlich Claude nachdenkt
            # Anweisungen passend zum gewählten Modus (aus prompts.py).
            # Wichtig: Sie bleiben im ganzen Gespräch gleich.
            system=system_prompt(anfrage.modus),
            messages=verlauf,
            # Falls Claude fälschlich ablehnt, springt automatisch ein Ersatzmodell ein
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    # Fehler von Claude in verständliche Meldungen für die Website übersetzen
    except anthropic.AuthenticationError:
        raise HTTPException(status_code=500, detail="Der API-Schlüssel in der .env ist ungültig.")
    except anthropic.RateLimitError:
        raise HTTPException(status_code=429, detail="Zu viele Anfragen. Bitte kurz warten.")
    except anthropic.APIStatusError as fehler:
        raise HTTPException(status_code=502, detail=f"Fehler von Claude: {fehler.message}")
    except anthropic.APIConnectionError:
        raise HTTPException(status_code=503, detail="Keine Verbindung zu Claude. Internet prüfen.")

    # Claude hat die Anfrage abgelehnt (z. B. aus Sicherheitsgründen)
    if antwort.stop_reason == "refusal":
        return ChatAntwort(antwort="Dazu kann ich leider keinen Prompt erstellen. Versuch es anders.")

    # Die Antwort besteht aus Blöcken – wir sammeln nur den Text
    text = "".join(block.text for block in antwort.content if block.type == "text")
    return ChatAntwort(antwort=text)
