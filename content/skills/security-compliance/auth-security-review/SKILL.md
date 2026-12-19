---
name: Auth Security Review
slug: auth-security-review
category: Security & Compliance
summary: "Login, Sessions, Rollen und Berechtigungen systematisch auf Umgehungen und Logikfehler prüfen – vom Cookie bis zur objektbezogenen Autorisierung."
whenToUse: "Vor dem Launch einer Anwendung mit Login, nach Änderungen an Auth-Flows oder wenn Rollen und Mandanten sauber getrennt werden müssen."
whenNotToUse: "Für reine Passwort-Policy-Fragen ohne technischen Auth-Flow oder für Systeme ohne Authentifizierung."
tags: [authentication, authorization, sessions, oauth, rbac]
tools: [jwt, cookies, oauth, postgres]
triggers:
  - "Ist unser Login-Verfahren sicher?"
  - "Auth-Flow reviewen"
  - "Rollen und Berechtigungen richtig prüfen"
  - "Session-Cookies sicher konfigurieren"
  - "Review our authentication and authorization"
examples:
  - task: "Prüfe unsere JWT-Session und Rollenprüfung auf Umgehungen"
    context: "Next.js, HttpOnly-Cookie, Rollen admin/member, API-Keys für Agenten"
  - task: "Design secure OAuth login with Google for our app"
    context: "NextAuth oder Eigenbau, Account-Verknüpfung per E-Mail"
  - task: "Kann ein Kunde die Daten eines anderen Kunden sehen?"
    context: "Postgres, alle Queries laufen über einen gemeinsamen Helper"
riskLevel: medium
version: "1.0.0"
author: SkillDesk
license: MIT
---
# Auth Security Review

## Prüfmatrix

1. **Registrierung und Login:** E-Mail-Normalisierung, generische Fehlermeldungen (keine User-Enumeration), Rate Limiting und Backoff, sichere Passwortableitung (Argon2id, scrypt oder bcrypt mit angemessenen Parametern), keine selbstgebauten Krypto-Verfahren.
2. **Sessions und Tokens:** Zufällige, ausreichend lange Session-IDs oder signierte Tokens mit Ablauf; `HttpOnly`, `Secure`, `SameSite=Lax/Strict`; Rotation nach Login und Rechtenänderung; serverseitiger Widerruf; Logout löscht Cookie und Session.
3. **Rollen und Rechte:** Die authoritative Rolle kommt aus der Datenbank, nicht aus dem Token oder Client. Jede Server Action und jeder Route Handler prüft selbst. Admin-Funktionen sind nicht nur im UI versteckt.
4. **Objektbezug und Mandanten:** Jede Query auf geschützte Ressourcen filtert nach Eigentümer/Mandant. IDs werden nie als Berechtigungsnachweis behandelt. Massenzuweisung (Mass Assignment) verhindern.
5. **OAuth/OIDC:** State- und PKCE-Schutz, exakt erlaubte Redirect-URIs, Prüfung von Issuer, Audience und Signatur, E-Mail-Verifikation vor Kontoverknüpfung.
6. **API-Keys und Maschinenzugriff:** Nur Hashes speichern, Prefix zur Anzeige, Scopes, Widerruf, Rotation, Rate Limits, keine Keys in URLs oder Logs.
7. **CSRF und Browser-Sicherheit:** SameSite-Cookies, CSRF-Schutz für zustandsändernde Requests, sichere Header, restriktive CORS-Konfiguration.

## Ausgabe

- Befundtabelle mit Schweregrad, Ort, Szenario und Fix.
- Fokus auf ausnutzbare Lücken, nicht auf Stilfragen.
- Konkrete Codebeispiele für die wichtigsten Korrekturen.
- Testfälle: unauthentifiziert, falsche Rolle, fremdes Objekt, abgelaufenes Token, widerrufener Key.
