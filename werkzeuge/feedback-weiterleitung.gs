// Weiterleitung für das Feedback-Werkzeug im Prototyp (gemeinsam/js/feedback.js) nach ClickUp.
// Läuft als Google Apps Script, veröffentlicht als Web-App. Je Anfrage ein Punkt:
//   1. Sammelticket „Feedback TT.MM.JJJJ“ in der ClickUp-Liste nehmen (das offene von heute) oder anlegen.
//   2. Screenshot als Anhang ans Ticket. Die ClickUp-API kann Bilder nicht direkt in einen Kommentar setzen;
//      der Kommentar nennt den Anhang und verlinkt ihn.
//   3. Den Punkt als Kommentar ins Ticket schreiben, fortlaufend nummeriert je Ticket.
//
// Einrichten (Schritte stehen auch in der README unter „Feedback-Werkzeug“):
//   - script.google.com → Neues Projekt, diesen Text einfügen, speichern.
//   - Projekteinstellungen → Skripteigenschaften: CLICKUP_TOKEN (persönlicher ClickUp-API-Schlüssel, pk_…) und
//     LISTE (ID der ClickUp-Liste, zum Testen erst eine eigene Liste). CODE legt einrichten() an.
//   - Funktion einrichten() einmal ausführen und den Zugriff erlauben. Das Protokoll zeigt den Code für den Link
//     an den Kunden (…/seitenaufbau-3/#fb=CODE) und prüft Schlüssel und Liste.
//   - Bereitstellen → Neue Bereitstellung → Web-App, ausführen als: ich, Zugriff: jeder. Die URL (…/exec) gehört in
//     inhalt.json unter feedback.ziel.
// Schlüssel, Liste und Code stehen nur in den Skripteigenschaften, nie im Repo.

var API = "https://api.clickup.com/api/v2";
var RUNDE = /^Feedback \d{2}\.\d{2}\.\d{4}$/;
var GRENZE_TEXT = 4000;
var GRENZE_BILD = 4 * 1024 * 1024; // Zeichen Base64, rund 3 MB Bild

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || "null");
    return antwort(annehmen(d));
  } catch (f) {
    if (!f.art) console.error(f && f.stack ? f.stack : f);
    return antwort({ ok: false, fehler: f.art || "intern", text: String((f && f.message) || f).slice(0, 300) });
  }
}

function doGet() {
  return antwort({ ok: true, dienst: "Feedback-Weiterleitung" });
}

function annehmen(d) {
  var e = PropertiesService.getScriptProperties();
  var code = e.getProperty("CODE");
  if (!d || typeof d !== "object") throw fehler("format", "Kein JSON");
  if (!code || d.code !== code) throw fehler("code", "Code fehlt oder stimmt nicht");
  if (d.aktion === "pruefen") return { ok: true };
  if (d.aktion !== "punkt") throw fehler("format", "Unbekannte Aktion");

  var runde = String(d.runde || "");
  if (!RUNDE.test(runde)) throw fehler("format", "Runde");
  var p = d.punkt || {};
  var id = text(p.id, 80);
  var problem = text(p.problem, GRENZE_TEXT);
  if (!id || !problem) throw fehler("format", "Punkt unvollständig");
  var bild = d.bild && typeof d.bild.daten === "string" ? d.bild : null;
  if (bild && (bild.daten.length > GRENZE_BILD || !/^image\/(jpeg|png)$/.test(bild.typ || ""))) bild = null;

  var cache = CacheService.getScriptCache();
  var sperre = LockService.getScriptLock();
  sperre.waitLock(30000);
  try {
    // Schon angekommen (Antwort ging verloren, Browser schickt noch einmal): nichts doppelt eintragen
    var frueher = cache.get("punkt:" + id);
    if (frueher) return JSON.parse(frueher);

    var ticket = sammelticket(runde, e);
    var nr = Number(e.getProperty("zahl:" + ticket.id) || 0) + 1;
    var name = runde + " – Punkt " + nr + (bild && bild.typ === "image/png" ? ".png" : ".jpg");
    var anhang = bild ? hochladen(ticket.id, bild, name) : null;
    clickup("post", "/task/" + ticket.id + "/comment", { comment_text: kommentar(nr, d, p, anhang), notify_all: false });
    e.setProperty("zahl:" + ticket.id, String(nr));

    var ergebnis = { ok: true, nr: nr, ticket: ticket.url };
    cache.put("punkt:" + id, JSON.stringify(ergebnis), 21600);
    return ergebnis;
  } finally {
    sperre.releaseLock();
  }
}

// Offenes Ticket „Feedback TT.MM.JJJJ“ der Liste: gemerkt, gesucht oder neu
function sammelticket(runde, e) {
  var liste = e.getProperty("LISTE");
  if (!liste) throw fehler("einrichtung", "LISTE fehlt");
  var merkname = "ticket:" + runde;
  var gemerkt = e.getProperty(merkname);
  if (gemerkt) {
    var t = JSON.parse(gemerkt);
    var jetzt = clickup("get", "/task/" + t.id, null, true);
    if (jetzt && !geschlossen(jetzt)) return t;
  }
  for (var seite = 0; seite < 10; seite++) {
    var r = clickup("get", "/list/" + liste + "/task?archived=false&include_closed=false&subtasks=false&page=" + seite);
    var aufgaben = r.tasks || [];
    for (var i = 0; i < aufgaben.length; i++) {
      if (String(aufgaben[i].name).trim() === runde && !geschlossen(aufgaben[i])) {
        return merken(e, merkname, aufgaben[i]);
      }
    }
    if (r.last_page !== false || !aufgaben.length) break;
  }
  var neu = clickup("post", "/list/" + liste + "/task", {
    name: runde,
    description: "Feedback aus dem Prototyp, abgeschickt mit „Feedback absenden“. Jeder Punkt steht unten als "
      + "Kommentar, der Screenshot dazu als Anhang mit derselben Nummer.",
    notify_all: false,
  });
  return merken(e, merkname, neu);
}

function geschlossen(t) {
  var art = t.status && t.status.type;
  return t.archived === true || art === "closed" || art === "done";
}

function merken(e, merkname, t) {
  var kurz = { id: t.id, url: t.url || "https://app.clickup.com/t/" + t.id };
  e.setProperty(merkname, JSON.stringify(kurz));
  return kurz;
}

function hochladen(taskId, bild, name) {
  try {
    var blob = Utilities.newBlob(Utilities.base64Decode(bild.daten), bild.typ, name);
    var r = UrlFetchApp.fetch(API + "/task/" + taskId + "/attachment", {
      method: "post",
      headers: { Authorization: schluessel() },
      payload: { attachment: blob },
      muteHttpExceptions: true,
    });
    if (r.getResponseCode() >= 300) {
      console.warn("Anhang " + r.getResponseCode() + ": " + r.getContentText().slice(0, 200));
      return null;
    }
    var a = JSON.parse(r.getContentText());
    return { name: a.title || name, url: a.url || "" };
  } catch (f) {
    // Ohne Screenshot geht der Punkt trotzdem ein
    console.warn("Anhang: " + f);
    return null;
  }
}

function kommentar(nr, d, p, anhang) {
  var zeilen = [
    "Punkt " + nr + " · " + text(p.seite, 120),
    "Stelle: " + text(p.stelle, 300),
    "",
    "Was stört: " + text(p.problem, GRENZE_TEXT),
  ];
  var hinweis = text(p.hinweis, GRENZE_TEXT);
  if (hinweis) zeilen.push("Hinweis: " + hinweis);
  zeilen.push("");
  if (anhang) zeilen.push("Screenshot: Anhang „" + anhang.name + "“" + (anhang.url ? " " + anhang.url : ""));
  var link = text(p.link, 600);
  if (/^https?:\/\//.test(link)) zeilen.push("Im Prototyp: " + link);
  var breite = Number(p.breite);
  var zeit = p.zeit ? new Date(p.zeit) : new Date();
  zeilen.push("Von " + (text(d.von, 80) || "unbekannt") + " · "
    + Utilities.formatDate(isNaN(zeit) ? new Date() : zeit, "Europe/Berlin", "dd.MM.yyyy HH:mm")
    + (breite > 0 ? " · Ansicht " + Math.round(breite) + " px breit" : ""));
  return zeilen.join("\n");
}

function clickup(methode, pfad, inhalt, still) {
  var optionen = { method: methode, headers: { Authorization: schluessel() }, muteHttpExceptions: true };
  if (inhalt) {
    optionen.contentType = "application/json";
    optionen.payload = JSON.stringify(inhalt);
  }
  var r = UrlFetchApp.fetch(API + pfad, optionen);
  var status = r.getResponseCode();
  if (status >= 300) {
    if (still) return null;
    throw fehler("clickup", "ClickUp " + status + ": " + r.getContentText().slice(0, 200));
  }
  return JSON.parse(r.getContentText() || "{}");
}

function schluessel() {
  var s = PropertiesService.getScriptProperties().getProperty("CLICKUP_TOKEN");
  if (!s) throw fehler("einrichtung", "CLICKUP_TOKEN fehlt");
  return s;
}

function text(wert, grenze) {
  return typeof wert === "string" || typeof wert === "number" ? String(wert).trim().slice(0, grenze) : "";
}

function fehler(art, nachricht) {
  var f = new Error(nachricht);
  f.art = art;
  return f;
}

function antwort(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Einmal im Editor ausführen: legt den Code an, prüft Schlüssel und Liste, zeigt den Code fürs Protokoll
function einrichten() {
  var e = PropertiesService.getScriptProperties();
  if (!e.getProperty("CODE")) e.setProperty("CODE", Utilities.getUuid().replace(/-/g, "").slice(0, 12));
  var fehlt = ["CLICKUP_TOKEN", "LISTE"].filter(function (k) { return !e.getProperty(k); });
  if (fehlt.length) {
    console.log("Noch in die Skripteigenschaften eintragen: " + fehlt.join(", "));
  } else {
    var liste = clickup("get", "/list/" + e.getProperty("LISTE"));
    console.log("Schlüssel und Liste stimmen. Liste: " + liste.name);
  }
  console.log("Code für den Link an den Kunden: #fb=" + e.getProperty("CODE"));
}
