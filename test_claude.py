# Erster Test: Wir stellen Claude eine Frage – ganz ohne Website.
# Starten mit:  py test_claude.py   (bei aktivierter venv)

import anthropic
from dotenv import load_dotenv

# 1. API-Schlüssel aus der .env-Datei laden
load_dotenv()

# 2. Den "Client" erstellen – das ist unsere Verbindung zu Claude.
#    Er findet den Schlüssel automatisch unter dem Namen ANTHROPIC_API_KEY.
client = anthropic.Anthropic()

frage = "Erkläre in zwei Sätzen, was ein PID-Regler macht."
print("Frage:", frage)
print("Warte auf Antwort ...\n")

try:
    # 3. Die eigentliche Anfrage an Claude schicken
    antwort = client.beta.messages.create(
        model="claude-opus-5-5",          # welches Claude-Modell
        max_tokens=2000,                  # maximale Länge der Antwort
        output_config={"effort": "low"},  # wenig "Nachdenken" = schnell und günstig
        # Falls Claude ablehnt, versucht die API es automatisch mit einem Ersatzmodell
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        messages=[
            # Ein Gespräch ist eine Liste von Nachrichten; "user" sind wir
            {"role": "user", "content": frage},
        ],
    )

    # 4. Die Antwort besteht aus "Blöcken" – wir geben nur die Text-Blöcke aus
    for block in antwort.content:
        if block.type == "text":
            print("Claude:", block.text)

    # 5. Ein paar Infos, z. B. wie viele Tokens (Textstückchen) verbraucht wurden
    print("\nGrund für das Ende:", antwort.stop_reason)
    print("Tokens rein:", antwort.usage.input_tokens, "| Tokens raus:", antwort.usage.output_tokens)

# Mögliche Fehler verständlich erklären
except anthropic.AuthenticationError:
    print("FEHLER: Der API-Schlüssel ist ungültig. Steht der richtige in der .env?")
except anthropic.PermissionDeniedError:
    print("FEHLER: Der Schlüssel hat keine Berechtigung für diese Anfrage.")
except anthropic.RateLimitError:
    print("FEHLER: Zu viele Anfragen. Kurz warten und nochmal versuchen.")
except anthropic.APIStatusError as fehler:
    # z. B. kein Guthaben mehr ("credit balance is too low")
    print(f"FEHLER von der API ({fehler.status_code}): {fehler.message}")
except anthropic.APIConnectionError:
    print("FEHLER: Keine Verbindung zum Internet bzw. zur API.")
