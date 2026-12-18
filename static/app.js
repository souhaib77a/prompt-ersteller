// Die Chat-Logik im Browser.
// Ablauf: Nutzer tippt -> wir schicken den ganzen Verlauf an /api/chat -> Claudes Antwort anzeigen.

// ---------- Elemente der Seite holen ----------
const verlaufElement = document.getElementById("verlauf");
const formular = document.getElementById("eingabe-formular");
const eingabe = document.getElementById("eingabe-text");
const sendenKnopf = formular.querySelector(".senden");
const modusKnoepfe = document.querySelectorAll(".modus");
const neuKnopf = document.querySelector(".neu-starten");

// ---------- Zustand (was sich die Seite merkt) ----------
let modus = "studium";   // aktuell gewählter Modus
let verlauf = [];        // Gesprächsverlauf für Claude: [{role, content}, ...]
let wartet = false;      // true, solange wir auf Claude warten

// Begrüßung je Modus. Sie wird nur angezeigt, NICHT an Claude geschickt
// (Claude erwartet, dass das Gespräch mit einer Nutzer-Nachricht beginnt).
const BEGRUESSUNG = {
  studium: "Hi! Ich helfe dir, einen guten Prompt fürs Lernen zu schreiben. Worum geht es – welches Fach, welches Thema, was ist dein Ziel?",
  social_media: "Hi! Lass uns einen Prompt für deinen Social-Media-Beitrag bauen. Für welche Plattform und worum soll es gehen?",
  bild_ki: "Hi! Ich helfe dir mit einem Prompt für eine Bild-KI. Was soll auf dem Bild zu sehen sein – und welches Programm nutzt du?",
};

// Markierungen, mit denen Claude den fertigen Prompt einrahmt (siehe prompts.py)
const PROMPT_START = "<fertiger_prompt>";
const PROMPT_ENDE = "</fertiger_prompt>";

// ---------- Fertigen Prompt erkennen ----------

// Zerlegt Claudes Antwort in Teile: normaler Text und fertige Prompts.
// Beispiel: "Hier:\n<fertiger_prompt>\nABC\n</fertiger_prompt>\nPasst das?"
//   -> [{art: "text", inhalt: "Hier:"}, {art: "prompt", inhalt: "ABC"}, {art: "text", inhalt: "Passt das?"}]
function inTeileZerlegen(text) {
  const teile = [];
  let rest = text;

  while (rest.length > 0) {
    const start = rest.indexOf(PROMPT_START);
    if (start === -1) {
      // Keine (weitere) Markierung: der Rest ist normaler Text
      teile.push({ art: "text", inhalt: rest });
      break;
    }
    // Text VOR der Markierung
    teile.push({ art: "text", inhalt: rest.slice(0, start) });

    const nachStart = rest.slice(start + PROMPT_START.length);
    const ende = nachStart.indexOf(PROMPT_ENDE);
    if (ende === -1) {
      // Schluss-Markierung fehlt (z. B. Antwort abgeschnitten): alles danach ist der Prompt
      teile.push({ art: "prompt", inhalt: nachStart });
      break;
    }
    teile.push({ art: "prompt", inhalt: nachStart.slice(0, ende) });
    rest = nachStart.slice(ende + PROMPT_ENDE.length);
  }

  // Leerzeilen am Rand entfernen und leere Teile weglassen
  return teile
    .map((teil) => ({ art: teil.art, inhalt: teil.inhalt.trim() }))
    .filter((teil) => teil.inhalt !== "");
}

// Baut die dunkle Box mit dem fertigen Prompt und dem Kopieren-Knopf
function promptBoxErstellen(promptText) {
  const box = document.createElement("div");
  box.className = "prompt-box";

  const kopf = document.createElement("div");
  kopf.className = "prompt-kopf";
  const titel = document.createElement("span");
  titel.textContent = "Fertiger Prompt";
  const knopf = document.createElement("button");
  knopf.type = "button";
  knopf.className = "kopieren";
  knopf.textContent = "Kopieren";
  knopf.addEventListener("click", () => kopieren(promptText, knopf));
  kopf.append(titel, knopf);

  // <pre> behält Zeilenumbrüche und Einrückungen des Prompts bei
  const inhalt = document.createElement("pre");
  inhalt.className = "prompt-text";
  inhalt.textContent = promptText;

  box.append(kopf, inhalt);
  return box;
}

// Kopiert Text in die Zwischenablage und zeigt kurz "Kopiert ✓" auf dem Knopf
async function kopieren(text, knopf) {
  try {
    // Moderner Weg (funktioniert auf localhost und https-Seiten)
    await navigator.clipboard.writeText(text);
  } catch {
    // Älterer Notfall-Weg: unsichtbares Textfeld anlegen, markieren, kopieren
    const hilfsfeld = document.createElement("textarea");
    hilfsfeld.value = text;
    hilfsfeld.style.position = "fixed";
    hilfsfeld.style.opacity = "0";
    document.body.appendChild(hilfsfeld);
    hilfsfeld.select();
    const geklappt = document.execCommand("copy");
    hilfsfeld.remove();
    if (!geklappt) {
      knopf.textContent = "Bitte markieren & Strg+C";
      return;
    }
  }
  knopf.textContent = "Kopiert ✓";
  knopf.classList.add("kopiert");
  // Nach 2 Sekunden wieder zurücksetzen
  setTimeout(() => {
    knopf.textContent = "Kopieren";
    knopf.classList.remove("kopiert");
  }, 2000);
}

// ---------- Hilfsfunktionen ----------

// Fügt eine Sprechblase in den Chat ein und gibt sie zurück.
// art: "nutzer", "claude", "laedt" oder "fehler"
function blaseAnzeigen(art, text) {
  const blase = document.createElement("div");
  blase.className = "nachricht " + (art === "nutzer" ? "nutzer" : "claude");
  if (art === "laedt") blase.classList.add("laedt");
  if (art === "fehler") blase.classList.add("fehler");

  // Bei Claude-Antworten fertige Prompts erkennen, sonst alles als ein Text-Teil
  const teile = art === "claude" ? inTeileZerlegen(text) : [{ art: "text", inhalt: text }];

  for (const teil of teile) {
    if (teil.art === "prompt") {
      blase.appendChild(promptBoxErstellen(teil.inhalt));
    } else {
      const absatz = document.createElement("p");
      // textContent statt innerHTML: Text wird nie als HTML ausgeführt (Sicherheit!)
      absatz.textContent = teil.inhalt;
      blase.appendChild(absatz);
    }
  }

  verlaufElement.appendChild(blase);

  if (blase.offsetHeight > verlaufElement.clientHeight) {
    // Lange Antwort (passt nicht ins Fenster): zum ANFANG der Blase scrollen,
    // damit man von oben lesen kann und den Kopieren-Knopf sieht
    const abstand = blase.getBoundingClientRect().top - verlaufElement.getBoundingClientRect().top;
    verlaufElement.scrollTop += abstand - 12;
  } else {
    // Sonst ganz nach unten scrollen, damit die neue Nachricht sichtbar ist
    verlaufElement.scrollTop = verlaufElement.scrollHeight;
  }
  return blase;
}

// Startet ein neues, leeres Gespräch im aktuellen Modus
function gespraechStarten() {
  verlauf = [];
  verlaufElement.innerHTML = "";  // alle Blasen entfernen
  blaseAnzeigen("claude", BEGRUESSUNG[modus]);
  eingabe.focus();
}

// Sperrt bzw. entsperrt die Eingabe, während wir auf Claude warten
function setzeWarten(aktiv) {
  wartet = aktiv;
  sendenKnopf.disabled = aktiv;
  sendenKnopf.textContent = aktiv ? "…" : "Senden";
}

// ---------- Nachricht an den Server schicken ----------
async function nachrichtSenden(text) {
  // 1. Eigene Nachricht anzeigen und an den Verlauf hängen
  blaseAnzeigen("nutzer", text);
  verlauf.push({ role: "user", content: text });

  setzeWarten(true);
  const ladeBlase = blaseAnzeigen("laedt", "Claude denkt nach …");

  try {
    // 2. Anfrage an unseren FastAPI-Server (Schritt 6). "await" wartet auf die Antwort.
    let antwort;
    try {
      antwort = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modus: modus, nachrichten: verlauf }),
      });
    } catch {
      // fetch scheitert nur, wenn der Server gar nicht erreichbar ist
      throw new Error("Keine Verbindung zum Server. Läuft er noch?");
    }

    // Antwort als JSON lesen (falls das nicht klappt, bleibt "daten" leer)
    let daten = {};
    try {
      daten = await antwort.json();
    } catch {}

    // 3. Hat der Server einen Fehler gemeldet? (Status nicht 200)
    if (!antwort.ok) {
      // Bei unseren eigenen Fehlern steht der Text in "detail"
      const meldung = typeof daten.detail === "string" ? daten.detail : "Unbekannter Fehler.";
      throw new Error(meldung);
    }

    // 4. Erfolg: Claudes Antwort anzeigen und an den Verlauf hängen
    ladeBlase.remove();
    blaseAnzeigen("claude", daten.antwort);
    verlauf.push({ role: "assistant", content: daten.antwort });
  } catch (fehler) {
    // Fehler (Server oder Internet): Meldung zeigen und die Nachricht
    // wieder aus dem Verlauf nehmen, damit man es einfach nochmal senden kann
    ladeBlase.remove();
    blaseAnzeigen("fehler", "⚠️ " + fehler.message + " Deine Nachricht steht wieder im Eingabefeld.");
    verlauf.pop();
    eingabe.value = text;
  } finally {
    // "finally" läuft immer – egal ob Erfolg oder Fehler
    setzeWarten(false);
    eingabe.focus();
  }
}

// ---------- Ereignisse (was passiert, wenn der Nutzer etwas tut) ----------

// Formular abgeschickt (Senden-Knopf oder Enter)
formular.addEventListener("submit", (ereignis) => {
  ereignis.preventDefault();  // verhindert, dass der Browser die Seite neu lädt
  const text = eingabe.value.trim();
  if (text === "" || wartet) return;
  eingabe.value = "";
  nachrichtSenden(text);
});

// Enter = senden, Umschalt+Enter = neue Zeile
eingabe.addEventListener("keydown", (ereignis) => {
  if (ereignis.key === "Enter" && !ereignis.shiftKey) {
    ereignis.preventDefault();
    formular.requestSubmit();
  }
});

// Klick auf einen Modus
modusKnoepfe.forEach((knopf) => {
  knopf.addEventListener("click", () => {
    const neuerModus = knopf.dataset.modus;  // liest data-modus="..." aus dem HTML
    if (neuerModus === modus || wartet) return;

    // Ein laufendes Gespräch gehört zu einem Modus – beim Wechsel fangen wir neu an
    if (verlauf.length > 0 && !confirm("Modus wechseln? Das aktuelle Gespräch wird dabei gelöscht.")) {
      return;
    }

    // Optisch markieren, welcher Knopf aktiv ist
    modusKnoepfe.forEach((k) => {
      k.classList.toggle("aktiv", k === knopf);
      k.setAttribute("aria-pressed", k === knopf ? "true" : "false");
    });
    modus = neuerModus;
    gespraechStarten();
  });
});

// Klick auf "Neues Gespräch"
neuKnopf.addEventListener("click", () => {
  if (wartet) return;
  if (verlauf.length > 0 && !confirm("Neues Gespräch starten? Das aktuelle wird gelöscht.")) return;
  gespraechStarten();
});

// ---------- Start ----------
gespraechStarten();
