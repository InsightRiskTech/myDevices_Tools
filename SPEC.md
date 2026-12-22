# myDevices Tools: specification

Version 1, December 2026. Status: first iteration.

## 1. Purpose

The myDevices platform is powerful but not easy for a person to use. This page gives the internal team ten small tools that **prepare** myDevices work: they check input and produce clean lists, names, hex payloads, CSVs, prompts and step-by-step instructions. A person then uses those in the myDevices app, the myDevices Console, or Claude.

**V1 is prep only. The page never contacts myDevices.** The myDevices Admin API secret cannot live in a browser page, because anyone who opens the page could read it.

Where a tab needs current data from myDevices, the user can:

- paste a list,
- import a CSV (each has a downloadable template), or
- press **Ask Claude**, which copies a prompt telling Claude, with the myDevices connection, to return exactly that CSV layout.

## 2. Access gate: what it does and does not do

On load the page shows only a sign-in screen with the tool name. The user enters their own monday.com API token. The page checks it by reading one board, and opens the tools only if that works.

**What it protects:** data loaded from monday *after* sign-in, such as alert standards. monday decides who can read the board; a person without access gets nothing.

**What it does not protect:** the page's code. This repository and the hosted files are public, and anyone can read them, including every tab's code, without signing in. The gate hides the tools from casual visitors; it is not a lock on the code. For that reason nothing internal may be put in the code.

Token handling:

- Sent only to `api.monday.com`. A content security policy in `index.html` blocks connections to any other host.
- Kept in `sessionStorage` (gone when the browser tab closes). "Remember on this device" is off by default and moves it to `localStorage`.
- Never logged, never put in a URL. **Sign out** removes it from both places.
- If the browser cannot reach the monday API, the page says so and stays locked. There is no bypass.

Imported or board-derived alert rules that a user saves in the Alert designer stay in that browser after sign-out. "Sign out and clear my data" removes them too. Use it on shared computers.

## 3. Public repository rules

Never commit: secrets, tokens, client or project names, site addresses, contact names, emails, phone numbers, real device EUIs, titles or links of saved reports, or threshold values from the monday board. This covers examples, tests and commit messages. Samples are invented and marked as samples.

User input stays in the browser. Only preferences, the setup sheet without its people, and designer rules are saved (`localStorage`, wrapped in try/catch). Pasted user lists, contact details and device lists are never saved. **Clear my data** removes everything saved except the sign-in.

All pasted, imported and API text is written to the page as text, never as HTML. CSV exports neutralize cells that a spreadsheet could run as formulas (starting with `=`, `+`, `-` or `@`), except plain numbers and phone numbers.

## 4. Tabs

| Group | Tab | What it produces |
|---|---|---|
| Sites | New client setup | Setup sheet, ordered checklist, CSVs for other tabs, Claude prompt, go-live checklist |
| Sites | Site check | Problems to fix before a deployment counts as complete |
| Sites | Retire site | Retired IDs, real-ID list for returns, checklist. **Draft: process being finalized** |
| Devices | Add sensors | Clean ID list, Bulk Search list, ID and name CSV |
| Devices | Move and rename | Before/after table, CSV, checklist |
| Devices | Downlinks | Hex payloads and a decoder for Milesight EM300 and Dragino LHT65N |
| Alerts | Alerts | Site review, alert designer with coverage grid, heat index calculator |
| Reports | AI reports | Which sites have reports, ranked ideas, prompt builder |
| Users | Users | Bulk add, bulk configure, directory, emails from an alert |
| Help | Knowledge | Articles, glossary, "which one do I use?" helper |

### Key rules shown in the tools

- One invalid Device Use value rejects a whole batch. For the EM300-SLD, "Others" and "Smart Home" were accepted and "Construction" was rejected.
- "Others" comes with no leak alerts, so nobody is notified until alerts are added.
- Moving a device deletes its alerts and removes it from reports and sensor maps. Widgets that use it need updating.
- A deployment is not complete until every required device is reporting.
- Retiring: change the ID on the existing record. Never add a blank placeholder and delete the original, because that erases the history.

### Downlinks

**Milesight EM300**: FPort 85, hexadecimal, confirmed on, little-endian. Commands are packed into downlinks of 11 bytes or less, because weak-signal sensors on the slowest data rate accept only 11 bytes. Alarm reporting is labeled *not yet verified for the EM300-SLD*: Milesight documents the command in the EM300-ZLD guide.

Two presets. **Standard**: report every 6 hours. **During deployment**: report every 10 minutes, then send the standard when the deployment is done. Both collect every 5 minutes, turn storage and retransmission on, use a 600 s retransmission interval, a threshold of 1 to 41 C, and alarm reporting every 5 minutes 5 times. The reporting times are confirmed; the rest of the preset is still an assumption.

**Dragino LHT65N**: ported from an existing working builder. Standard: `AT+WMOD=2,60,7`, `AT+ARTEMP=4,44`, `AT+LEDALARM=1`, 5-minute transmit interval. **These downlinks have not been confirmed landing on a real sensor.** The current Dragino manual page gives hex for WMOD, TDC and LEDALARM; the hex for ARTEMP and reset came from the earlier builder and was not found in that page. Rate-of-rise alarms need the external probe.

### Alerts: one rule model, two views

Each rule has four layers and is written once, not once per sensor model:

1. **Hazard**: what can go wrong and what it damages.
2. **Conditions**: region, months, project phase, site conditions.
3. **Response**: severity, who is notified, what they do, urgency.
4. **Device setup**: one line per sensor model with reading, threshold, duration and device rules.

Plus source, notes and status (idea, proposed, testing, approved, retired).

Duration is stored as time and converted: **readings = desired duration / reporting interval**, rounded up. The tool warns when a fixed count gives a very different duration at the site's real interval (more than 1.5 times off either way).

Matching: monday board tags are treated as *any* match (a rule tagged with a region or a risk applies if either is true). Designer rules default to *all* (region **and** months **and** phase **and** at least one listed condition). Each rule can be switched.

The code contains hazard names only. Rules come from monday after sign-in, or from a CSV. Board columns are mapped **by title** in one place, `config.js` under `board.columns`, so a revamped board needs only that edit. Blank cells and placeholder rows are listed as "needs finishing" and never treated as standards.

Offline alerts: sensors are logged after 24 hours with nobody notified; gateways notify everyone on the site's alert list after 4 hours. Both are set in `config.js` under `offline`. Because silent sensors notify nobody, run Site check regularly.

Regional priorities: low temperature in the northern regions; high humidity in coastal and southern regions; low humidity in the Midwest and Mountain West; high temperature everywhere, plus worker heat exhaustion risk in the Southwest. State-to-region mapping is an editable starting point. Alaska, Hawaii and Texas need a judgment call.

### Heat index

Uses the National Weather Service (Rothfusz) equation with both published adjustments. The federal OSHA heat rule was still **proposed, not in force**, when checked on December 21, 2026; its proposed triggers are a heat index of 80 F (initial) and 90 F (high heat). These are heat index values, not air temperatures. A sensor in a stairwell or enclosure does not measure conditions where people work, and direct sun is not included. This is an aid, not a replacement for the contractor's heat safety plan. Some states have their own rules.

### AI reports: known data limits

These are shown in the tab and built into every prompt.

- Alert event details cover only about the last 30 days; daily notification counts go back further.
- Daily check-in and signal history goes back about 2 years.
- Temperature and humidity summary tables can be empty for some sites even when raw readings exist.
- Leak status and water flow may be available only through raw reading exports, so a live report may not show them. Leak and flow ideas are marked "check data first".
- A saved report uses each viewer's own access, so sharing it does not reveal sites they cannot see.

## 5. Structure

Plain HTML, CSS and JavaScript. No build step, no framework, no outside files.

```
index.html              page shell, script list, content security policy
config.js               board ID and column titles, devices, regions, hazards, tab groups
shared/core.js          DOM, CSV, copy, storage and import helpers
shared/monday.js        sign-in and board reading
shared/app.js           sign-in screen, navigation, tab memory
shared/app.css          styles, light and dark
tools/<tool>/logic.js   pure functions, tested in Node
tools/<tool>/ui.js      the tab's screen
tools/knowledge/articles.js   all help articles (edit this to change help)
tools/ai-reports/library.js   all report ideas (edit this to change reports)
tests/run.js            node tests/run.js
```

To merge with other internal tools: everything hangs off one global, `MDT`; storage keys start with `mdt:`; CSS sits under `.mdt`; all paths are relative, so no site address is assumed. A tool is one folder plus one `MDT.tool({...})` call.

## 6. Later phases (not built)

1. **Deployments tab** (first planned addition). The desk half of the separate offline phone app for sensor deployments (FieldDeploy). Set up floor plans and planned locations before a trip, then import the app's CSV, review it, fix names, and pass the list to Add sensors, Alerts and Site check.
2. **Hosting with Microsoft sign-in**, likely Azure Static Web Apps, plus a small backend that keeps the myDevices secret private. To be discussed. It would enable: seeing every user and report, reading a site's alerts, creating companies and locations, making changes, and a gate that protects the code as well as the data.
3. **One site for all internal tools.** This page is kept easy to merge (section 5).
4. **Testing proposed alerts against past site history** to see how often they would have fired. Liked, and paused.
5. **Internal-only articles on a monday board.** Suggested columns: Title, Group (hardware, platform, process), Body (long text), Applies to (device dropdown), Source link, Owner, Status (draft, reviewed, retired), Last reviewed. The Knowledge tab would load it after sign-in and mark those articles "internal".

Left out on purpose, because other internal tools cover them: floor plans, stock counts, uptime scoring.

## 7. Suggested monday board structure for alerts

The current board has one row per hazard *and* sensor model, so one policy change means editing several rows. Suggested:

- **Alert Rules** board, one item per rule: Hazard (status), Damages (dropdown: property, finished work, people), Regions, Months, Phases, Site conditions (separate dropdowns instead of one mixed column), Match (any/all), Severity, Notify, Action, Urgency, Source, Notes, Status (idea to retired), Owner, Last reviewed.
- **Device Setups** as subitems or a connected board, one item per sensor model: Model, Reading, Above, Below, Unit, **Duration in minutes** (replaces a fixed reading count), Usual reporting interval, Device rules, Trigger, Group or single. A formula column can show readings = duration / interval.

The designer's full CSV uses these same fields, so it can seed the new boards.

## 8. Choices made while building

- **Order of tabs**: grouped into six sections so ten tabs work on a phone (bottom bar on phones, side list on laptops).
- **Dates without a time zone** in imported "last seen" values are read as the viewer's local time.
- **Phones**: 10-digit numbers are treated as US numbers.
- **Board rows imported to the designer** come in as "approved" when complete, because they are today's standard, and as "idea" when incomplete.
- **Internal email domain** starts blank so that no company detail is in the code.
- **System fonts only**, so the page contacts no third party except monday.

## 9. Not verified yet

- The monday API was not called from a hosted copy of this page. The gate was tested with made-up data only.
- Milesight alarm reporting on the EM300-SLD, and any Dragino downlink on a real sensor.
- Exact button names in the myDevices app and Console. Steps use general wording where unsure.
- Knowledge articles carry a "needs Insight Risk review" mark until someone checks them.
- The TEKTELIC gateway guide and the Dragino LWL04 manual could not be opened during the build, so those articles stay general and link to the maker.

## 10. Publishing

GitHub: Settings, Pages, "Deploy from a branch", default branch, root folder. `.nojekyll` is included.

## 11. Sources

- NWS heat index equation: https://www.wpc.ncep.noaa.gov/html/heatindex_equation.shtml
- OSHA heat rulemaking: https://www.osha.gov/heat-exposure/rulemaking
- OSHA proposed rule text: https://www.osha.gov/laws-regs/federalregister/2024-08-30
- Milesight EM300-ZLD guide: https://resource.milesight.com/milesight/iot/document/em300-zld-user-guide-en.pdf
- Dragino LHT65N manual: https://wiki.dragino.com/docs/LoRaWAN-End-Node/temperature-humidity-sensors/lht65n/
- myDevices report examples: https://mydevices.com/examples/
