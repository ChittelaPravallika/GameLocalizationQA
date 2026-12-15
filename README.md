# Game Localization QA

Use Node.js 20 or later. No packages or API keys are needed. Supply UTF-8 JSON with one flat string dictionary per locale as shown in sample.json.

    node qa.mjs sample.json
    node --test qa.test.mjs

Keep game files outside this public repository. To compare releases, supply the source locale and previous file.

    node qa.mjs ../current.json en ../previous.json

Every locale present except the source is checked. Missing or blank translations and changed simple placeholders such as {0}, {name} and %s are errors. Identical strings, changed digit groups and unchanged translations after a source edit are review warnings.

Exit codes are 0 for no errors, 1 for translation errors and 2 for invalid input. This starter cannot detect an entirely absent locale, assess linguistic accuracy, parse complex ICU messages or check screen layouts.

## Updates

From the project folder run git pull --ff-only to retrieve new commits.
