# Prompt: bestaande brieven en voorwerpen toevoegen aan Dagboek, Stukken

Plak alles onder de streep in het DM-gesprek (of in een nieuw Claude Code-gesprek in deze map).

---

Vul in De Stille Wegen (campagne -P6QzdDuMRRFxhHi2-Oc) het nieuwe tabblad Dagboek, Stukken met wat de spelers AL hebben. Gerben is zelf speler: noem in de chat niets wat de spelers nog niet weten.

Voorbereiding
1. git pull. Lees in dnd/tools/CLAUDE_DM.md de kopjes Stukken en Uitrusting, en de regels STUKKEN, UITRUSTING en NIEUW WAPEN in de systeemprompt (node dnd/tools/claude-dm.js prompt <cid>).
2. Schrijf alleen als de beurt op de spelers wacht (status "waiting", niet tijdens een DM-beurt). Maak eerst een back-up van de Stand in dnd/_prive/backups/.

A. Brieven en vondsten
3. Loop de volledige berichtengeschiedenis en het logboek na en verzamel alles wat de PC's gelezen, ontvangen of gevonden hebben en later willen teruglezen: brieven en berichten, aantekeningen, schetsen en kaarten, opschriften, verzen, aandenkens met een verhaal.
4. Zet elk stuk in statePatch.documents.<korte_sleutel> = {"title","kind":"brief|vondst|kaart|notitie|lied","text","from","date","found","for","round"}. Gebruik alleen wat in het verhaal zichtbaar was: geen canon, geen DM-geheimen, geen aanvullingen die de spelers niet hebben gelezen. "for" alleen als slechts één PC het kent. "round" = de ronde waarin ze het kregen.
5. Schrijf weg met node dnd/tools/claude-dm.js state-patch <cid> <bestand> en controleer met context --stil.

B. Bijzondere voorwerpen
6. Onder "Bijzondere voorwerpen" verschijnen inventory-objecten met "origin", "rules" of "magic". Zet elk voorwerp met een verhaal of een regel dat nu nog losse tekst is om naar {"name","origin","rules","magic"} (behoud "uses" en "weapon" waar die al bestaan). Houd de naam exact gelijk, zodat "equipped" blijft kloppen. Lijsten worden vervangen: geef elke inventory die je aanpast VOLLEDIG mee.
7. Is iets weggegeven of kwijt maar wel het onthouden waard, bewaar het dan als stuk met kind "vondst".

C. Iconen voor voorwerpen
8. Draai node dnd/tools/items.js todo <cid> en kijk welke voorwerpen nog geen eigen icoon hebben.
9. Zijn er zulke voorwerpen die een eigen icoon verdienen, maak dan met node dnd/tools/items.js sheet-prompt de ChatGPT-prompt, geef mij het pad van dat bestand en wacht tot ik het blad als PNG in dnd/_prive/itemsheets/ heb gezet. Controleer vóór je het mij geeft dat er niets in staat wat de spelers niet kennen.
10. Daarna: python -I dnd/tools/items-slice.py <blad.png> <id1,...,id16>, node dnd/tools/items.js add <id> <categorie> <trefwoorden> <id>.webp, node dnd/tools/items.js check, node dnd/tools/test-itemrules.js, en hoog de ?v= van items.js in dnd/index.html op.

D. Afbeeldingen bij stukken
11. Kies de stukken waar een afbeelding echt iets toevoegt (een kaart of schets, een brief met zegel of een bijzonder voorwerp dat ze bekeken hebben). Schrijf per afbeelding een Engelse ChatGPT-prompt in dnd/_prive/stukbeelden/prompts.md met de bestandsnaam erbij. Stijl: handgetekend op oud perkament of een geschilderde close-up, Midden-aarde-sfeer, eigen ontwerp zonder gelijkenis met films, staand of vierkant, geen moderne letters; leesbare tekst hoeft niet (de tekst staat al onder het stuk). Alleen wat de spelers in het verhaal gezien hebben.
12. Geef mij het pad van prompts.md en wacht op de PNG's in dnd/_prive/stukbeelden/. Daarna per beeld: python -I dnd/tools/doc-image.py <bron.png> <naam>, en zet documents.<sleutel>.image = "<naam>.webp" met state-patch.

Afronden
13. Commit en push alleen de nieuwe of gewijzigde bestanden in dnd/ (iconen, assets/docs/, items.js, index.html); niets uit dnd/_prive/. Meld daarna alleen aantallen: hoeveel stukken, voorwerpen en beelden erbij zijn gekomen.
