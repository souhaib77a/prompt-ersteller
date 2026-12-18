# Prüft, ob der API-Schlüssel aus der .env-Datei gelesen werden kann.
# Der Schlüssel selbst wird dabei NIE angezeigt – nur, ob er gut aussieht.

import os

from dotenv import load_dotenv

# Liest die Datei .env und legt jede Zeile NAME=WERT als Umgebungsvariable an
load_dotenv()

# Den Schlüssel aus den Umgebungsvariablen holen (None, falls er fehlt)
schluessel = os.getenv("ANTHROPIC_API_KEY")

if not schluessel:
    print("FEHLER: Kein ANTHROPIC_API_KEY gefunden. Gibt es die Datei .env?")
elif schluessel == "hier-deinen-schluessel-eintragen":
    print("Die .env wurde gefunden, aber da steht noch der Platzhalter.")
    print("Trage deinen echten Schlüssel ein.")
elif not schluessel.startswith("sk-ant-"):
    print("Achtung: Der Schlüssel beginnt nicht mit 'sk-ant-'. Tippfehler?")
else:
    # Nur Anfang und Länge zeigen, nie den ganzen Schlüssel
    print(f"OK: Schlüssel gefunden ({schluessel[:7]}..., {len(schluessel)} Zeichen).")
