# Desktop Release

## Ablauf

1. `apps/desktop/package.json` auf die gewünschte Version setzen.
2. Sicherstellen, dass `main` grün ist.
3. Tag `vX.Y.Z` erstellen und hochladen.
4. GitHub Actions baut:
   - macOS `arm64`
   - macOS `x64`
   - Windows `x64`
5. Der Release-Workflow veröffentlicht die Dateien in GitHub Releases.

## Primäre Dateien

- `EssaySaver-X.Y.Z-windows-x64.exe`
- `EssaySaver-X.Y.Z-mac-arm64.dmg`
- `EssaySaver-X.Y.Z-mac-x64.dmg`

## Technische Zusatzdateien

- `latest.yml`
- `latest-mac.yml`
- `*.blockmap`
- macOS-`zip`-Dateien für die Update-Prüfung

## Update-Verhalten

- Windows lädt Updates direkt in der App und installiert sie nach einem Neustart.
- macOS prüft neue Versionen in der App, öffnet dann aber nur den passenden Download.
- Ohne Apple-Signierung gibt es auf macOS bewusst keine direkte Installation in der App.

## Signierung

- macOS kann später über `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_API_KEY`, `APPLE_API_KEY_ID` und `APPLE_API_ISSUER` aktiviert werden.
- Windows bleibt vorerst unsigniert. Optional vorbereitete Variablen sind `WIN_CSC_LINK` und `WIN_CSC_KEY_PASSWORD`.
