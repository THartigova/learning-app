# StudySpace
 
Osobní studijní platforma s AI. Student nahraje fotku rozvrhu, připojí kalendáře a zadá termíny testů. Aplikace pak sama navrhne, **kdy a jak dlouho se učit**, vygeneruje kartičky a zkušební testy z jeho vlastních materiálů a podle výsledků **přizpůsobí tempo**.

## Co umí
 
| Funkce | Jak funguje |
|---|---|
| **Rozvrh z fotky** | Vision model přečte fotku školního rozvrhu, student ho zkontroluje a potvrdí. Z něj vzniknou předměty. |
| **Materiály** | Text, odkaz na webovou stránku nebo fotka poznámek. |
| **Kalendáře** | Až 5 kalendářů přes tajnou iCal adresu (Google, Outlook, iCloud). Bez OAuth, jen čtení. |
| **Plán učení** | Deterministický plánovač umístí session do volných oken mezi školou a událostmi z kalendářů, nejpozději den před testem. |
| **Přizpůsobení tempa** | Počet a délka session se mění podle připravenosti na daný předmět. |
| **Kartičky (FSRS)** | AI vytvoří kartičky z materiálů, opakování řídí vlastní implementace algoritmu FSRS. Kartičky jdou filtrovat podle témat. |
| **Feynmanova metoda** | AI se ptá, student vysvětluje vlastními slovy, vedle se zobrazuje zpětná vazba Jasné / Nejasné / Chybí. |
| **Zkušební test** | Test z materiálů s časovým limitem a automatickým vyhodnocením, na konci přehled slabých témat. |
| **Pomodoro** | Soustředěné bloky s pauzami, hotový blok se zapíše do logu učení. |
| **Přehled** | Den na jednom místě: plán, odpočet do testu, připravenost, série dní. |
 
## Architektura
 
```mermaid
flowchart LR
    U[Prohlížeč<br/>React + TypeScript + Tailwind] -->|HTTPS, cookie| CA
 
    subgraph Azure
        CA[Azure Container Apps<br/>jeden kontejner:<br/>FastAPI + statický frontend]
        F[Azure AI Foundry<br/>gpt-5-mini]
        CA -->|user-assigned<br/>managed identity| F
    end
 
    CA -->|SQLModel / pg8000| N[(Neon Postgres)]
    CA -->|httpx, jen čtení| C[iCal kalendáře<br/>Google / Outlook / iCloud]
 
    GH[GitHub Actions] -->|build + push| R[GHCR]
    R -->|deploy, OIDC| CA
```
 
- **Jeden kontejner** obsluhuje API i frontend, takže není potřeba řešit CORS ani druhou službu.
- **Přístup k modelu bez klíčů:** aplikace se k Foundry hlásí spravovanou identitou, API klíč modelu není v repozitáři ani v prostředí.
- **Nasazení:** merge do `main` spustí GitHub Actions, který sestaví image, pošle ho do GHCR a nasadí do Container Apps (OIDC, bez uložených hesel).
 
## Jak funguje plánování a tempo
 
**Plánovač** (`core/planner.py`) je záměrně deterministický, bez AI:
1. Pro každý test vezme dny od dneška do dne před testem.
2. Sessions rozloží rovnoměrně přes tyto dny, poslední je „opakování před testem".
3. V každém dni hledá volná okna mezi školními hodinami a událostmi z kalendářů (všední dny 15–20 h, víkend 9–20 h), s limitem 90 minut učení denně a pauzou 10 minut.
 
## Technologie
 
| Vrstva | Volba |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS v4 |
| Backend | Python, FastAPI, SQLModel |
| Databáze | Neon Postgres |
| AI | Azure AI Foundry, `gpt-5-mini` (text i obraz, odpovědi v JSON) |
| Hosting | Azure Container Apps |
| CI/CD | GitHub Actions → GHCR → Container Apps (OIDC) |
| Kalendáře | `icalendar`, `recurring-ical-events` |
 
## Spuštění lokálně
 
Aplikace se konfiguruje proměnnými prostředí: připojení k databázi, tajný klíč pro JWT a adresa Foundry.
 
```bash
# backend
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
 
# frontend (druhý terminál)
cd frontend
npm install
npm run dev
```
 
Frontend běží na `http://localhost:5173`, dokumentace API na `http://127.0.0.1:8000/docs`.
 
## Roadmap
 
- Ukládání naplánovaných session (návrh / přijato / hotovo) a ruční posun v kalendáři.
- Automatické testy pro `fsrs.py`, `planner.py` a `pace.py`.
- Propojení kalendářů přes OAuth místo tajné adresy.
- Azure Blob Storage pro originály nahraných fotek a dokumentů.
- Import PDF a prezentací jako materiálů.
- Trénink vlastních vah FSRS z uživatelových dat.
 
