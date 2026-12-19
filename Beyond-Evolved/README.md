# Beyond Evolved

A free, manual card tabletop for local testing and two-player games on the same private network. Import your deck, move cards, track resources, and inspect card details. No account, installer, subscription, or build step.

![Beyond Evolved monogram](logo.svg)

## Start playing on Windows

1. Download the repository ZIP (GitHub: **Code → Download ZIP**) or a release ZIP.
2. Right-click the ZIP and choose **Extract All**. Keep all extracted files together.
3. Double-click **START.cmd** in the extracted folder.
4. Choose a mode:

| Choice | Mode | What happens |
| --- | --- | --- |
| **1** | Local play | Opens the app in your browser with automatic missing-card lookup. Only this computer can connect. |
| **2** | Host LAN game | Opens a private-network host and the browser. Another computer can join. |
| **3** | Offline table | Opens `index.html` without a launcher. No automatic card lookup or LAN hosting. |

The launcher needs Windows 10/11 with Windows PowerShell 5.1 and a current browser such as Edge, Chrome, or Firefox. No Node.js or Python is needed. You do not need to run as administrator. Keep the launcher window open while playing; closing it stops the local server. The direct shortcuts **Start Beyond Evolved.cmd** and **Host LAN Game.cmd** skip the menu.

Other systems can open `index.html` for local play using bundled details. The included launcher and LAN hosting require Windows. LAN guests only need a browser.

## Play against someone on your network

1. **Host:** choose **2** in `START.cmd`. If Windows Firewall asks, allow the app on your **Private** network.
2. In the browser, choose **Host a new room**, or **Resume hosted match** to continue a saved match.
3. Share the **Guest address** and **Room code** shown in the room dialog with your opponent.
4. **Guest:** open that address in a browser on the same network. Enter the room code and click **Join / Rejoin**. Leave the personal recovery key blank for your first join. No download is needed for the guest.
5. Each player chooses **Load my deck**, pastes a deck list, and marks **Ready**.
6. The host chooses the **First player**, then **Start match**. Both main decks shuffle.

The host is Player 1; the guest is Player 2. Choosing who goes first does not change seats. Each browser receives its own hand and public information. Opposing hands, main-deck identities, and face-down identities are concealed by the host before transmission. Public piles can be inspected.

LAN play uses HTTP on a trusted private network. The host computer holds the full game. This app has no internet matchmaking or public server; do not expose its port to the internet. Guest Wi-Fi with device isolation may prevent joining.

## Import a deck

Paste a list like this into **Load deck**:

```text
Main Deck
3x Vuella, One-Winged Demon
3x Yuzuki, Bloodlord
2x Soulstrike

Evo Deck:
3x Yuzuki, Bloodlord (Evolved)
```

This short list demonstrates the format; it is not a complete deck. Newlines and backslash separators are accepted. Quantities and card names always import, including unknown cards. Known cards use the library; the launcher automatically looks up missing details and caches matches in that browser for offline reuse. Lookup failures leave playable named cards that you can edit manually.

There are no manual update files to install. Automatic lookup fills missing definitions; it does not currently refresh known cards for errata. Library coverage and format legality are not certified. See [card-library data and sources](LIBRARY-PACKS.md).

## Table controls

- **Hover** over a card for its details. **Click** to pin details and show actions.
- **Drag** cards between your zones, or use their action menu.
- Edit **ATK / DEF** on the card for the current duel. Printed definitions are preserved.
- Use **Tap / Untap** on the card; tapped cards turn horizontal. **X** offers Cemetery or Banished.
- **Evolve / Advance** places a chosen evolve-deck card above the base. **Equip** places equipment underneath.
- **Draw, Shuffle, Tokens, Mulligan, Untap field** are on the bottom bar. Mulligan returns the whole hand to the bottom in your chosen order, then draws the same number.
- **End turn** passes to the other player and untaps their field. Their first turn starts at 1 Max PP; later turns increase it up to 10 and refill PP.
- Click the **heart / Life value** in a player heading to edit Life. The HUD beside the hand is read-only.
- **End Game → Rematch** keeps decks and resets the table. **New Game** clears both decks. LAN games return to setup so you can choose the first player again.

Rules, costs, combat, effects, and deck legality are resolved manually. EP and Super Evo Points are adjustable; use the appropriate values for your game. Local testing can switch seats or show both hands through **Game**. LAN seats remain fixed and private.

## Save, recover, and rejoin

**Local play:** browser autosave keeps the current table at that app address. Use **Game → Export game** for a portable JSON backup and **Import game** to restore it. Browser storage may be cleared or differ between addresses, browsers, and direct-file mode.

**LAN play:** the host automatically checkpoints accepted changes outside this folder, under `%LOCALAPPDATA%\BeyondEvolved`. Restart the LAN launcher on the same computer under the same Windows account to recover the match, then resume the host seat. The previous checkpoint is kept as a backup. Turn tracking, cards, hands, resources, and deck order are restored; Undo history and session-only art URLs are not.

The guest's LAN dialog contains **Your personal recovery key**. Keep it private and save it if you might change browsers. The same browser normally reconnects automatically. If its storage is lost or the address changes, enter the room code **and** your personal recovery key to reclaim your seat. The room code alone cannot reclaim an occupied seat. Rejoining invalidates the old guest session. **Disconnect** returns to local mode; open LAN again to reconnect.

## Artwork and offline use

Linked card art is displayed on demand from external sources, with generic type placeholders as fallback. The app and launcher do not save image files; the browser makes image requests and may cache them. Internet access is needed for uncached art and missing-card lookup. Bundled rules text and normal table controls work offline. Artwork URLs discovered during a session are excluded from saved games and host checkpoints.

## Troubleshooting

| Problem | Try this |
| --- | --- |
| The launcher cannot find its files | Extract the full ZIP first. Keep the scripts, HTML, CSS, and JavaScript together. |
| A download warning appears | Verify where the ZIP came from. If your organization's policy blocks scripts, use `index.html` for offline play or ask its administrator. |
| The browser does not open | Open the local address printed in the launcher window. Keep that window running. |
| Guest cannot connect | Use the current Guest address and port, join the same network, allow Private-network firewall access, and avoid isolated guest Wi-Fi. |
| The connection drops | Leave the launcher running; the app retries. If needed, open LAN and reconnect with your saved seat or personal key. |
| Another LAN launcher is already running | Use its window; only one host can use the default recovery folder. |
| A card has no details or image | Keep playing by name, retry missing details, or edit its text. Some names require a specific printing ID; some images or source records may be unavailable. |
| The app looks outdated | Refresh the page after replacing the app files. Recover the LAN match through its launcher. |

## More information

- [Detailed manual](MANUAL.md)
- [Card data, coverage, and sources](LIBRARY-PACKS.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

Beyond Evolved is an independent project, not an official game client. Game names, card text, artwork, and other third-party material belong to their respective owners. Source attribution does not grant redistribution rights.
