# The library of Zumala

One list of names goes in. Everyone's e-mail signature, staff card, greeting card and certificate come out, right in Arabic and in English.

TypeScript for the browser and for Node, without any package. About 5,500 lines in `src/`. No server, no account, and nothing is ever sent.

This library was joined from two parts that grew side by side: **core** (lists, checks, files, outputs) and **looks** (designs, type, colours, words). Chapter 13 says what came from where and why, and what was repaired after that. This guide says what the library can do. The specification decides what version 1 shows, and what it adds to the library is not in here yet.

```
npm test                235 unit tests, about 25 seconds, no browser needed
npm run types           type check over src, examples and test (needs TypeScript in node_modules, or its path in TYPESCRIPT)
npm run build           dist/core.js, dist/everyone.js and dist/proof.html, made by Node alone
npm run check           headless Chrome: all looks on screen, in the mail, PNG and PDF agree, the files for everyone are complete, and the browser is really closed at the end
npm run check:safari    the same comparison, and all files for everyone, in the engine of Safari (a Mac with Xcode)
npm run measure         time, file size, memory and the longest moment without an answer, for 30 and 200 people. SLOWER=4 before it: with the processor slowed down four times
```

Contents: 1 The idea. 2 The data. 3 What the screens call. 4 From each thing on the screens to its call. 5 The looks. 6 How a look is written. 7 Type and fonts. 8 Colour and logo. 9 The remarks. 10 Phone numbers. 11 Dates and printed words. 12 Safety. 13 What came from where. 14 Different from the pictures of the screens. 15 What is proven. 16 What is not proven. 17 The files.

## 1. The idea

```
file or paste -> rows -> columns -> people -> checks
look + choices of the office -> dress() -> Design with real colours and words
Design + details of one person + Kit -> layout() -> Page -> canvas   (screen, PNG, PDF)
                                                         -> tables   (e-mail)
```

`layout()` decides every place and every size, once. A `Page` holds finished lines and boxes, and the painters only draw them. That is why the card on the screen, in the PDF and in the ZIP cannot differ.

`examples/flow.ts` is the whole way on one page. The browser checks run through it, so it is always up to date. **Start there.**

## 2. The data

Everything is plain data that can be saved as JSON. A change always makes a new object and leaves the old one as it is. So "Undo" only has to keep the old one, and a screen can keep its results in a `WeakMap`.

```ts
type Person = {                                  // everything as it was typed
  id: string
  version?: 'both' | 'ar' | 'en'                 // only for somebody who gets other languages than the rest
  short?: { nameAr?: string; nameEn?: string }   // another way to write the name on cards and greetings
  smaller?: boolean                              // on the card: rather smaller letters than a second line
  right?: Record<string, string>                 // what somebody looked at and called right: accept()
} & Partial<Record<Field, string>>
type Field = 'nameAr' | 'nameEn' | 'titleAr' | 'titleEn' | 'deptAr' | 'deptEn' | 'number' | 'mobile' | 'phone' | 'ext' | 'email' | 'photo'

type Office = { officeAr?, officeEn?, addressAr?, addressEn?, web?, officePhone?, logo?: string   // logo: name of a picture
                home?: Country           // how 0501234567 is read
                pictureFolder?: string } // public https address for the pictures in signatures, if there is one

type Settings = {                                // what the office has chosen. START is the first second of the page.
  colour: string; second?: string                // of the company, #rrggbb
  plate?: boolean                                // the logo stands on a white plate wherever the ground is coloured
  nameInLogo?: boolean                           // the logo shows the name already, so it is not written beside it
  signature:   { look: string; version?: Version }                    // version left out: it follows from the list
  card:        { look; version?; exact?: boolean }                    // exact: for a card printer in the office
  greeting:    { look; version?; shape: 'square' | 'upright'; day?: Occasion; dates?: { ramadan?: '2027-02-09', … }; dayColours?; hand? }
  certificate: { look; version?; kind: 'thanks' | 'attended' | 'finished'; facts: { ar: Facts; en: Facts }; date?: Day; signer?: id; people: ids[]; hand? }
  texts:   Record<string, Phrases>               // own words: 'card', 'greeting.ramadan', 'certificate.thanks'
  changes: Record<string, Record<partId, Change>>// changes by hand: 'signature.weave', 'card.weave.front', 'greeting.scene', 'certificate.axis'
}
type Change  = { dx?: number; dy?: number; scale?: number; color?: Colour; hidden?: boolean; corners?: number; oneLine?: boolean }

type Project = { people: Person[]; office: Office; settings: Settings; given?: Given; sample?: true } // the saved file. sample: made from our own sample
type Given   = Partial<Record<'signature' | 'card' | 'greeting', { day: string; people: Person[]; look: number }>> // what went out last, piece by piece

type Pictures = Map<string, Loaded>              // photos and logo, by name
type Loaded   = { image; w; h; file: Blob; middle?: { x, y }; zoom?: number; pale?: boolean; logo?: Logo; inks? }

type Problem = { code: Code; person?: id; field; sure: boolean; others?: ids[]; value?; fix?; count?; digits?; country?; why?; pixels?; part?; parts? }

type Page = { kind; unit: 'px' | 'mm'; w; h; bleed; items: Item[] }                               // back to front
type Item = text | shape | drawing | image | code                                                 // each with id and box
type Job  = { people; office; designs: Design[]; pictures; kit: Kit; language: 'ar' | 'en'; progress?: (step: Step) => void; signal?: AbortSignal }
```

- Changes are **relative** and lie beside the look: `scale: 1.2` means a fifth larger than designed. So a better version of a look still takes the changes of last year, and "Reset this part" only deletes an entry.
- One change holds for everybody. There is no different design for one person.
- Both shapes of a greeting share their changes, both sides of a card have their own.
- Days are text such as `2027-02-08`, the way a date field gives them. A `Date` slips to the day before in some time zones.
- A look that no longer exists becomes the first one of its kind. A colour that is none becomes the calm blue `#1c50a8`.

## 3. What the screens call

All of it comes from `src/index.ts`, with its types. What is not there may change at any time.

### 3.1 A list comes in

| Call | Result |
| --- | --- |
| `openList(bytes: Uint8Array): Promise<List>` | An .xlsx, CSV or text file. What it is follows from its first bytes, never from its name. `List = { kind: 'excel' \| 'text', encoding?, sheets, other? }`. `other`: the same file read in another way, only in real doubt: show both and ask "Which one can you read?". Throws a `ListError`. |
| `openText(text: string): List` | The same for pasted text: tabs, commas, semicolons, or one column of names. |
| `mainSheet({ sheets }): Promise<{ sheet, table, reading }>` | The sheet that was open when the file was saved, if it has at least half as many names as the fullest one; else the sheet with the most names. Its rows and what its columns are. `table.hiddenRows`: rows that a filter in Excel hides are left out and counted, so tell the person (`hiddenRows(n)`) and offer them (`INCLUDE_HIDDEN`): `sheet.read(true)` takes them in. `table.mended`: in how many cells letters were put right that another program had garbled (`Ù‡Ø¯Ù‰` and `ظ‡ط¯ظ‰` are both هدى), so tell the person that, too (`mendedIn(n)`). What cannot be put right for certain is never guessed: the name gets the circle `name.lost`. Throws `no-names`. |
| `readColumns(rows): Reading` | `{ firstRow, columns: [{ use, heading, because: 'heading' \| 'content' \| 'nothing', examples }] }`. To correct a column, change its `use`. `because: 'content'` means: ask "Is this right?". `private` columns are never taken in. A heading that only says "number" («الرقم», "No.", "#") is decided by its cells: staff number, mobile number, or 1, 2, 3, which is left out. |
| `takePeople(rows, reading): { people, leftOut }` | The people, and the rows that are none: `{ row, why }`, in words by `LEFT_OUT[why]`. |
| `rowsOf(people, headings): string[][]` | The list as rows, for `writeXlsx`. |
| `matchPhotos(fileNames, people): { found: Map<id, fileName>, unsure: string[] }` | A whole folder of photos, matched by staff number, name in both languages, or the first part of the e-mail address. |
| `homeOf(numbers: string[]): Country` | The country that most mobile numbers belong to. The person must be able to change it: 05x and seven digits is a mobile number in Saudi Arabia and in the Emirates. |
| `readPhone(typed, home = 'SA', sample = false): Phone` | `{ state: 'empty' \| 'fine' \| 'example' \| 'short' \| 'long' \| 'damaged' \| 'unsure', by, show, dial?, extension?, country?, kind?, digits? }`. `digits: [8, 9]` is "8 of 9 digits". A number like +966 00 123 4567 is an `'example'`: nobody has it. With `sample` it is `'fine'`. |
| `takeOver(people, before): Person[]` | A new list over an old one. Whoever is found again by staff number, e-mail or name keeps id, photo, languages, short name and what was called right. |
| `tidyCount(people, home?): number` | How many phone numbers are now written in one way. In words: `tidied(n)`. |
| `webFrom(people): string \| undefined` | The web address of the office, as the e-mail addresses say it. |
| `languageOf(people): Version` | The languages that the list can be made in. |
| `find(people, words): Person[]` | Search in names, job titles, staff number, mobile number and e-mail. احمد finds أحمد. |
| `nextNumber(people): string` | The next free staff number, written like the others: `0131`, `HR-08`, or empty. |
| `byName(people, lang): Person[]` | In the order of the alphabet, without looking at titles such as «م.» or "Dr.". |
| `tidyName(name): string` | "AL-WARRAQ, HUDA" becomes "Huda Al-Warraq". It is only offered (`name.en.form`), never done alone. |
| `shortName(name): string` | First name and family name: «محمد بن عبدالله السرحان» becomes «محمد السرحان», "Eng. Abdul Rahman Mohammed Al Shehri" becomes "Eng. Abdul Rahman Al Shehri". A proposal for `person.short`, never done alone. |
| `nameOf(person, first = 'ar')`, `firstNameOf(person, first = 'ar')` | "Huda Al-Warraq", "Huda". The other language when one is missing. |
| `detailsOf(person, office = {}): Details` | What is printed: numbers written in one way, first name, rest of the name, first letters. |
| `SAMPLE_OFFICE`, `SAMPLE_PEOPLE`, `samplePictures(): Promise<Pictures>` | Ghaima Shades, 30 invented people with six mistakes, 29 drawn portraits and a drawn logo. |

### 3.2 What a careful colleague would say

| Call | Result |
| --- | --- |
| `checkPeople(people, { shown, home?, sample?, hasPicture?, pages? }): Problem[]` | All remarks, each one once, in the order of the list. `sample`: true only while our own sample is open (`project.sample`), because its numbers are examples. `shown`: `fieldsIn(designs)`, because only what is printed is checked. `pages(person)`: the finished pages of a person, which show what does not fit. They are the slow part, so keep them in a `WeakMap`. |
| `checkPage(page, personId?): Problem[]` | One page alone, for example while a part is being moved. |
| `checkLogo(loaded): Problem[]` | "This logo could not be taken off its background." |
| `sentence(problem, people = []): Said` | `{ label, reason, help?, keep?, take? }`, each in both languages. `label` stands beside the circle. `keep` is the button that leaves it as it is, `take` the button that takes over `problem.fix`. A remark about many people has a heading for many in `label`, with their number: "Numbers too short: 30". |
| `question(problem, person): { ar, en } \| undefined` | "Copy a question for Khalid". Nothing for remarks that the office has to settle itself. |
| `accept(people, problem): Person[]` | "It is right as it is", "Both are right", "Two lines": remembered with the value that stands there now. Another value is checked again. |
| `toFix(problems): Problem[]` | What "6 to fix" counts: every cause once. One mistake in most of the list is one, has no `person` and comes first. Questions and choices about the whole list are not counted. |
| `nextToFix(problems, people, afterId?): Problem \| undefined` | The next one below this person, then again from the top, where a mistake in most of the list stands. |
| `circleOn(page, problem): partId \| undefined` | The part that the circle goes around. With `frameOf` it becomes a box. |

`sure: true` is a red circle. `sure: false` is only a question. Nothing is ever changed by itself.

A long name has three answers: two lines (`accept`), smaller letters (`person.smaller = true`), or another way to write it on the card (`person.short`).

### 3.3 The looks and the choices of the office

| Call | Result |
| --- | --- |
| `LOOKS: { signature, card, greeting, certificate }` | Lists of `{ id, name: { ar, en }, pages: Look[] }`, in the order in which they are offered. |
| `START: Settings` | How the page looks in its first second. |
| `designsOf(settings, office, people, from = today()): Design[]` | Everything that is made for an office: signature, card front, card back, greeting square, greeting upright, certificate. |
| `occasionOf(settings, from = today()): Coming` | `{ day, date, inDays, expected }`: the chosen occasion, or the next one. |
| `changeParts(settings, design, ids, change?): Settings` | One change that holds for everybody. Without a change these parts are as designed again. |
| `changeOf(settings, design, id): Change \| undefined` | What was changed by hand on this part. |
| `changeWords(settings, kind, words: Phrases, from?): Settings` | Own words for the greeting of this occasion, the back of the card or this certificate. An empty text brings the usual words back. |
| `dress(look, { colour, second?, version?, changes?, day?, dayColours?, usual?, texts?, hand?, plate?, only? }): Design` | One look with choices in it. `designsOf` does it for all; use this for a small preview of another look. |
| `forPerson(design, person): Design` | The design for somebody who wants smaller letters. `pagesOf` does it by itself. |
| `fieldsIn(designs): Field[]` | The details that these designs print. |
| `palette(colour, second?): Palette`, `contrast(a, b): number` | 19 colours that can be read together, and the contrast of two colours (4.5 is enough for small text). |
| `occasionsFrom(day, set?): Coming[]` | All five occasions, the next one first. `set`: dates that the office put in by hand. |
| `offeredUntil({ day, date }): Day` | The last day on which a greeting is offered to the colleagues. |
| `today(now?): Day` | The day on the calendar at the wall of the person. |
| `DAYS`, `greetingWords(day, second = false): Phrases` | Name, colours and two sets of words for each occasion. |
| `certificateWords(kind, { ar, en }): Phrases`, `hours(n, lang, after = false): string` | The three sentences of a certificate, and "3 hours" with the right Arabic form. |

### 3.4 On the screen

| Call | Result |
| --- | --- |
| `loadFonts(hand = false): Promise<void>` | Before anything is measured. `true`: with the handwritten letters. |
| `browserKit(pictures): Kit` | The ruler for `layout()`. Make a new one after fonts or pictures have been loaded. |
| `loadPicture(file, ours = false): Promise<Loaded>` | Turns, shrinks (1,000 pixels) and saves a picture anew, so the place where a photo was taken disappears. Throws when it is no picture: `TROUBLE.photo`. `ours`: it comes out of a project file. |
| `loadLogo(file, ours = false): Promise<Loaded & { logo }>` | The logo without its white box and its margin. `logo.colours`: up to three colours, the first one for `settings.colour`, the second for `settings.second`. `logo.ground`: `clear`, `box`, `tile` or `busy`. |
| `pagesOf(person, { designs, office, kit }): { design, page }[]` | All pages of one person. |
| `detailsFor(person, design, office): Details` | What one page says about a person: the short name on a card and a greeting, and nobody on the back of a card. `layout(forPerson(design, person), detailsFor(person, design, office), kit)` is one page of `pagesOf`. |
| `layout(design, details, kit): Page` | One page alone. |
| `draw(page, pictures, { scale?, dpi?, bleed? }): HTMLCanvasElement` | The preview. Use `scale: devicePixelRatio * zoom`, and `bleed: 0` for a card as it will look after cutting. |
| `pngOf(page, pictures, drawing?): Promise<Uint8Array>` | "Save this picture". |
| `copy({ html, text }): boolean` | Puts exactly our HTML on the clipboard. Only inside a click. |
| `save(data, name): void` | The download. |
| `pause(): Promise<void>` | Lets the page answer between two pieces of long work, also in a hidden window. The files do it by themselves. `checkPeople()` with all pages does not: lay the pages out in steps, remember them, and call it once. |
| `teamCloth(people, w = 297, tallest = 420): Look` | One sheet of the poster: one woven row for each colleague. Dress it and lay it out with `detailsOf({ id: '' }, office)`. |
| `teamSheets(people): { paper: 'A3' \| 'A2' \| 'A1', looks: Look[] }` | The poster in a size in which the names can be read: A3 for a small team, then A2 and A1, then more than one sheet. |

Show the code of a mail in an `iframe` with `srcdoc` and `sandbox`, never in the page itself.

### 3.5 Changing a part

| Call | Result |
| --- | --- |
| `partAt(page, x, y, reach = 0): Item \| undefined` | The part under a pointer, in px or mm of the page. `reach`: how far a finger may miss. `item.fields` leads back to the list. |
| `partName(id, screen, both = false): string` | "Job title", «المسمى»; with `both` also "Job title in Arabic". |
| `frameOf(page, id): Box \| undefined` | The box around a part, for the frame that shows it. |
| `offers(look, id): Offer[]` | What can be changed: `size`, `place`, `colour`, `words` (once for everyone), `list` (the words come from the list), `off`. |
| `panelFor(design, page, id): Panel \| undefined` | All numbers of the panel: size in pt, mm or px, distance from the top and from the side where the words begin, steps, three colours that can be read there, and `pair`: the Arabic letters in per cent of the English ones. `free`: can it move sideways, up and down? What runs off the page stays on that edge. |
| `resized(panel, change, size): Change` | The change that gives a part this size, from a third to three times the designed size. |
| `moved(panel, page, change, dx, dy): Change` | The change that moves a part. It stays inside the piece, words inside the safe edge, and gives 0 for a direction that is not `free`. |
| `changeCorners(settings, design, corners): Settings`, `cornersOf(look): Corners \| undefined` | The corners of the photo for everyone: `'square'`, `'round'` or `'circle'`. A rounded or round photo stands free, clear of the edge that it ran over. |
| `photoMoved(photo, imageItem, dx, dy): { x, y }` | Dragging a photo inside its frame: the new `middle`, for this person only. `zoom` is a number from 1 to 3 beside it. |
| `partsIn(design): { ids, hidden }[]` | The parts that can be switched off, both languages of a detail as one: for the ticks. |

A colour picked by hand that cannot be read where it stands becomes a little darker or lighter. Then the text item has `wish`, the colour that was picked, and the panel says `ADJUSTED`.

### 3.6 What goes out

| Call | Result |
| --- | --- |
| `everyonePage(job, parts, { colour, second?, mobiles = false, ask?, until?, fonts? }): Promise<Blob>` | One HTML file for the whole office, 0.3 to 0.4 MB, and about 0.15 MB more with the fonts in it. Everyone finds their name, types their own mobile number, copies the signature and saves the greeting, also with a name that is not on the list. Without photos and staff numbers. `parts` is the default export of `dist/everyone.js`. `ask`: the e-mail address for questions. |
| `signaturesOf(job, where: 'web' \| 'beside' \| 'none'): Promise<Signatures>` | `.of(person)` gives `{ html, text, length: 'fine' \| 'long' \| 'too long' }`. From 8,000 characters it is long, from 10,000 Gmail refuses it. |
| `messageFor(person, signature, language): { subject, html, text }` | "Copy a message for Huda": a few lines, a rule, and below it the signature. |
| `messageForAll(day?, signature = true): { ar, en }` | The message for the whole office, with a place for the link. `signature: false` when only the greeting is new. |
| `printPdf(job, kind: 'card' \| 'certificate' = 'card', withBleed = kind === 'card'): Promise<Blob>` | One PDF, front and back in turn. With 3 mm on every side for a print shop, without for a card printer in the office. |
| `pagePdf(page \| pages, pictures, title, withBleed = false): Promise<Blob>` | "Save this card", "Save as PDF", and the poster, which can have more than one sheet. |
| `foldersZip(job): Promise<Blob>` | A folder for each person: signature (.htm for classic Outlook, and .txt), card, greetings, certificate, contact. With one person in `job.people` it is "Download for this person only". |
| `greetingsZip(job, shape?): Promise<Blob>` | "Save all 30": the greetings, named after the people and the occasion. |
| `packageZip(job, contents: Contents): Promise<Blob>` | "Download for all": one ZIP with a folder for everyone who receives something. `Contents = { page?: { parts, … the options of everyonePage }, cards?: { exact?, only? }, greetings?: { shape?, only? }, project?: () => Promise<Blob>, certificates?: boolean }`. `only`: these people, for example `newSince(…).card`. The folders are numbered when the file is made, so no number is missing. |
| `piecesIn(contents): ('signature' \| 'card' \| 'greeting')[]` | Which pieces go out with it, for `givenNow`. |
| `sizesOf(job, contents): Promise<{ page?, cards?, greetings?, project?, certificates? }>` | About how many bytes each entry will have. Three pieces are really made for it. |
| `packageName(office, language, day = today()): string` | "Ghaima Shades 2026-12-24". |
| `webPicturesZip(job): Promise<Blob>`, `isWebFolder(address): boolean` | The pictures of the signatures for a public folder of the office, and a check of the typed address. |
| `contactsFile({ people, office, language }): string` | The whole office for a phone book (.vcf). |
| `calendarOf(coming, lang): string` | The occasions for a calendar (.ics), each with a reminder one week before. |
| `writeXlsx(rows, { sheet = 'Staff', rtl = false }): Promise<Uint8Array>` | The corrected list as an Excel file. Every cell is text, so nothing can become a formula. |
| `saveProject(project, pictures): Promise<Blob>`, `openProject(bytes): Promise<{ project, pictures }>`, `isProject(bytes): boolean` | The file "for next time" (`.zumala`): a ZIP with readable JSON and the pictures. After opening, send each picture through `loadPicture(file, true)` or `loadLogo(file, true)` and put `middle` and `zoom` back. |
| `givenNow({ people, office, designs }, pieces, given?, day?): Given` | What to remember after a download. Pieces that did not go out keep what was remembered. |
| `newSince({ people, office, designs }, given): Record<piece, ids[]>` | Who needs which piece again: everyone after another look, logo or occasion, else only those for whom something changed that stands on this piece. |
| `changedSince(people, then): { person, what }[]`, `lookMarks(designs, office)` | Who is new or changed, for example since `given.card.people`; in words `changedIn(what)`. One mark for the look of each piece. |
| `PRINT_DPI`, `fileName(text): string` | 600 for cards, 300 for certificates, 200 for posters (a poster on A1 a little coarser, because no iPhone can draw more points). A name that every system accepts. |

`progress(step)` gets `{ what, done, all, share }`: `making(step)` says "Staff card 18 of 30", `share` moves the bar. `signal` is for "Stop"; it leaves nothing behind.

**Pictures in signatures.** Mail programs show no pictures that are packed into the signature. The looks are finished without any picture. Whoever wants a logo has two ways: the office puts `webPicturesZip` into a public https folder and types its address, or each colleague inserts the logo by hand.

### 3.7 Words

Every sentence stands once, in `say.ts`, in Arabic and in English. Besides those named above: `TROUBLE[why](file)` for eleven files that cannot be used, `FIELD_NAMES`, `FILE_NAMES`, `PROGRAMS` (where a signature goes in Outlook, Gmail, Apple Mail and on a phone), `inDays(n)`, `nextOccasion(coming)`, `MOON`, `whiteOn(contrast)`, `colleagues(n)`, `namesFound(n)`, `noName(words)`.

Arabic numbers follow the grammar: موظف واحد، موظفان، 3 موظفين، 11 موظفًا، 100 موظف، 103 موظفين.

### 3.8 The types

`index.ts` exports them all. Those that chapter 2 does not show:

| Type | What it is |
| --- | --- |
| `Lang`, `Dir`, `Both` | `'ar' \| 'en'`, `'rtl' \| 'ltr'`, a text in both languages: `{ ar, en }` |
| `Sheet`, `Table` | `{ name, hidden, front?, read(withHidden?): Promise<Table> }`, `{ rows: string[][], hiddenRows, mended }` |
| `Reading`, `Column`, `Use` | What `readColumns` found. `Use`: a `Field`, `name`, `title` or `dept` (the letters decide about the language), `first`, `father`, `grandfather`, `family` (put together to one name), `skip`, `private`. |
| `Taken`, `LeftOut`, `Matched`, `Changed` | The results of `takePeople`, `matchPhotos` and `changedSince`. `LeftOut.why`: `no-name`, `total`, `heading-again`, `no-person` (a line that stands alone, such as the name of a department). |
| `ListTrouble` | Why a file cannot be used: `old-excel`, `locked`, `broken`, `big`, `empty`, `not-a-list`, `no-names`, `photo`, `logo`, `not-saved-here`, `newer`. |
| `Detail`, `Details`, `OfficeField` | Everything that a look can print: `FIELDS` (12, of the person), `OFFICE_FIELDS` (7, of the office), and `first`, `rest`, `initial`, `mark` with `Ar` or `En`. |
| `Scope`, `Code` | What `checkPeople` needs to know, and the 33 codes of chapter 9. |
| `Kind`, `Part`, `Look`, `Layer`, `Words`, `Phrase`, `Phrases` | How a look is written, chapter 6. `Phrases`: `greeting`, `wish`, `found`, `please`, `heading`, `before`, `after`, `signer`, `signerTitle`, each with `Ar` or `En`. |
| `Offered`, `Choices`, `Offering` | A look with its pages, what `dress` takes, and the four kinds that have settings. |
| `Role`, `Colour`, `Palette` | The name of one of the 19 colours, that or a hex value, and the whole set. |
| `Picture` | What `kit.picture(name)` answers: `{ w, h, middle?, zoom?, pale? }`. |
| `EveryoneOptions`, `EveryoneParts`, `Font` | For the page for everyone. `Font = { family, weight: '700' or '400 900', data: Blob }`, WOFF2. |
| `Entry`, `SavedPicture` | One thing in the ZIP: `page`, `cards`, `greetings`, `project`, `certificates`. A picture in a saved file: `{ file, middle?, zoom? }`. |

## 4. From each thing on the screens to its call

| On the screens | Call |
| --- | --- |
| The next occasion, its date, "in 46 days", "expected" | `occasionOf`, `occasionsFrom`, `inDays`, `nextOccasion`, `MOON` |
| Another occasion, or a date set by hand | `settings.greeting.day`, `.dates` |
| The logo without its white box, and the colours from it | `loadLogo(file).logo`, then `settings.colour` and `settings.second` |
| "On a white background", "It already contains the name" | `settings.plate`, `settings.nameInLogo` |
| "White letters on it are easy to read" | `whiteOn(contrast('#ffffff', colour))` |
| The part under a click, its name and frame | `partAt`, `partName`, `frameOf` |
| The panel, handles, arrow keys, typed numbers | `panelFor`, `resized`, `moved`, then `changeParts` |
| "The change applies to all 30 cards" | `changeParts`; a change never belongs to one person |
| "Reset this part", "Hide this part", the ticks | `changeParts(settings, design, ids)`, `{ hidden: true }`, `partsIn` |
| Photo: zoom and place in the frame, corners | `photoMoved`, `loaded.zoom`, `loaded.middle` for one person; `changeCorners`, `cornersOf` for all |
| What a change has done to the others | `checkPeople` with `pages`: `parts.touch`, `text.long`, `words.long`; `item.wish` and `ADJUSTED` |
| Greeting words, second line, back of the card | `changeWords`, `greetingWords(day, true)` for the other set |
| Handwritten letters | `settings.greeting.hand`, `settings.certificate.hand`, `loadFonts(true)` |
| Kind of certificate, reason, date, signer, who gets one | `settings.certificate` |
| "6 to fix", the next one, the circle | `toFix(problems).length`, `nextToFix`, `circleOn` |
| "It is right as it is", "Copy a question for Khalid" | `accept`, `question` |
| Languages of a piece, "Different for Huda" | `settings[kind].version`, `person.version` |
| "5,502 characters. Gmail stops at 10,000." | `signature.html.length`, `signature.length` |
| "Your list has Arabic names only" | `languageOf`, and the remark `name.en.missing` without a person |
| Search, "Add a person", the next number | `find`, `nextNumber` |
| A new list over an own list, "11 phone numbers were tidied" | `takeOver`, `tidyCount`, `tidied` |
| "Which one can you read?" | `list.other` |
| A file that cannot be read | `ListError.trouble`, `TROUBLE` |
| "Ready to hand out": ticks, sizes, progress, stop | `packageZip`, `sizesOf`, `packageName`, `making`, `job.signal` |
| A print shop, or our own card printer | `settings.card.exact`, `contents.cards.exact`, `printPdf(job, 'card', false)` |
| "Only what is new since the last download" | `newSince`, `changedSince`, `changedIn`, `contents.cards.only`, `contents.greetings.only`; after it `givenNow` with `piecesIn(contents)` |
| The poster of the team | `teamSheets`, then `pagePdf` with all its sheets |
| The page for colleagues without mobile numbers | `everyonePage`; `mobiles` is false unless somebody wants them in it |
| The greeting disappears from that page after the day | `offeredUntil`, option `until` |
| One message for all, one for each person | `messageForAll`, `messageFor`, `copy` |
| The occasions in a calendar | `calendarOf(occasionsFrom(today()), lang)` |
| "Download for this person only" | `foldersZip({ ...job, people: [person] })` |

## 5. The looks

| Kind | Looks | Size |
| --- | --- | --- |
| Signature | Weave (السدو), Axis (المحور), Letter (الحرف) | 440 px wide |
| Staff card, front and back | Weave, Axis, Letter | 53.98 × 85.6 mm; Axis lies on its side |
| Greeting | Scene (المشهد), Cloth (النسيج), Words (الكلمة) | 1080 × 1080 and 1080 × 1920 px, for five occasions |
| Certificate | Weave, Axis | A4 on its side |
| Poster of the team | one | 297 mm wide, as high as the team needs |

"Your name, woven": every name becomes its own band, inspired by Sadu weaving, on every piece. It is not a copy of any piece, and public texts should say it that way. The back of a card names nobody, so one back serves all.

These parts are in each look and can be switched off. The ones in brackets are switched off at the start:

| Look | Parts |
| --- | --- |
| Signature Weave | strip, name, title, office, rule, mobile, phone, email (logo, photo, officePhone, web, address) |
| Signature Axis | axis, name, title, office, email, mobile, phone; with two languages also web and officePhone (logo, photo, address) |
| Signature Letter | tile, initial, name, title, office, mobile, phone, email (logo, photo, officePhone, web, address) |
| Card fronts | photo, name, first, rest, title, logo, office, number; Weave: edge, band; Axis: lines, edge, band, axis; Letter: initial |
| Card backs | found, please, office, address, officePhone; Weave: cloth, rule; Axis: lines, logo, nameplate, axis; Letter: logo, mark |
| Greetings | greeting, name, title, office, logo; Cloth: band, rule, wish; Drawing: picture, wish; Scene: scene, wish; Words: sign; upright: band (photo) |
| Certificates | edge, band, logo, office, heading, before, name, after, rule, signer, signerTitle; Axis: lines |

A signature is as high as its rows. All rows, a logo and a very long name together reach 10,026 characters, and then `signature.long` says so. A usual one has about 6,000.

## 6. How a look is written

A look is a list of layers, back to front. It is only data: `src/parts.ts` has short names for writing it, and `examples/look.ts` is a complete small look with comments. This is the Arabic name on the card Letter:

```ts
text('nameAr', 'both', [4.5, 52.6, 44.98, 7.3], ['$nameAr'], 'name', 6, 'onBrand')
//   part      when    box: x, y, w, h          words        face    size colour
```

| Layer | Has |
| --- | --- |
| every layer | `id` (layers with one id are one part for the person), `box`, `when`, `hidden`, `stack` |
| `text` | `words`, `face`, `size`, `color`, `align` start, center, end, `stand` top, middle, bottom, `min`, `oneLine`, `sky`, `link`, `spacing` |
| `shape` | `fill`, `to` (fades into this colour), `radius`, `stretch` |
| `picture` | `from` photo or logo, `radius`, `stretch`, `whole` start, center, end (never cropped), `ink` (in one colour) |
| `drawing` | `draw` band, cloth, scene, picture, sign, strip or lines, `of` (the name it is made from), `colors`, `turn`, `sides`, `cap`, `radius` |
| `outline` | a drawing of its own: `view`, `marks` with M, L, C and Z only, `opacity`, `radius` |
| `code` | a QR code: `holds` 'contact' or words, `color` |

- **`when`** holds words that must all be true: `both`, `ar`, `en` are the languages of the page, `photo`, `logo`, `mobile` and every other detail mean "there is one", `!photo` means "there is none". One list of layers serves every case. Missing details leave no gap.
- **Sizes** are English sizes. Arabic takes its own from the type table, on the same first baseline. Signatures and greetings are in px, cards and certificates in mm. Backgrounds of cards begin at -3 and end 3 mm outside.
- **Colours** are names from the palette (`brand`, `ink`, `spark` …) or a hex value.
- **`sky: 'scene'` or `'picture'`**: these words stand in the free part of the drawing of the day. It is somewhere else every day, so the drawing says where (`lift` and `roomAt` in `scene.ts`, `SPOT` in `picture.ts`).
- **`align: 'start'`** is the side where the language of this text begins. The field decides about it (`titleAr` begins at the right), the letters in it decide about their own order.
- **A text that is too long** takes the lines that fit into its box and gets smaller only as much as it must. `min` is the smallest share of the size that still looks right (0.6 when it is left out). Nothing goes below 1.6 mm on paper or 20 px in a greeting: there `fit` becomes `too long`, which is a remark. Nothing is ever cut. `oneLine: true`: down to 66 % rather smaller than broken; a number is another share.
- **`stack`**: lines that close up when one is missing. `stacks: { who: 'middle' }` says where the stack stays.
- **In a signature** a long text pushes everything below it down. A signature must fall apart into straight rows and columns: no layer on top of another, except areas of colour behind everything. `parts.overlap` names two that are in the way. A thin line between two parts goes when nothing is left below it.
- **The back of a card** names the office and nobody else, so its languages follow the names of the office. It asks for its return only in a language in which there is one.
- After a new look: put it into `looks.ts`, renew the list of places with `PLACES=write node --test test/looks.test.ts`, look at the difference in `test/places.txt`, and run `npm run check`.

QR codes, letter spacing, fading grounds and own outlines are not used by the looks of the tool. The example look uses them, and they are tested. To remove QR codes: `qr.ts`, the layer `code` in `design.ts`, `layout.ts`, `canvas.ts` and `change.ts`, the item in `page.ts`, the remark `code.small`, and their tests.

## 7. Type and fonts

**The names of the font families stand in one place: the first lines of `src/type.ts`.** For another set change these four lines, then compare the numbers in the table below them.

| Face | Family and weight | Arabic size for an English size of 1 | Line step, Arabic / English | Middle of the ink above the baseline |
| --- | --- | --- | --- | --- |
| `text` | Readex Pro 400 | 1.08 | 1.60 / 1.40 | 0.27 / 0.32 |
| `strong` | Readex Pro 600 | 1.08 | 1.60 / 1.35 | 0.27 / 0.33 |
| `name` | Alyamama 700 | 1.14 | 1.38 / 1.14 | 0.24 / 0.30 |
| `big` | Alyamama 800 | 1.14 | 1.34 / 1.08 | 0.25 / 0.30 |
| `poster` | Alyamama 900 | 1.14 | 1.20 / 0.98 | 0.26 / 0.30 |
| `hand` | Aref Ruqaa 700, English Alyamama 900 | 1.26 | 1.20 from the real ink / 0.98 | 0.33 / 0.30 |
| `mail`, `mailStrong` | Tahoma, then Arial, 400 and 700 | 1.16 | 1.55 / 1.45 and 1.40 / 1.30 | 0.27 / 0.33 and 0.28 / 0.33 |

A mail uses only fonts that every computer has. `hand` is never written in a look: the switch "by hand" puts it in the place of `poster` for the Arabic greeting and the title of a certificate.

**The font files are not in this folder.** Without them the pages use Tahoma or Arial, and everything still works. The three families are under the SIL Open Font License 1.1, and the licence text must travel with the files:

| File | Address | Size |
| --- | --- | --- |
| Alyamama, all weights (WOFF2) | https://raw.githubusercontent.com/Mestaratype/AlYamama/main/fonts/webfonts/Alyamama%5Bwght%5D.woff2 | 100,084 bytes |
| Readex Pro 400 | https://raw.githubusercontent.com/ThomasJockin/readexpro/master/fonts/ttf/ReadexPro-Regular.ttf | 127,348 bytes |
| Readex Pro 600 | https://raw.githubusercontent.com/ThomasJockin/readexpro/master/fonts/ttf/ReadexPro-SemiBold.ttf | 130,624 bytes |
| Aref Ruqaa 700, only for "by hand" | https://raw.githubusercontent.com/google/fonts/main/ofl/arefruqaa/ArefRuqaa-Bold.ttf | 123,852 bytes |
| OFL.txt of each family | in the same three repositories | 4,389, 4,444 and 4,464 bytes |

Smaller files with the same letters, split by alphabet, work as well. The PDF holds pictures, so it needs no font file of its own. `loadFonts()` waits for each weight with an Arabic and an English sample; nothing may be measured before.

Rules for Arabic text, kept by the library: no letter spacing, no italics, no hyphenation, its own line height, digits as they were typed. Phone numbers, e-mail and web addresses read from left to right, in every program: they carry the marks U+202A and U+202C, because Safari ignores the newer ones on a canvas.

## 8. Colour and logo

`palette(colour, second?)` makes 19 colours out of one, in OKLCH, where equal steps look equal. Each pair is then moved until it can be read.

- The colour of the company is never changed. Where it is a surface, it is exactly the typed value. If it cannot carry small text on white, a darker sister does that job (`brandText`).
- Words on it are white or a very dark tone of the same hue, whichever reads better.
- Yellow becomes brown when it gets darker, not olive.
- The bright thread (`spark`) is the second colour of the logo if that is a strong one. Otherwise it is gold, or a warm red beside yellow and orange.
- Tested for about 700 company colours: at least 4.5 to 1 for text on the company colour and for small text on paper (4.4 for the quiet words on the company colour), 7 on the dark tone, 10 for names.
- A greeting can use the colours of the day instead: `settings.greeting.dayColours`. Scene starts that way.

`readLogo` looks at the rim of the picture. `clear`: nothing behind the sign. `box`: a white one, which is taken away. `tile`: a coloured one, which stays, because it belongs to the logo. `busy`: a photo or a pattern, which nobody can take away; then `checkLogo` says so. On a coloured ground the sign is drawn in one colour, or on a white plate when somebody wants that.

## 9. The remarks

| Code | When |
| --- | --- |
| `name.ar.missing` `name.en.missing` `photo.missing` | A look prints it, at least one person has it, and this one has none. |
| `number.missing` `phone.missing` `email.missing` `title.missing` | The same, but only when at least 80 % of the people have it. Titles are checked in each language. |
| `name.ar.letters` `name.en.letters` `name.lost` | The wrong alphabet, or "????" from a program that did not know Arabic. |
| `name.long` | The name needs a second line on the card. Nothing is wrong with it, but the person can choose. |
| `name.en.form` | A question: the English name is all in capitals, all in small letters, or has the family name first (`why`, and the better form in `fix`). |
| `person.twice` `number.twice` | The same person or staff number twice. Two rows with one name are certainly the same person when they also share a mobile number, an address or a staff number; else it is a question. |
| `phone.short` `phone.long` `phone.letter` `phone.damaged` | Digits too few or too many, a letter between the digits, or 9.66E+11 and ########: Excel has thrown the number away, and nobody guesses it. `phone.damaged` also speaks about a staff number. Such a rest is never printed. |
| `email.broken` `email.domain` | No @, a space, or not a complete address. `exmaple.com` among many `example.com`. |
| `photo.unknown` `photo.small` `logo.small` | The list names a picture that is not there, or it has less than 150 dpi in print or less than one picture point per pixel on the screen. |
| `text.long` `words.long` | Only fits in letters that are too small to read: a detail from the list, or own words. |
| `parts.overlap` `signature.long` | A mail cannot show it, or Gmail would refuse it. |
| `mobile.twice` `email.twice` `number.zero` `code.small` `logo.busy` `parts.touch` | Only questions: shared numbers, 101 among 0102 and 0103, two parts that touch. |

One remark for the whole list, without `person` and with everybody in `others`: more than five people share a number or an address, more than five have no number, address, job title or photo, more than five names are too long, five or more people and more than 60 % of the list have the same trouble (probably a wrong column), nobody has a detail that the look prints, or two parts touch. `toFix` counts a certain mistake of this kind as one thing to do, because it has one cause; it does not count names that are too long, photos that are still to come, gaps and questions. `sentence()` speaks about all of them at once.

## 10. Phone numbers

A number is only called wrong when the numbering plan of its country says so. Foreign numbers, landlines, company numbers, extensions and two numbers in one cell are never circled. Numbers with 00 after the country code cannot be dialled and are for examples, but their length is checked. The plans need a look once a year.

| Country | Source, read in December 2026 |
| --- | --- |
| Saudi Arabia | [ITU, 26 July 2026](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000B70006PDFE.pdf), [stc interconnection offer, 2025](https://www.stc.com.sa/content/dam/groupsites/en/pdf/reference-interconnection-offer8-2025.pdf) |
| Emirates | [ITU, 9 June 2009](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000DC0001PDFF.pdf), Wikipedia for newer mobile codes |
| Kuwait | [ITU, 30 August 2021](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000730012PDFE.pdf) |
| Qatar | [ITU, 27 March 2023](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000AB0002PDFE.pdf) |
| Bahrain | [ITU, 14 December 2023](https://www.itu.int/dms_pub/itu-t/oth/02/02/T02020000110008PDFE.pdf) |
| Oman | [ITU, 14 September 2025](https://www.itu.int/dms_pub/itu-t/oth/02/02/T020200009F0009PDFE.pdf) |
| Egypt | [ITU, 10 September 2017](https://www.itu.int/dms_pub/itu-t/oth/02/02/T020200003E0004PDFE.pdf), [NTRA talk, 16 December 2024](https://www.itu.int/en/ITU-T/Workshops-and-Seminars/2024/1216/Documents/Yasmina%20Mohamed.pdf) |
| Jordan | [ITU, 23 June 2020](https://www.itu.int/dms_pub/itu-t/oth/02/02/T020200006E0008MSWS.docx), Wikipedia for area codes |

## 11. Dates and printed words

- Ramadan and the two Eids follow the Umm al-Qura calendar that every browser has, National Day is 23 September and Founding Day 22 February. The moon has the last word: the office can set a date by hand, and it counts for that year only.
- An occasion counts as the next one until three days after its date, Ramadan until its end. As the greeting of the day it is proposed until a week after its date, then the next one is proposed: Ramadan greetings go out in its first days, and in 2027 the Founding Day falls into the middle of Ramadan. A greeting that somebody chose by hand stays. After the day `inDays` says "now" / «هذه الأيام», never a number below zero.
- A certificate says only what was filled in: a fact that is missing leaves its half sentence out. Hours are kept as a number, because «ساعتان» changes to «ساعتين» inside the other sentence.
- Printed words are right for men and women without an extra column: nouns instead of verbs about the person, and the polite plural for the reader.
- No printed text is the slogan of an official campaign. A test knows the slogans of National Day and Founding Day up to 2026. That list needs one more line every year.
- No flag, no emblem, no pictures of leaders, no official artwork.

## 12. Safety

- Only `html.ts` can make HTML, and it escapes everything that is put into it. A typed text is not HTML for the compiler either, so `npm run types` finds a place where somebody forgot it. Links are `tel:`, `mailto:` and `https:`, nothing else.
- Columns with national ID, passport, salary, bank or birth data are recognised by their heading, Saudi ID numbers also by their check digit. They are never taken in.
- A list file may have 30 MB, unpack to 80 MB and hold 10,000 rows. More is refused with a reason and never cut off. Columns after the 200th are left out, and a cell ends after 300 letters. Files that were built to freeze the page are read or refused within 2 seconds.
- A project file from a stranger is read field by field. What is unknown or has the wrong form is dropped.
- A formula in a list stays text, in the page and in the exported file.
- The library never opens a connection. The page for everyone carries a rule (Content Security Policy) that lets only its own script run and forbids every connection. The page of the tool should carry the same: `connect-src 'none'`. Then nobody has to believe a promise: the browser stops it.

## 13. What came from where

### One of each

| Thing | What was kept | Why |
| --- | --- | --- |
| Design format | looks: layers with `when`, faces and colour names | One list of layers serves every language and every missing detail. core needed a second design for each case. |
| Layout | the way looks sets text, and the way core moves the rows of a mail | Setting text by type table, real ink and one-line rule was measured with the real fonts. The moving rows were proven in browsers. |
| Text | one `text.ts`: names, marks and cleaning from core, line breaking from both | core's rule that "Abd" never leaves "al-Rahman", with the even lines of looks. |
| Canvas | core's painter, always with `PLAIN` from looks | Without `willReadFrequently` a large sheet got a damaged letter now and then. |
| Mail tables and HTML | core's cutting and `html.ts`, with the lighter tables of looks | It was compared in two browser engines. The lighter tables need 3 to 19 % fewer characters for the same signature. |
| Colours | looks: 19 colours | core had nine. |
| Changes by hand | looks: relative values beside the look | core's fixed boxes and sizes would not have fitted a better look later. Switching a part off is one of these changes, so there is one way to do it. |
| Own words | `settings.texts` | core kept words in each change, looks in the call. Now each occasion keeps its own. |
| Checks | core's codes and rules, the part checks of looks | core was careful about crying wolf. looks could see two parts that touch. |
| Sentences | one list in `say.ts`, with the words of the screens | Both had their own. |
| Sample | Ghaima Shades with 30 people | core and looks each had another office. |
| Days | text such as `2027-02-08` | looks used `Date`. |
| Clicking | `partAt` of looks with the reach of the screens | core only knew the box, not the letters. |
| Lists, columns, phone numbers, photos, PNG, PDF, ZIP, XLSX, QR | core, almost unchanged | looks had none of them. |
| Bands, scenes, logo reader, portraits, poster | looks | core had none of them. |

New here: `settings.ts` (the choices of an office as data), `staff.ts` (search, next number, a new list over an old one, who is new), `package.ts` (one ZIP for all), `calendar.ts`, `click.ts` with the numbers of the panel, `looks.ts`, and most of the page for everyone.

### Faults that were found while joining, and are gone

- A thread of the band was missing when a coordinate was written as `7.1e-15`.
- First names were drawn 7 % lighter than designed, because of one drawing setting.
- The date on a certificate broke in the middle of the line.
- Handwritten lines (Aref Ruqaa) had gaps between the words that were too wide on a canvas. Now they are as wide as in normal page text, so these lines are 5 to 10 % narrower than in the first pictures.
- A title of two lines stood too close to the logo or the staff number on three cards. Their boxes are lower now, and only long names and titles moved.
- Latin words in an Arabic field jumped to the other side.
- An office or a signer that is named in one language only disappeared from pages in the other.
- Everyday names with three parts were called too long. Now a remark comes only when the card needs a second line.
- Arabic numbers from 100 on had the wrong form.
- A greeting for the National Day was an official slogan of an earlier year. It has other words now.
- Headings that only say "number" were left out. Now the cells decide: a staff number, a phone number, or 1, 2, 3, which is left out.

### Tests

All 89 tests of core and all 74 of looks are in here, or in a test that proves the same. There were 206 then. The next part added 19.

These have another name or place now, most of them because two tests proved the same. All others kept their names.

| Test in core | Now |
| --- | --- |
| names: عبد الرحمن is one first name, and بن never stands at the end of a line | `text`: two tests, one for each half |
| two lines are filled evenly | `text`: …, and a break that a person typed stays |
| on a card a long name gets smaller, keeps its baseline and is never cut | `layout`: one test with the one of looks |
| two small lines need more room than one line … | `layout`: a name that shrank to two lines stays in its box … |
| a signature without its photo has no hole …; what stands between the photo and the texts moves along … | `layout`: pictures: … a missing one leaves no hole; `looks`: no Arabic name, … no photo: every look works for them |
| a click finds the part in front, and not the background | `click`: a click on any word finds that word, whatever lies behind it |
| one brand colour becomes a readable set, whatever the colour is | `colour`: seven tests, one for each kind of text |
| hidden details leave no trace, and edits do not touch the look | `layout`: hidden parts leave no trace …; `change`: without changes the look is the look … |
| each person gets one page of each kind, in the version that fits | `layout`: each person gets the languages that fit … |
| what a look prints: … what is hidden does not count | `layout`: … what is hidden or in another language does not count |
| the mirrored design starts from the other side | `layout`: the English page is the Arabic one from the other side |
| screen and print are the same drawing: every number grows by the same factor | `painters`: … every point moves by the same factor |

| Test in looks | Now |
| --- | --- |
| on no look do two parts touch; a logo that somebody made too large is found … | `looks`: one test |
| the poster too; the cloth of the team has one row for each person … | `looks`: the cloth of the team …, and nothing on it touches |
| every signature can be cut into a mail table …; the back of a card says nothing about a person; every greeting carries every day; every certificate carries every text; certificates: one pass … | `looks`: the same, each with one thing more |
| whatever a company types as its greeting … | `looks`: whatever an office types as its greeting … |
| wording, a part that is switched off, and one that is switched on | `change`: own words, a part that is switched off … |
| the words of the check … | `checks`: every remark is a full sentence in both languages |
| the sample: nobody can be called …; the sample after the check … | `checks`: the sample office has exactly the mistakes that its story tells …; the sample: 30 invented people whom nobody can call or write to … |
| dates in both calendars, and the days ahead without asking anybody | `settings`: the five days in their order, their dates in both calendars … |
| the company colour is never changed | `colour`: …, and every role has a plain colour |
| a white logo is found, and on a light card layout() asks for it … | `logo`: … the layout asks for it … |
| an empty value disappears …; a long name pushes down …; in a signature a word that cannot wrap …; on a card a long name …; Arabic is set larger …; two lines are about equally long … | `layout`: one test with the one of core each |
| a name that exists in one language only is shown in that one, never half a card | `layout`: nobody gets a half-empty page; each person gets the languages that fit … |
| a phone number keeps its order in both painters; unsafe text stays text | `painters`: a phone number keeps its order …; typed text never becomes code … |

**Adapted, because the joined library does it better or in one way only:** names with normal spaces; `fit: 'too long'`; photos cropped a fifth at the top; stacks; changes instead of edits; own words in `texts`; "Name in Arabic" as the name of a part; signature lengths with addresses of 90 characters; "Two people have the staff number 0101."; eleven kinds of files that cannot be used; a code of its own for a letter in a phone number.

New kinds of tests: `test/places.txt` holds where every text of every look stands, so nothing moves without somebody seeing it. One test looks for every sentence in both languages, and one for slogans of official campaigns.

### Repaired after the join, 25 December

Found by walking through the tool as an office with a messy list of 64 people, as a colleague with a phone and as a print shop. Each repair has its own test.

- **Lists.** The sheet that was open in Excel wins if it holds a real list. «الرقم» is decided by its cells. Lines that are no person are left out with a reason. Names in capitals or with the family name first are a question with a better form.
- **Remarks.** A gap that many people have is one question, not thirty circles. The same person twice is certain only when the two rows share something.
- **Second download.** It is remembered piece by piece. Before, one common mark said "everything is new" after a change that touched only the greeting.
- **Occasions.** Ramadan is no longer proposed on Founding Day, and no sentence says "in -14 days".
- **Certificates.** No "…" for a fact that nobody typed, and hours in the right form after the kind was changed.
- **Poster.** Names stay readable for more than 40 people, on larger paper or on more sheets.
- **Photo.** Rounded and round photos stand free. Before, the edge of the card cut two of the four corners away.
- **Panel.** No control without effect: what runs off the page does not offer a place on that side, and the lines of a greeting really move. A test tries every size and place of every part of every look.
- **Signature Letter** can show the logo, like the other two.
- **Checks.** They end on a Mac also when a program that Chrome has started lives on.

- **The page answers while the files are made.** The checksum of a large file is worked out in steps, and the saved file is not packed a second time. Before, the page stood still for 0.16 s at the end of the one ZIP for 200 people, and for two thirds of a second with the processor slowed down four times.
- **Older phones.** Without `Map.groupBy()` an iPhone with iOS 16 showed the page for everyone without its greeting, and an older one an empty page. Now the page asks for nothing newer than iOS 16.0, and what is older reads one sentence. A unit test looks through the source, and the check of the page takes the newer functions away.
- **Page for everyone.** The grey field in the place of a photo is explained. Whoever taps a name before fonts and pictures are ready gets "Save logo", too; before, it was missing.
- **One mistake in most of the list.** When Excel had cut all numbers, or all Arabic letters were lost, the remark had no person, was not counted, and spoke about "this number". A page that follows the counter would have said "Nothing to fix". Now it is one thing to fix, comes first, and has words for all.
- **Numbers that Excel only showed as ########.** They vanished without a word, and a staff number such as 1E+07 went to the card or was called "used twice". Both are remarks now (`phone.damaged`), and what is left of such a number is never printed, never counts as the same number, and never finds a person in an older list.
- **A question about a telephone** no longer asks for the mobile number.
- **Checks beside each other.** Several checks in the engine of Safari may start at once. Each builds the small helper under a name of its own first. Before, one could start the helper while another was still writing it (seen in one of five starts).

After these repairs everything ran again: the unit tests, the type check, `npm run check`, all looks in the engine of Safari, and `npm run measure`. The numbers in chapter 15 are from this last run, except for the times: they were measured once more, not three times, and are the same or a little shorter (30 people 784 MB, 200 people 1,014 MB at most), so the table stays. The moments without an answer were measured in this last round.

## 14. Different from the pictures of the screens

The library follows the looks. The specification decides which way the page goes.

- Other names and drawings of the looks, other usual words for some occasions, and no third greeting shape of 1080 × 1350 px.
- Alyamama, Readex Pro and Aref Ruqaa instead of the fonts in those pictures.
- A photo is too small below 150 dpi in its place. The screens ask for 300 dpi. The number is `PRINT` in `checks.ts`.
- The smallest printed letters are 1.6 mm (4.5 points). Names never go below 6 points on one line.
- A name is "too long" when it needs a second line. The screens say: when it does not fit at 85 % of its size. That rule would circle many everyday names.
- "Shows the initials" is only right for the look Letter. The other two let the band take the place of the photo.
- Missing names are one remark for the whole list when most of it has none, not silence.
- The slider "Arabic beside English" is the size of the Arabic part; `panel.pair` says the per cent.
- Tables that are pasted from a web page or Word are read as text with tabs, not as HTML.

## 15. What is proven

Measured on 25 December 2026 on one Mac (Apple M5, macOS 27.3, Node 26.13, Chrome 159), which was busy with other work.

- **235 unit tests** pass, and the type check finds nothing in 79 files. Two tests send random nonsense through everything: 250 people through all looks, and 300 lists through the reader and the checks.
- **Same place, same order, in all real looks**: three signatures, three cards with backs, three greetings in both shapes for five occasions, two certificates and the poster, in Arabic, in English and in both. The browser's own text engine sets every line a second time as normal page text, and the two are compared by their ink. At most 1 pixel is allowed.

| Output | Lines compared | Moved by at most, Chrome 159 | Moved by at most, Safari's engine (macOS 27.3) |
| --- | --- | --- | --- |
| Screen | 2,102 | 0.0 px sideways, 0.0 px down | 0.0 px, 1.0 px |
| Mail (HTML of the signatures) | 812 | 1.0 px, 0.0 px | 1.0 px, 0.5 px |
| PNG | 1,290 | 0.0 px, 1.0 px | 0.5 px, 1.0 px |
| PDF against PNG | 99 pages | the same pixels | the same pixels |

- Without our marks for left-to-right the comparison fails, as it should.
- **The sample tells its story and nothing else**: on 219 pages with the real fonts there is one small photo and one long name, and no remark about an everyday name.
- **Every look still looks like its picture.** The places of all texts were compared by program with the original looks, on more than 13,000 pages with the real fonts. Only what chapter 13 names has moved. All 29 sheets were drawn again and looked at.
- **200 invented names of real length** (two to four parts), 18 kinds of cards and 9 of greetings: no two parts touch, and no name on a card is too small to read. With a photo and both languages 14 to 31 of 200 names need a second line on the card, in Arabic only none. Without a photo the band of the two-language card Weave takes more room, and it is 79 of 200. On greetings no name needs a second line. One of 200 gets letters of 19.6 px instead of 20 when both languages stand side by side, and is reported.
- **The page for everyone**, in Chrome (and opened once in the engine of Safari in the width of a phone, in both languages: list, search, signature and greeting are right; copying needs a real tap and could not be tried there): a name is found in both languages and in other spellings, the copied signature is the one of the office letter by letter, the saved greeting pixel by pixel. After the last day the greeting is gone. The font files travel inside the page. A name that tries to be code stays a name. The page asks for nothing on the internet, and the browser stops it when it is made to try.
- **Files**, in Chrome and in the engine of Safari: every file for five difficult people is there, in the right size, with and without a public folder. The sizes that are told before the download are right within 4 %.
- The QR code, the PDF boxes, the ZIP files and the exported list were read by other programs when core was made. Their code has not changed since, except for the licence text in `qr.ts`.

| | 30 people | 200 people | core alone, before |
| --- | --- | --- | --- |
| Layout and all checks | 0.02 s | 0.10 s | 0.05 s / 0.3 s |
| One greeting as a picture | 0.01 s, 129 KB | 0.01 s | |
| Page for everyone | 0.08 s, 322 KB | 0.15 s, 381 KB | 0.3 s / 1.1 s |
| Greetings, two each | 0.63 s, 8.9 MB | 4.2 s, 59 MB | 0.9 s / 5.3 s |
| Cards for the print shop | 0.71 s, 12.5 MB | 4.4 s, 81.5 MB | 1.0 s / 4.1 s |
| Folder for each person | 3.1 s, 37.5 MB | 20.0 s, 249 MB | 3.1 s / 19 s |
| Everything in one ZIP | 1.0 s, 18.2 MB | 6.2 s, 113 MB | |
| Most memory of the page | 772 MB | 1,063 MB | 451 MB / 797 MB |
| The page does not answer for, at most, while files are made | 0.02 s | 0.03 s | |

The slowest of three runs. Nothing is slower than before by more than a tenth. With the processor slowed down four times, about like a phone, the page never stands still for more than 0.06 s while files are made, and the one ZIP takes 4 s for 30 people and 24 s for 200. Only the layout of everybody with all checks is one piece of work: 0.09 s for 200 people, 0.44 s slowed down. The memory is higher, partly because the drawing now happens in the page and not in the graphics process: counted together, the card PDF for 200 people takes 866 MB instead of 769 MB. The first view of the sample with its fonts, pictures and all checks is ready after about half a second.

## 16. What is not proven

- No real mail program has shown a signature yet. Say "built to the rules of", never "works in".
- Firefox, Edge, Windows and a real phone were not tried. By the tables of MDN the library needs Chrome or Edge 110, Firefox 115 or Safari 16.4, and the page for everyone runs from Safari 16.0 on. All files were also made in Chrome with the newer functions taken away.
- No file saved by Excel itself was opened. The tests build their .xlsx files by the rules of the format.
- No print shop has seen a PDF, and no card was printed. It is RGB, not CMYK, and the text is part of a picture (600 dpi for cards, 300 dpi for certificates). Letters of 1.6 mm and the thin threads of the bands need one test print.
- The Arabic was not read by a native reader yet. One should read all of it once, best somebody from an office in Riyadh.
- The logo reader was tested with drawn logos only. A soft shadow or a colour gradient behind a logo is the hard case.
- A preview inside a mail or chat app may not run the page for everyone. Then it shows a line that says so.
- 200 people need up to 1 GB of memory, which may be too much for a phone. There offer the page for everyone and single pictures.
- An Arabic job title of about 60 letters touches the staff number on the two-language card Axis, and one of 52 letters or more gets too small on the two-language card Weave. Both are reported, not solved.
- The invented company names (Ghaima Shades, and two more in the tests) were searched only once. Search again before the page goes public.

## 17. The files

| | |
| --- | --- |
| Reading | `list` (front door) `decode` `rows` `xlsx` `xml` `zip` `list-error` `columns` `people` `photos` |
| Knowing | `text` (Arabic and English) `groups` (sorts a list into groups) `phone` `person` `staff` `checks` `occasions` `say` (every sentence of the tool) `words` (every printed text) |
| Looks | `design` (the format) `parts` (short names for writing one) `looks` (the list) `signatures` `cards` `greetings` `certificates` `poster` `settings` `change` |
| Drawing | `type` (fonts and sizes) `colour` `logo` `weave` `outline` (the shapes of all drawings) `scene` `picture` `draw` `portrait` `qr` |
| Layout | `layout` `page` (the contract between layout and painters) `seen` (what touches, what lies behind) `click` |
| Painting | `canvas` `table` `signature` `html` `png` `pdf` `contact` `calendar` |
| Giving away | `browser` `handover` `package` `everyone` `everyone-page` `everyone.css` `project` `files` |
| Sample | `sample` |

`browser`, `handover`, `package`, `everyone` and `everyone-page` need a browser. Everything else also runs in Node.

- `test/`: the unit tests, `kit.ts` with a paper ruler, `places.txt`. `test/browser/`: `agree` (all looks, four outputs), `everyone`, `folders`, `ends` (a check really ends, also on a Mac), `measure`.
- `tools/`: `build` (joins the files into one script), `types`, `chrome` and `webkit` (drive a browser), `pixels` (compares ink). `webkit` compiles a small Swift program and needs a Mac with Xcode.
- The browser checks load the three font families from Google Fonts into the memory of the test browser. Nothing is saved, and nothing of it is in the library.
- The structure of `qr.ts` follows the QR Code generator library of Project Nayuki (MIT). The full licence text is in the file and stays in the built files.
- TypeScript 6.0.3 (Apache-2.0) is the only tool that is needed besides Node, for the type check. It is never shipped.
