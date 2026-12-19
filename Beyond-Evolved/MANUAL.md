# Beyond Evolved

## Two computers on the same network

1. Host: extract the source ZIP and run **Host LAN Game.cmd**. If Windows Firewall asks, allow access on your private network.
2. In the browser, choose **Host a new room**. Share the **Guest address** and **Room code** shown under **LAN play**.
3. Guest: open that address in a modern browser on the same network, enter the code, and choose **Join / Rejoin**. Leave the personal recovery key blank on your first join. The guest needs no launcher or installation.
4. In **Room & match setup**, each player chooses **Load my deck**, then **Ready**. The host selects **First player** and chooses **Start match** once both connected players are ready. Both main decks shuffle. The selected player begins with 1 Max PP and 1 PP; the other receives their first PP on their first turn.
5. The host stays Player 1 and the guest stays Player 2 regardless of who goes first. Turns change without swapping viewing seats. Choose **Not ready** to replace a deck before starting.

The launcher keeps the authoritative game in memory and sends each browser its own hand plus public game information. Opponent hands and main-deck contents are replaced with anonymous placeholders before transmission. Opponent face-down card identities are also withheld. Testing: both hands and seat switching are disabled in LAN play. Public cards, stack layers, resources, movements, shuffles, mulligans, turns and field untapping synchronize through the host.

Keep the host launcher running throughout play. Refreshing or reopening the same app address reconnects its reserved seat using browser storage; brief network interruptions retry automatically. Disconnect returns to solo mode and stays disconnected after a reload until LAN play is opened again. Responses from an old connection cannot reactivate a disconnected seat. The host controls Rematch and New Game; both return to the ready/start screen. Either player can Undo their own action when it is the most recent shared action. A stale action is rejected and the client loads the latest table, so retry it after synchronization.

The host saves each accepted match change to `%LOCALAPPDATA%\BeyondEvolved\lan-recovery.dat`, protected with Windows DPAPI for that Windows user. Atomic replacement retains a previous checkpoint in `.bak`; unreadable checkpoints are preserved. Recovery stays outside the source ZIP and version snapshots. Restart **Host LAN Game.cmd** under the same Windows account on the same computer, then choose **Resume hosted match** if the host seat does not reconnect automatically. Match cards, deck order, hands, stacks, counters, readiness and turn tracking are restored; Undo history and session-only image URLs are not. A save failure rejects the change and retains the previous match state. Only one LAN launcher can use the default recovery folder at once.

Guests should keep their **Your personal recovery key** from the LAN dialog. If browser storage is lost, the address changes, or a different browser is used, enter the room code plus that personal key to reclaim the same guest seat and hand. Rejoining invalidates the previous guest session. Keep that key private: it grants access to your hand. The host browser never receives the guest's key. The room code alone cannot reclaim an occupied seat. A returning guest is marked Not ready if still in setup. Solo saves and installed libraries remain separate. LAN export/import is disabled; the room has two reserved seats and no spectator mode.

This is a trusted-private-network feature using HTTP, with no internet matchmaking or port-forwarding setup. The host process necessarily holds the complete game state; browser filtering protects hands from the other player's client, not from an administrator controlling the host computer. If the guest cannot connect, check the host address, Private-network firewall access, and whether the Wi-Fi isolates connected devices.

For automatic missing-card lookup on Windows, extract the source ZIP and double-click **Start Beyond Evolved.cmd**. It opens the tabletop in your default browser using a local-only PowerShell launcher. Keep its console open while playing; Ctrl+C closes the launcher. No Python, Node, account, or hosted service is required. The first lookup needs internet access.

You can still open **index.html** or the standalone HTML directly for offline play with bundled/cached details. Direct-file mode imports every card, but cannot perform automatic online lookups; it shows a launcher hint when details are missing.

A local card tabletop with an English reference library and optional automatic missing-card retrieval. Two opposing boards and beside-card inspection popups share one desktop viewport. English Standard is the intended play format; players enforce rules and deck legality themselves.

## Included

- Two player areas; main/evolve decks, hand, field, cemetery, banished and EX zones.
- Draw, shuffle, ordered whole-hand mulligans, seat-based hand concealment, testing view, and manual card movement by dragging or clicking.
- Life, current/max play points, evolution points, rest/ready, damage and attack/defense modifiers.
- Tokens, deck search, turn marker, undo, game export/import, and browser autosave.
- Searchable English token library with full rules text, type filters, quantities, and Field/EX placement.
- Pasted deck lists or JSON lists with optional printing/reference IDs and local rules-text overrides.
- On-demand linked card art, with shared local type placeholders for missing/offline/failed links.
- Hover or keyboard-focus inspection with full rules text, printed stats, traits, and an official source link. Clicking also shows these details.
- Searchable, updateable English library with 3,774 entries / 7,765 printing IDs; coverage audit is incomplete. Deck imports retrieve missing definitions automatically through the launcher.

Demo decks contain numbered placeholders, not official cards. Load your own list from each player's Load deck button. The table accepts nonstandard deck sizes for testing and does not certify legality.

Example list:

```text
Main Deck
3x Your card name
2x Another card name

Evo Deck:
3x Your card name (Evolved)
```

Headings are case-insensitive. `Main Deck:`, `Evolve Deck:`, `[main]`, and `[evolve]` also work. Use newlines, literal backslash separators, or both. Blank lines are ignored. Quantities such as `3 Card Name` remain supported. Card names, including punctuation and `(Evolved)`, are preserved as entered.

Or JSON:

```json
[
  {"name":"Your card name","count":3,"zone":"main","cardId":"YOUR-PRINTING-ID","text":"Full card rules text goes here."},
  {"name":"Your evolved card name","count":3,"zone":"evolve"}
]
```

## Manual play

### Resources and reset

Each seat has a clearly separated resource rail: Life, available PP, Max PP, EP, and SEP. Each row has its own minus/value/plus controls; hover a short label for its full name. Resource controls remain available for manual adjustments; PP growth and refill now happen automatically on turn start. Older saved games receive a SEP counter initialized to 0.

Use **Game → Reset game** in the header to reset both players, or **Reset** in a seat's resource rail to reset just that player. You can choose either scope in the reset dialog. Reset collects cards from every zone, returns main/evolve cards to their original decks, removes tokens, clears stacks, readies cards, restores the current seat-view presentation, and shuffles each affected main deck. Life becomes 20 and EP/SEP become 0. PP progression restarts: the active player receives 1 Max PP and 1 available PP immediately; a reset waiting player receives their first 1 PP when their turn begins. Resetting both players also returns the turn marker to Player 1, turn 1. Resetting one player leaves the other player and turn marker untouched. Reset supports Undo.

Reset destinations are automatic: base cards return to the main deck, and evolved/advanced cards to the Evo/Advance deck. Unknown custom cards retain their original deck assignment.

### Two-seat desktop layout

The selected **Seat** appears nearest you at the bottom, with the other seat across the top. Field rows face each other across the turn divider; each EX Area sits behind its Field. Opponent-hand backs run across the top, and your face-up hand runs across the bottom. Side rails hold leader/resources, main/evolve piles, cemetery, and banished piles. All table zones use a viewport-bounded grid with no page scrolling. It is designed for desktop screens, including 1920×1080, with a compact layout for shorter viewports. Large hands and extra field cards compress into their row; use inspection to read small cards.

Hover, keyboard-focus, or select a visible card to populate the **Card inspection** sidebar. Its actions replace the default board-card modal, preserving movement, rest/ready, modifiers, text editing, reset destinations, and Evolve / Advance. Long card text, action lists, and activity history may scroll within the sidebar while the table remains visible. Dialog card lists still support modal inspection.

In solo mode, switch **Seat** between Player 1 and Player 2 without changing the game state or turn. The opposite hand is concealed and cannot be inspected, dragged, searched, or mulliganed in normal seat view. **Testing: both hands** exposes both hands for solo testing. Solo concealment is a shared-device viewing aid: all solo game data remains locally available and in exported games. LAN mode instead uses fixed authenticated seats and host-filtered views, as described above.

The bottom toolbar acts on the selected seat. Each seat's resource rail also offers deck loading and reset. Undo and Card library remain in the header; the Game menu contains save/import, reset-both, new-demo-table, and help actions.


The top card of a deck is the first entry in its list. Clicking a deck draws that card. Returning a card to the deck puts it on top unless you choose the bottom action. Search displays all cards in list order; it does not automatically shuffle.

Choose **Mulligan** to replace the entire hand. The order prompt lists every card and lets you use up/down arrows to arrange them. Order runs from the top of the returned group to the bottom: the last listed card becomes the bottom card of the deck. Existing deck cards remain ahead of this group. Confirming appends all hand cards in that exact order, then draws the same number from the top, with no shuffle. Cancel leaves the game unchanged. The action supports Undo. With fewer cards in the deck than in the hand, drawing can reach the returned cards after exhausting the original deck.

End turn passes control to the other player and switches the viewing seat to that player, placing their board and hand at the bottom. The previous player's hand becomes concealed in normal seat view. Testing view remains enabled if selected. Undoing a turn change restores the previous active player's seat. End turn does not draw, ready cards, refresh points, or resolve abilities. Handle these yourself. Spent evolve-card tracking and simultaneous effect resolution remain manual.

### Live attack / defense and equipment

Follower previews with numeric printed stats show editable **ATK / DEF** fields at the bottom, beneath the card name. The blue name/stat panels are partly transparent so the artwork remains visible underneath. The inspection sidebar provides a larger matching editor. Enter the current value and press Enter or leave the field to commit. These edits are modifiers on the current physical game card, not edits to the library definition. Other copies retain their own values; game exports preserve the current changes, Undo reverses them, and Reset restores the printed values for the next duel. Damage remains a separate manual counter.

Select a Field target and choose **Equip** to pick an equipment card, or select equipment and choose **Equip to…** to pick its Field target. Equipment is placed underneath the target with an offset, while evolved/advanced layers remain above it. You can also drag an equipment card onto a Field target. Equipment does not automatically grant its written bonuses; apply those manually using the stat editors.

Equipment stays separate from the follower's stat modifiers. Inspect or separate it using the stack-layer list. Moving the base layer leaves equipment under the remaining evolved/advanced layer; moving the final non-equipment layer away leaves equipment as separate Field cards for manual handling. The app does not enforce equip costs, targets, timing, or other game legality. Hidden opposite-hand equipment is excluded from the picker until you switch seats or enable testing view. Equipment references, reset destinations, and attachment order survive game save/import and Undo.

### Evolution stacks

Click a Field card and choose **Evolve / Advance**. The picker opens your evolve deck, lets you inspect/search any card, and places your choice over the selected card. Main and evolve card names/types do not need to match; costs, timing, and legality are not checked or paid automatically. The new layer uses the same field space, offset right/up so the base remains visible. Repeating the action adds another layer on top. Existing damage, attack/defense modifiers, and tapped state carry over.

Hover or click any exposed layer to inspect it, or use **Stack layers** in the card-actions dialog. **Separate this card** gives the selected layer its own field space. When an evolved/advanced stack leaves the Field, its base cards go to Cemetery (or Banished when chosen), its evolved/advanced layers go to the Evo/Advanced Cemetery, and attached equipment goes to Cemetery. Use Separate this card first to handle individual layers manually. Tap/untap and manual damage/stat changes apply across the stack. You can also drag a card from the evolve deck directly onto a Field card, or drag one Field card onto another to overlap them manually. Drop a card on an empty part of the Field to move it there normally.

Stack relationships are saved in game exports and browser autosave and support Undo. Games saved by earlier versions remain compatible.

The opposite hand is concealed in seat view and both hands are visible in testing view. There is no per-hand Hide/Reveal control or per-card selection for mulligans. Individually face-down cards still conceal their details until turned face up. Seat and testing preferences are saved separately from game state. LAN multiplayer is available through the host launcher. There is no AI, enforced field limit, automatic effect resolution, or certified complete Standard card database. Autosave depends on browser local-file storage support. Export a game for reliable backups or transfer. Undo history lasts only for the current page session. All fonts use system fallbacks. Game logic, card placeholders, and bundled rules text work offline; linked art requires browser image requests when not already browser-cached.

## Card reference coverage

### Token library

Click **+ Token** on either player's board to open the token library. Search by name, class, trait, or ability text, or filter by Follower, Spell, Amulet, Equipment, or Crest. The right panel shows complete rules text and printed stats before creation. Pick 1–20 copies and choose Field or EX Area. Spell and crest selections default to EX Area. Equipment can be kept beside the associated follower on the Field for manual play.

The library contains **183 English token entries**: all 182 distinct names from the official English gallery's 533 printings across 36 pages, plus **Magical Item** from the rules appendix. All 152 names in Appendix A of English Comprehensive Rules v1.28.0 are represented. Duplicate printings are consolidated by name. This includes crossover and special-format tokens; the library does not certify their legality for any deck or format. Source snapshots were checked December 13, 2026 (America/Chicago).

Every token has locally bundled rules text, printed stats, and source attribution in `token-catalog.js`. Tokens use generic offline illustrations. Those with no printed abilities explicitly say so. Hover or click a token after creation to inspect it; no internet is needed. Token identity survives saved-game export/import. Click a token and choose **Remove token** when you need to eliminate it; removal supports Undo. Other movement and effects remain manual.

Sources: [Official English token gallery](https://en.shadowverse-evolve.com/cards/searchresults/?card_kind%5B%5D=Token&view=image) and [English Comprehensive Rules v1.28.0, Appendix A](https://en.shadowverse-evolve.com/wordpress/wp-content/uploads/2026/11/26163033/SVEE-Comprehensive-Rules_v1.28.0_261119.pdf#page=25).

### Main/evolve cards and future updates

Open **Card library** to search names, printing IDs, types, classes, traits, and rules text. Each entry includes source attribution and a visible coverage status. English data through BP22 is bundled using retrieved official pages and community English records. Full Standard coverage, release eligibility, restrictions, and errata have not been independently certified. The app does not equate library presence with legality.

Deck import always accepts names and quantities. Known names use the installed library. In launcher mode, missing names are looked up automatically and successfully resolved definitions are saved on this browser for offline reuse. The source must have added a card before it can be found. Existing definitions are not automatically replaced for errata.

Manual library update import/export controls have been removed. Missing-card lookup and its browser cache remain automatic. Known-card errata refresh is not currently automatic; a future app release or refresh feature is needed for those corrections.

See [LIBRARY-PACKS.md](LIBRARY-PACKS.md) for coverage details, cache behavior, and sources. The bundled JSON is [standard-library.json](standard-library.json). Existing deck formats still work; JSON lists may use `cardId` to disambiguate reference printings. User text overrides and games remain separate from library updates.

Source: https://en.shadowverse-evolve.com/rules/

The app includes URL references for linked artwork but no official artwork files. Reference text, names, and linked artwork remain third-party content; attribution and linking do not establish permission. There is no hosted game service or analytics.

## Linked artwork during a session

Linked art is enabled by default. Cards and inspection previews use remote image URLs on demand with native lazy loading. Concealed opposite-hand cards and individually face-down cards do not render image requests. Failed links leave the local type placeholder visible and are remembered only for this session. Use **Game → Linked card art** to disable remote artwork, or **Retry failed art** to retry links.

The app does not fetch image blobs, write image files, create an image asset cache, or bundle remote image bytes into saved games or exports. Displaying remote artwork necessarily transfers image data to the browser, and normal browser/network caching may write it to disk. This standalone app cannot promise zero disk caching. No artwork files were downloaded while assembling the link table; it was recovered from previously collected HTML and JSON metadata.

Image URLs supplied in deck JSON (`image`) or automatic lookup are held in memory for the running session. Those art hints are stripped from game exports and persistent library data. Built-in image-link metadata lives separately in `art-links.js`; it contains URLs, not image files. An old saved game with an image URL is normalized on import: the URL becomes a session-only hint and the saved card image field becomes empty.


## Popup inspection
Hover or Tab-focus a visible card to open its full details beside it. Click to pin the same popup with movement, Evolve / Advance, equipment, rest, face-down, and text actions. Close with Close, Escape, or an outside click. The popup stays within the viewport and scrolls internally for long text. ATK/DEF use the existing game-only editable fields; separate damage and stat modifier buttons have been removed. The side rail holds the activity log.

## Table styling

The navy-and-cyan table uses original geometric corner frames, outlined field/EX lanes, seat nameplates, color-coded resource controls, layered deck backs, a central turn divider, and glass-style buttons inspired by the layout reference. Opposing hands, visible play areas, and the action bar remain within the desktop viewport. The narrow activity rail and beside-card inspection popups retain the current interaction model. Branding remains Beyond Evolved and the app remains a local two-seat tabletop.

End turn automatically untaps the incoming player's entire field, including evolution and equipment layers. This is included in the turn action for autosave and Undo. The manual Untap field button remains available.


## Tapping cards
Tap/Untap is available in card actions and on the upper-right toggle of each Field stack and EX card. Tapped board cards rotate 90 degrees into a horizontal position. A stack turns together, while its toggle stays upright and reachable. The incoming field automatically untaps at turn start. Save/import compatibility uses the existing rested flag internally; Undo restores tapping changes.

The local hand has read-only resource summaries: Life, PP and Max PP on the left; Evo Points and Super Evo Points on the right. They follow the selected seat and refresh with resource changes, turn handoff, resets and Undo. Use the existing board resource controls to edit values.


Reset destinations follow card definitions automatically, overriding older manual return choices for known cards. The inspection reference/source line appears below the actions at the bottom of the pinned popup.

Each player has an Evo/Advanced Cemetery directly below their Cemetery and above Banished. Move cards there using drag-and-drop or card actions; click its label to browse and inspect the contents. It is included in saved games, Undo and reset recovery. Older games receive an empty pile automatically.

Use the X icon below a board card's Tap/Untap toggle to open the Destroy card chooser. Choose Cemetery or Banish, or cancel without changing the game. Evolved/advanced field stacks are split automatically for all field-departure movement actions, including dragging; the entire operation supports autosave and one-step Undo.

## Automatic lookup behavior

Only missing definitions are requested after deck import. Duplicate copies are combined into one name/type request; names already in the library make no request. The Windows launcher contacts the community English metadata endpoint, keeps its full response in memory for up to one hour, and returns only the requested matches to the tabletop. It does not fetch artwork. Each player's deck loads before the lookup finishes. A status notice reports loaded/unresolved cards or a source failure and offers Retry missing details.

The normal Start Beyond Evolved launcher binds only to 127.0.0.1. Host LAN Game enables the separate authenticated LAN-room mode. It normally uses port 8765; if occupied it selects another local port. It serves only the app's named assets, with no directory browsing or game-file access. There is no hosted internet PvP service. The upstream community catalog is not a certified complete Standard source; names with differing definitions require a printing ID instead of an arbitrary choice. Exact printing IDs can be supplied using the existing deck JSON cardId field.

Automatically retrieved text and stats persist locally through the card library. Art URL hints remain in memory for that session and are stripped from persistent packs and exports. Existing built-in image links still work. There is no automatic errata refresh for cards already known.

Browser storage belongs to each app address. To bring a game from the standalone HTML into the launcher, Export game in the old instance and Import game in the launched app. Cached card details remain specific to each browser address. Launching does not delete the old instance's data. If the launcher's port changes, its browser storage address changes too. Export important games for portable backups.

## End Game

Choose **End Game** beside End turn. **Rematch** returns both players' cards to their appropriate decks, removes tokens and stacks, clears game stat changes, resets Life to 20 and EP/SEP to zero, and shuffles both main decks. **New Game** clears both players' cards and loaded decks. In LAN, both return to setup with PP at zero; mark Ready and choose who starts again. In solo mode they start Player 1 at turn 1 with first-turn PP. Installed library data remains available. Both choices save and support Undo during the current session. Cancel closes the choice without changing the game.

Resource controls and hand HUDs use matching colored icons for Life, PP, Max PP, Evo Points and Super Evo Points. Draw, Shuffle, Tokens, Mulligan, Untap field and Reset player have inline SVG icons alongside their text labels. These original icons are bundled and require no icon font, image download or network request.


## Obsidian appearance
The selected Obsidian theme uses matte near-black play areas, charcoal rails, neutral white outlines and labels, and royal-blue accents for active seats and primary actions. Resource HUDs, original inline icons, card backs, menus, dialogs and inspection popups share the palette. Card-name and editable stat overlays remain partly transparent. Layout, tapping/stacking, private LAN views and controls retain their existing behavior. The theme is in obsidian.css, included in both the standalone HTML and the launcher assets.

## Mockup-matched table layout

The Obsidian layout now uses the reference's complete component structure, not just its colors: a serif title and blue slash mark; connection, Undo, library and Game controls in the header; compact player panels with horizontal deck tiles; Field/EX labels inside the left of each lane; horizontal icon/count cemetery tiles; and a full-width five-action footer. The interface scales together as a centered 16:9 table, with larger typography and card faces rather than widening the gaps between small controls on large monitors.

Life editing is behind the heart/value control in each player heading. Seat switching and Testing: both hands are under Game. The hand HUDs remain read-only and sit on either side of the hand as in the reference. Load deck and player Reset remain in the player panel; the footer contains Draw, Shuffle, Tokens, Mulligan and Untap field. Card name ribbons, cost badges, compact editable ATK/DEF rows, Tap/Untap and X controls are kept. Public opposing cemetery/evolve piles can be inspected in LAN play while private hands and main-deck contents stay filtered by the server.

The screenshot-inspired layout rules are in table-layout.css and load after obsidian.css. Both are included in the standalone output and launcher assets. Application/markup and live two-client LAN checks cover the rebuilt controls; browser screenshot verification was blocked by the browser tool's local-file URL policy.
The center turn indicator and current activity heading identify Player 1 or Player 2 directly, independent of viewing seat. Linked card images and inspection/picker thumbnails crop from the top center when their frames require scaling or cropping.

## Automatic play points

Player 1 begins turn 1 with 1 Max PP and 1 available PP. Player 2 waits at 0 until their first turn, then receives 1/1. On each player's later turn starts, their current Max PP increases by 1, capped at 10, and available PP refills to the new maximum. Once at 10, subsequent turns refill to 10 without increasing the maximum. Only the incoming player's resources change. Untapping still happens at the same turn-start step.

Loading a deck preserves that player's PP values and turn-start tracking. Rematch, New Game and resets restart progression appropriately. Turn-start changes are saved and support Undo. Older saves gain inferred turn-start tracking without refilling already-spent PP; old zero-resource turn-1 tables receive the initial 1 PP. LAN turn-start and reset changes are calculated by the host, which keeps ownership of turn-start tracking. Manual resource adjustments remain available for card effects and testing.

### Beyond Evolved branding

The selected BE monogram appears in the header, browser tab icon and concealed card backs. The header uses a bold uppercase wordmark, without a theme-name label. The reusable transparent vector mark is `logo.svg`; header, favicon and card-back copies are embedded so the standalone HTML remains self-contained.
