# Trader Assistance

A browser extension for the Path of Exile 1 and 2 trade sites.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way. GGG has not approved this extension. It reads listings on the trade page, so using it may put your account at risk.

## Chrome

1. [Download the ZIP](https://github.com/Azzam0/Trader-Assistance/archive/refs/heads/main.zip) and extract it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Choose Load unpacked and select the `chrome` folder.

To update, export your libraries first. Then replace the files in the same `chrome` folder, click Reload on `chrome://extensions` and refresh the trade pages. Keep the folder in the same place, or your saved searches will appear empty.

## Firefox

Open the [latest release](https://github.com/Azzam0/Trader-Assistance/releases/latest) in Firefox and click the XPI file to install it. Firefox then installs new versions automatically.

## Development

The code lives in `chrome` only. `node build.mjs` builds the Firefox package in `dist/firefox`, using the few Firefox-specific files in `firefox`.

Run `node --test tests/build.test.mjs` to check both builds. `tests/browser.mjs` checks the Chrome build in a real browser.

The "Sign Firefox version" workflow signs the current version with Mozilla and publishes it. Start it by hand.
