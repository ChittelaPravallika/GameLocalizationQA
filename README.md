# Game Localization QA

Use Node.js 20 or later. Run npm ci to install the dashboard dependency. No API key is needed. Supply UTF-8 JSON with one flat string dictionary per locale as shown in sample.json.

    node qa.mjs sample.json
    node --test qa.test.mjs

Keep game files outside this public repository. To compare releases, supply the source locale and previous file.

    node qa.mjs ../current.json en ../previous.json

Every locale present except the source is checked. Missing or blank translations and changed simple placeholders such as {0}, {name} and %s are errors. Identical strings, changed digit groups and unchanged translations after a source edit are review warnings.

Exit codes are 0 for no errors, 1 for translation errors and 2 for invalid input. This starter cannot detect an entirely absent locale, assess linguistic accuracy, parse complex ICU messages or check screen layouts.

## Updates

From the project folder run git pull --ff-only to retrieve new commits.
## Browser dashboard

Run npm start, then open the local address printed in the terminal if the browser does not open automatically. Stop with Ctrl+C.

Select Import JSON to replace the demo. Choose your source language and optionally add the previous release. Coverage is the percentage of target entries with nonblank values, rounded down. The review queue lists issues, so one translation can appear more than once. Export CSV includes all pages matching the active filters. Refreshing clears imported data.

## Folder scanner

Install dependencies with npm ci before running npm start. Paste a local locale file path, a folder with language files, or the parent of language folders. Select Scan folder and confirm the source language. Use Review or CSV on each language card.

The scanner recognizes UTF-8 properties, JSON and static JavaScript object assignments by content. It never executes scripts. Use language codes such as en, bg, es_es and zh-TW. Shared directories such as common are skipped. For duplicate keys across files in a language the first value wins and conflicting values are flagged. Review skipped items after each scan.

