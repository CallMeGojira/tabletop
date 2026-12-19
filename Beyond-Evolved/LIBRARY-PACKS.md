# Card-library data and automatic cache

The app loads bundled card details offline. Through the Windows launcher, deck import automatically looks up missing definitions and caches matched text and stats in the browser for offline reuse. Names and quantities still import when lookup fails. Ambiguous or unavailable cards can be played by name and edited manually. Direct-file mode uses bundled and previously cached details.

There are no manual library update import/export controls. Existing cached definitions are retained. Lookup fills missing definitions; it does not automatically refresh known cards for errata.

## Current coverage

The bundled catalog has **3,774 name/type/class entries indexed under 7,765 printing IDs**, covering reference data through BP22. It combines official English Standard-gallery pages with community English records from EvolveCDB. **Complete Standard coverage has not been verified.** The official gallery lists 7,839 Standard printings; 5,746 printing IDs were verified against successfully retrieved official pages. Some official pagination requests failed. Other entries use community data, and the library also includes auxiliary and special-format records. Printing counts are not counts of unique playable cards.

The coverage status appears inside the library. Do not describe this snapshot as a verified complete Standard card pool or certified deck-legality database. Verify remaining coverage, current English release eligibility, restrictions, errata, and alternate-face data before claiming completeness. Sources and provenance accompany records. Attribution is not a redistribution license.

Sources:

- https://en.shadowverse-evolve.com/cards/searchresults/?format%5B%5D=S&view=text
- https://evolve-cdb-765abeab0c65.herokuapp.com/api/cards
- https://github.com/capnkenny/EvolveCDB

## Internal cache

The library retains a validated data-only pack representation internally for the bundled catalog, previously stored definitions, and automatic lookup results (`automatic-card-details`). This is an implementation detail, not a user-maintained update-file workflow. Browser persistence uses IndexedDB with a localStorage fallback. Art URLs from lookup remain session-only and are excluded from persistent definitions. Game instances, counters, and manual text overrides remain separate from the reference library.
