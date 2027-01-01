Trader Assistance 1.3.1 | Google Chrome desktop 141+
Extract this ZIP, open chrome://extensions, enable Developer mode and
choose Load unpacked. Select the folder containing manifest.json.
Keep the folder in place. To update, back up your libraries first, replace
the files in the same folder, click Reload and refresh trade pages.
Change shortcuts at chrome://extensions/shortcuts.

Trader Assistance is an independent tool. Grinding Gear Games does not sponsor, endorse or operate it.

Version 1.3.1
The installed version is shown at the bottom of Settings.
Closing the sidebar no longer leaves an empty panel over the page.

Version 1.3
Replace search in a saved search's menu swaps its link for the search that
is open now. Check the name and price, then save.
Open all searches opens one tab every 1.5 seconds.
An open menu stays open while exchange rates refresh.
Copy link works from the sidebar on trade pages.
A failed update check is repeated after 30 minutes.

Version 1.2
The sidebar shows a line when a newer version is on GitHub. It checks at
most every six hours and sends no saved searches or account details.

Version 1.1.1
The toolbar button and shortcut open the sidebar on pages without the drawer.
One unreadable saved link no longer stops the whole library from loading.
Minimum only fills Max instead of Min for modifiers where lower is better.

Version 1.1
Remembers folded folders per game. Middle-click a Saved or History entry to
open it in a background tab. Adjust width under Settings > Appearance.
Improved icon recovery, item copying, stat validation and folder labels.
Version 2.0 is reserved for major changes.

Setup opens in a centred popup. The trade page remains usable around it.

On the first trade page, choose Finish to apply setup or Skip to leave
your current settings unchanged. Replay setup under Settings > General.
Settings > History > Colour history names by rarity is on by default.
Normal is grey, Magic blue, Rare yellow and Unique orange. Searches with
unknown or mixed rarity, including older entries, use white. Search again
with an explicit rarity to update a history entry.
Copy item now includes a clipboard fallback and red failure message.

The shorter two-line logo keeps the round icon. Validate stats is also
available for Count. The switch applies across groups. In a Tier menu,
enable Minimum only and pick T2 to fill Min and clear Max.
Use Copy item beside the listing links and paste in Path of Building's
Items tab. Check the imported rolls, sockets and special modifiers.
When original item text is unavailable, the extension reconstructs the
item from visible English listing data and marks the copy for review.
No additional requests are made to the trade service for copying.

Saved trade items
Choose ⋯ → Open all searches on a folder to open its own trade searches
in separate background tabs. This includes completed searches and skips
subfolders and reference pages. The number shows how many tabs will open.
Drag an item or folder by its name. Drop at the top or bottom edge of
another row to reorder. Drop onto the middle of a folder to move inside.
Drag a folder to the bottom target to make it top level. Moving between
parents requires confirmation. Reordering within a parent saves immediately.
Mark complete and Undo completion are in the item's menu. They preserve
the original save date. The PoE tabs switch libraries. The quick links
below open the selected game's Trade home, Wiki, Craft of Exile, PoEDB and POE Ninja.
Quick links and the scales button open new tabs. The tab preference applies to saved items and history.
A partial purchase crosses out the total and shows the outstanding cost.
When all items are complete the original total remains visible once.
Hover a converted price to compare the unit rate and the full conversion.

Settings > General
Settings start collapsed. Font size defaults to 15 px and ranges from 12 to 24 px.
View your Chrome sidebar shortcut, toggle Quick links, show or hide
the draggable extension icon. Drag vertically along the edge to move it.
The toolbar button remains available if the orb is hidden.
Settings > Website access
Add a specific HTTPS host, or opt into all HTTPS sites. Confirm the new
permission in Chrome, then reload already open pages. Chrome-restricted
pages are excluded. Bookmarks from added hosts go into the selected game.
A host permission covers all paths on that host. Remove it here to disable
the drawer there. All-sites access still covers individually removed sites.
Removing access leaves bookmarks in place. Full URLs may contain sensitive
information, so review them before sharing a backup. The extension does
not record browsing history on non-trade sites.

Settings > Game data
Six-hour checks are enabled by default. You can also check manually while Chrome runs. Craft of Exile
provides the two calculator data files. Only parsed JSON data is used.
Updates cover item bases, modifiers, tiers and item levels. Each game
retains the last usable version if validation or download fails. The
timestamps track local checks and changes, not GGG patch release times.
Unique validation uses a bundled reference snapshot only. Validate stats
marks possible conflicts with a red strikethrough. Special modifiers,
variants, legacy items and incomplete data can cause false positives.
Check the actual item before dropping a stat. Validation never changes
your selection or submits a search.
Sources for unique item reference data (item data copyright Grinding Gear Games)
https://github.com/PathOfBuildingCommunity/PathOfBuilding/tree/dev/src/Data/Uniques
https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/dev/src/Data/Uniques
https://www.craftofexile.com/json/data/main/poec_data.json
https://www.craftofexile.com/json/poe2/main/poec_data.json
Additional currency icons from POE Ninja, GGG and PoE2DB.
https://poe2db.tw/us/Adaptive_Catalyst
Choose PoE Trade under Appearance for slate menus and ivory text.
The tier button and its menu use the saved theme.

GGG terms apply. Ask GGG about permission before using features that
read listings, such as suggested prices and item links.
https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy

Game libraries
Choose visible shortcuts under General. On a matching website, open a folder
and select Save current page. Trade links, Wiki pages, crafts, database pages
and personal links can share folders. Only trade searches count toward costs.
Previously saved site libraries are merged by game when storage is retained.
If old Web folders are found, select a game to bring them into that library.
For a Web JSON backup, select the desired game before importing.
A folder export contains its entire branch, including any external links.
Check each URL for sensitive parameters before sharing.
On Craft of Exile, save after the URL reflects the desired craft. If no
game parameter exists, select the correct Craft tab first. A bookmark only
restores what the website stores in its URL. Reference sites have no
automatic browsing history. Website access lets Trader Assistance display the
drawer, read the active page title and URL, and save pages on request.
Allow Chrome access for the websites you use and refresh existing tabs.

Search fields and tier ranges
Click an empty Search Items or Add Stat Filter input to start with ~. Delete
it to type a normal query. Clicking the empty field again restores it.

Select a base or an item category, then add an explicit numeric stat such
as +# to maximum Life. Use Tier next to the native Min and Max fields to
fill both bounds. Choose Clear tier to reset both. Selecting T2 means the
exact T2 range. To include better tiers, turn on Minimum only before selecting T2. Normal values come
from the included Craft of Exile data. They exclude catalyst effects and
other bonuses. When the base is unclear, use the labelled item groups.
The English trade forms use base-specific numeric modifiers. Flat damage
ranges use the average of both rolls. For example, 12–19 to 22–32 damage
corresponds to average damage from 17 to 25.5. Overlapping averages can
return adjacent tiers. Detected unique searches hide the picker. Pseudo,
special, hybrid and unrecognised modifiers may need manual input.

Save from a folder
Open a trade page and click the Trader Assistance medallion on the page edge. The game
tabs always switch libraries. Saved links,
folders, history and icon choices are separate. The settings gear shows rates
for the game and league on the actual trade page.

Use New folder to create a main folder. Use Save search under an open
folder. Its ⋯ menu lets you export, create a subfolder, edit, move, share or
delete a folder. Confirming deletion also removes nested folders and saved links.
The search's ⋯ menu has Edit name and price, Mark complete or Undo completion, Move search, Copy link and Delete
search. Moving a search preserves its price and date. Totals include all
descendants. A move inside one parent leaves that parent's total unchanged.
Open a results page and select the matching game tab before saving.
The name comes from Search Items. If empty it becomes Item 1, Item 2 and
so on within that folder. You can change the name and price before saving.
The local save date uses dd/mm/yyyy. Older entries without a recorded date
display Date unknown. Editing an item preserves its original date.

Build costs
The initial price is the cheapest comparable offer rendered on the current
page at save time. It is a snapshot. Bulk ratios, hidden offers and results
not yet loaded are excluded. No additional trade searches are sent. If
mixed currencies cannot be compared, set a price manually. Offers outside
the four supported currencies may be converted using your market rates.
Use the search menu to change any price later. To capture a new lowest price,
open the saved search, wait for results, edit it and use Use lowest loaded price.

Choose Total currency when creating or editing a folder. Every parent
includes its own items and all children once. Each total uses the original
item prices, even when a child displays another currency. Totals use your
manual rates or locally available poe.ninja rates for each item's game and
league. Open that league to refresh the cache. Missing prices or rates show
a partial count such as 2/3 priced. A blank price is unknown. Enter 0 for
items you own. Select Hide total to omit a folder total.

League artwork
PoE 1 uses minimap symbols. PoE 2 uses Atlas map content icons. Tablets
are available only under General. See map-icons.txt for asset URLs.
Older mechanic icons migrate where there is a matching symbol.
Settings and history
Click Search to record an item name or category and rarity. Editing filters does not create history entries.
History retains up to 200 searches per game by default. Search by name or
league. Use the gear to choose a limit, retain until cleared or turn off
recording. Private windows do not record searches. Clear history takes effect
on confirmation. Saved searches and history open in the current tab unless
you choose New tab under General. The edge drawer remembers its open
state across trade page reloads and navigation in that tab for this session.
Chrome controls the separate native sidebar.

General includes item links and optional short numbers for saved prices,
totals and listing conversions. Exact saved amounts remain in the editor.
PoE Trade is the default theme. Under Appearance, choose Automatic, Push content or Overlay and the left or right edge.
Automatic reserves space on the supported PoE sites when at least 760 CSS pixels remain for the page. Other sites use Overlay.
Fixed elements and minimum page widths may still cause overlap. Choose Adjust sidebar width in Appearance, then drag the inside edge. Available width depends on the viewport.
Search settings or expand sections. Use Save all settings to commit changes and stay in settings. Close leaves settings.
Appearance includes ten themes and Custom. Folder colours are independent
and shared across games. You can set additional levels after creating them.
The drawer width setting affects the medallion drawer. Chrome controls
the native sidebar width. Cancel discards appearance previews.

Import, export and sharing
Export downloads the selected game's folder tree, icons and saved links as
JSON. Export each game separately to back up both. Settings and history stay
local. Import accepts a JSON backup or a shared folder link. A legacy mixed
backup is split by trade URL. Shared ancestors are copied where necessary.
Empty folders follow their parent, icon or selected game. Existing search URLs
keep their original names and folders during a merge.

Open the folder menu and choose Export & share, then Copy link or Download JSON to share that branch. The compressed
link includes names, dates, prices, complete URLs, icons and subfolders. Check private
labels before sharing. Trader Assistance does not upload this data to a shortener.
Anyone with the full link can read its contents. The fragment can be seen by
scripts on the destination page and in browser history. A recipient with Trader
Assistance can open the link and confirm the preview or paste it into Import. Use
Import if a sign-in redirect drops the fragment. Larger folders can exceed chat
message limits. Use JSON for large exports.
The toolbar and shortcut toggle the in-page drawer on supported pages.
If the side button is missing, verify site access for the appropriate game
in Chrome's extension permissions and refresh the trade tab.
https://www.pathofexile.com/trade/search
https://pathofexile2.com/trade/search/poe2

Prices
POE Ninja is the default source. Trader Assistance requests Chrome access to
https://poe.ninja/ at install time. If previously revoked, use Enable rates
or Chrome's site permissions. The source receives the game and public league
name plus normal connection details, including IP address. It receives no item
names, saved searches or trade account credentials.
Settings shows Divine to Exalted and Chaos, and Mirror to Divine, when available.
Values are market estimates. The displayed time is the local fetch time.
Rates are cached for 15 minutes in PoE 1 and 60 minutes in PoE 2. Cached values
are labelled if the last refresh failed. Unsupported leagues are not substituted.
Use the gear to set the currency icons on listings. The asking currency
is already on the listing, so it is skipped in the extra conversions.
Use POE Ninja rates is checked by default. The three exchange ratios are
read-only until you uncheck it. Untick to edit them, then select Save all settings. Tick it again and save to return to automatic rates.
Manual rates control conversions while POE Ninja remains visible for comparison.
Use Exalted or Chaos per Divine, and Divine per Mirror. Leave unknown rates empty.
Hide rates and conversions stops new price requests and hides the panel's
exchange section and extra listing prices. Use the gear to turn rates back on.
Conversions appear beside the asking price when recognised.

Item links and Craft of Exile
The gear toggles listing links to Wiki, Craft of Exile and PoEDB.
The item links appear at the top of each listing. The crafting link reads
the English item base, item level, explicit affixes and displayed tiers. When
a tier is absent the extension checks the numeric roll against the base's
tier ranges. Craft of Exile receives the base, item level when present and
recognised explicit rolls on the item. The beta shows the matches under
Modifier types and leaves Requirements empty. Base implicits stay separate.
Special modifiers, unsupported tiers and ambiguous matches may be omitted.
If the level is unavailable, the beta defaults to level 100. Check enhanced
rolls and item state before crafting. The link is a partial reconstruction.
https://beta.craftofexile.com/
No live search automation, whispering or game client interaction.
Trader Assistance is independent and is not affiliated with or endorsed by Grinding
Gear Games or the linked services. Currency artwork by Grinding Gear Games.
Rates and currency icons from https://poe.ninja/docs/api
Beta calculator mappings bundled on 20 December 2026. Legacy game data
and modifier IDs retrieved on 19 December 2026.
https://beta.craftofexile.com/?game=poe1
https://beta.craftofexile.com/?game=poe2
Website icons are the respective site favicons.
https://www.poewiki.net/   https://www.poe2wiki.net/
https://poedb.tw/          https://poe2db.tw/

Artwork sources
Game imagery belongs to Grinding Gear Games. Icons are packaged locally.
https://web.poecdn.com/ and https://assets.poe.ninja/
https://www.poewiki.net/wiki/Ascendancy_class
https://www.poe2wiki.net/wiki/Ascendancy_class
https://www.poewiki.net/wiki/Scarab
https://www.poe2wiki.net/wiki/Precursor_Tablet
poe.ninja favicon via https://icons.duckduckgo.com/ip3/poe.ninja.ico
Game logos and general item artwork from the community wikis
https://www.poewiki.net/wiki/Path_of_Exile
https://www.poe2wiki.net/wiki/Path_of_Exile_2
https://www.poewiki.net/wiki/Map
https://www.poe2wiki.net/wiki/Waystone
https://www.poe2wiki.net/wiki/Charm

Stat validation and artwork
Validate stats appears beside Stat Filters and Count. It checks likely compatibility
with the known affixes and supported resistance totals. An unmarked row
may be unknown. Sockets, special sources and variants may change validity.
Turning validation off only clears warnings. Eligible explicit modifiers
keep tier pickers. Pseudo stats do not have individual modifier tiers.
Icons for all 49 labels in the reference layouts include custom level
and stack symbols. Fated uses Alchemist Fate as a representative icon.
https://www.poewiki.net/wiki/Fated_item
https://www.poewiki.net/wiki/Unique_item
https://poedb.tw/us/Crafting_Bench
https://poedb.tw/us/Memory_Strands
https://poe2db.tw/us/Djinn_Barya
