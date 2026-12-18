# Hilfsskript: trägt deinen API-Schlüssel in die .env-Datei ein.
# Starten im Projektordner mit:  py set_key.py
# Die Eingabe ist unsichtbar (wie bei einem Passwort) – das ist Absicht.

from getpass import getpass
from pathlib import Path

# Die .env liegt im selben Ordner wie dieses Skript
env_datei = Path(__file__).parent / ".env"

schluessel = getpass("API-Schlüssel einfügen (Rechtsklick oder Strg+V), dann Enter: ").strip()

if not schluessel.startswith("sk-ant-"):
    print("Abbruch: Der Schlüssel muss mit 'sk-ant-' beginnen. Nichts wurde geändert.")
else:
    # Die komplette .env neu schreiben (Kommentar + Schlüssel-Zeile)
    env_datei.write_text(
        "# Dein geheimer Claude-API-Schlüssel. Nie hochladen oder weitergeben!\n"
        f"ANTHROPIC_API_KEY={schluessel}\n",
        encoding="utf-8",
    )
    print(f"Gespeichert in {env_datei} ({len(schluessel)} Zeichen).")
