# The library of Zumala

One list of names goes in. Everyone's e-mail signature, staff card, greeting card and certificate come out, correct in Arabic and in English.

TypeScript for the browser and for Node, without any package: 63 files. No server, no account, and nothing is ever sent. This guide says what the library can do and how to call it. How the page looks and what it says to people is decided by the page itself, in `src/app`.

```
npm test                 the unit tests of the library, about 300, and those of the page: about a minute and a half, no browser needed
npm run types            type check over src and test
npm run agree            the proof of the Arabic: what we draw is compared with what the browser itself would set, line by line and letter by letter
npm run names            200 real-looking names in every look, language and occasion: does each one have its room?
npm run words            no official slogan, no "woven" without "inspired by", no number or address that somebody could have
npm run danger           strangers whose names are code, and files that never end
npm run measure          time, file size, memory and the longest moment without an answer, for 30 and for 200 people
node test/browser/folders.mjs     every file for everyone, opened and looked at
node test/browser/staff.mjs       the page for colleagues, used the way a colleague does
node test/browser/codes.mjs       every QR code read back from the finished card, and the order of the pages in the print file
```

`npm run agree -- webkit` does the same in the engine of Safari, on a Mac with Xcode, and `npm run agree -- greeting letters` checks only these kinds. `folders` and `ends` know `webkit` too. `SLOWER=4 npm run measure` slows the processor down four times.

Contents: [1 The idea](#1-the-idea) · [2 The data](#2-the-data) · [3 What the screens call](#3-what-the-screens-call) · [4 From each thing on the screens to its call](#4-from-each-thing-on-the-screens-to-its-call) · [5 The looks](#5-the-looks) · [6 How a look is written](#6-how-a-look-is-written) · [7 Type and fonts](#7-type-and-fonts) · [8 Colour and logo](#8-colour-and-logo) · [9 The remarks](#9-the-remarks) · [10 Phone numbers](#10-phone-numbers) · [11 Dates and printed words](#11-dates-and-printed-words) · [12 Safety](#12-safety) · [13 Decisions that are not obvious](#13-decisions-that-are-not-obvious) · [14 What is proven](#14-what-is-proven) · [15 What is not proven](#15-what-is-not-proven) · [16 The files](#16-the-files)

## 1. The idea

```
file or paste -> rows -> columns -> people -> checks
look + choices of the office -> dress() -> Design with real colours and words
Design + details of one person + Kit -> layout() -> Page -> canvas   (screen, PNG, PDF)
                                                         -> tables   (e-mail)
```

`layout()` decides every place and every size, once. A `Page` holds finished lines and boxes, and the painters only draw them. That is why the card on the screen, in the PDF and in the ZIP cannot differ.

`test/lib/examples/flow.ts` is the whole way on one page. The browser checks run through it, so it is always up to date. **Start there.**

## 2. The data

Everything is plain data that can be saved as JSON. A change always makes a new object and leaves the old one as it is. So "Undo" only has to keep the old one, and a screen can keep its results in a `WeakMap`.

```ts
type Person = {                                  // everything as it was typed
  id: string
  version?: 'both' | 'ar' | 'en'                 // only for somebody who gets other languages than the rest
  short?: { nameAr?: string; nameEn?: string }   // another way to write the name on cards and greetings
  smaller?: boolean                              // on the card: rather smaller letters than a second line
  right?: Record<string, string>                 // what somebody looked at and called right: accept()
  sample?: true                                  // one of the invented people that the tool opens with
} & Partial<Record<Field, string>>
type Field = 'nameAr' | 'nameEn' | 'titleAr' | 'titleEn' | 'deptAr' | 'deptEn'
           | 'number' | 'mobile' | 'phone' | 'ext' | 'email' | 'photo'      // photo: the name of a picture

type Office = {
  officeAr?, officeEn?, addressAr?, addressEn?, web?, officePhone?: string
  logo?: string                                  // the name of a picture
  home?: Country                                 // how 0522000967 is read
  pictureFolder?: string                         // public https address for the pictures in signatures, if there is one
}

type Settings = {                                // what the office has chosen. START is the first second of the page.
  colour: string; second?: string                // of the company, #rrggbb
  plate?: boolean                                // the logo stands on a white plate wherever the ground is coloured
  nameInLogo?: boolean                           // the logo shows the name already, so it is not written beside it
  signature:   { look, version? }                // version left out: it follows from the list
  card:        { look, version?, exact?, format?: Format, code?: QrCode }   // exact: for a card printer in the office
  greeting:    { look, version?, shape: Shape, day?: Occasion, dates?, dayColours?, letters?: Letters }
  certificate: { look, version?, kind: 'thanks' | 'attended' | 'finished', facts: { ar: Facts, en: Facts },
                 date?: Day, signer?: id, people: ids[], letters? }  // signer left out: the general manager. '': nobody
  texts:   Record<string, Phrases>               // own words: 'card', 'greeting.ramadan', 'certificate.thanks'
  changes: Record<string, Record<partId, Change>>// by hand: 'signature.weave', 'card.weave.front', 'greeting.scene', 'certificate.axis'
}
type Shape = 'square' | 'chat' | 'upright'       // the one for a chat is only made when it is chosen
type Letters = 'hand' | 'kufi'                   // left out: the usual ones
type Format = 'upright' | 'wide'                 // left out: the one for which the look was drawn
type QrCode = 'web' | 'contact'                  // on the back of the card. Left out: none
type Change = { dx?, dy?, scale?: number; color?: Colour; hidden?: boolean; corners?: number
                oneLine?: boolean }              // true: "Smaller letters". Left out or false: "Two lines", as at the start

// The saved file. sample: some of our invented people are still in it.
type Project = { people: Person[]; office: Office; settings: Settings; given?: Given; sample?: true }
// What went out last, piece by piece
type Given = Partial<Record<'signature' | 'card' | 'greeting', { day: Day; people: Person[]; look: number }>>

type Pictures = Map<string, Loaded>              // photos and logo, by name
type Loaded = { image; w; h; file: Blob; middle?: { x, y }; zoom?: number; pale?: boolean; logo?: Logo; inks? }

type Problem = { code: Code; person?: id; field; sure: boolean; others?: ids[]; value?; fix?; … }   // chapter 9

type Page = { kind; unit: 'px' | 'mm'; w; h; bleed; items: Item[] }                                 // back to front
type Item = text | shape | drawing | image | code                                                   // each with id and box
type Job  = { people; office; designs: Design[]; pictures; kit: Kit; language: 'ar' | 'en'
              progress?: (step: Step) => void; signal?: AbortSignal }
```

- Changes are **relative** and lie beside the look: `scale: 1.2` means a fifth larger than designed. So a better version of a look still takes the changes of last year, and "Reset this part" only deletes an entry.
- One change holds for everybody. There is no different design for one person.
- All shapes of a greeting share their changes. Both sides of a card have their own, and so have its two formats: `card.weave.front` is the page of the format for which the look was drawn, `card.weave.wide.front` that of the other one.
- Days are text such as `2027-02-08`, the way a date field gives them. A `Date` slips to the day before in some time zones.
- A look that no longer exists becomes the first one of its kind. A colour that is none becomes the calm blue `#1c50a8`.

## 3. What the screens call

All of it comes from `src/lib/index.ts`, with its types. What is not there may change at any time.

### 3.1 A list comes in

| Call | Result |
| --- | --- |
| `openList(bytes: Uint8Array): Promise<List>` | An .xlsx, CSV or text file. What it is follows from its first bytes, never from its name. `List = { kind: 'excel' \| 'text', encoding?, sheets, other? }`. `other`: the same file read in another way, only in real doubt: show both and ask "Which one can you read?". Throws a `ListError`. |
| `openText(text: string): List` | The same for pasted text: tabs, commas, semicolons, columns made of spaces, one column of names, names in one line (`Huda Al-Warraq, Sara Khan`), or people out of a message (`Huda 0522000967`) or the "To" line of a mail (`Huda <huda@example.com>; …`). |
| `mainSheet({ sheets }): Promise<{ sheet, table, reading }>` | The sheet that was open when the file was saved, if it has at least half as many names as the fullest one; else the sheet with the most names. Its rows and what its columns are. Throws `no-names`. |
| `table.hiddenRows`, `sheet.read(true)` | Rows that a filter in Excel hides are left out and counted. Tell the person (`hiddenRows(n)`) and offer them (`INCLUDE_HIDDEN`): `sheet.read(true)` takes them in. |
| `table.mended` | In how many cells letters were put right that another program had garbled: `Ù‡Ø¯Ù‰` and `ظ‡ط¯ظ‰` are both هدى. Tell the person that, too (`mendedIn(n)`). What cannot be put right for certain is never guessed: the name gets the circle `name.lost`. |
| `readColumns(rows): Reading` | `{ firstRow, columns: [{ use, heading, because: 'heading' \| 'content' \| 'nothing', examples }] }`. To correct a column, change its `use`. `because: 'content'` means: ask "Is this right?". `private` columns are never taken in. A heading that only says "number" («الرقم», "No.", "#") is decided by its cells: staff number, mobile number, or 1, 2, 3, which is left out. |
| `takePeople(rows, reading): { people, leftOut }` | The people, and the rows that are none: `{ row, why }`, in words by `LEFT_OUT[why]`. The number in front of a name ("1. Huda") and what a mail program writes around an address (`Huda <huda@example.com>`) are not taken in. |
| `rowsOf(people, headings): string[][]` | The list as rows, for `writeXlsx`. |
| `matchPhotos(fileNames, people): { found: Map<id, fileName>, unsure: string[] }` | A whole folder of photos, matched by the file name that the list gives, the staff number, the name in both languages, or the first part of the e-mail address. Of two photos for one person the one that the list names is taken, else the shorter name. The other one is `unsure`, like every file that fits nobody or more than one person. Days, times and counters that WhatsApp or a screenshot writes into a name are no staff numbers. |
| `homeOf(numbers: string[]): Country` | The country that most mobile numbers belong to. The person must be able to change it: 05x and seven digits is a mobile number in Saudi Arabia and in the Emirates. |
| `readPhone(typed, home = 'SA', sample = false): Phone` | `{ state: 'empty' \| 'fine' \| 'example' \| 'short' \| 'long' \| 'damaged' \| 'unsure', by, show, dial?, country?, kind?, digits? }`. `digits: [8, 9]` is "8 of 9 digits". A number like +966 00 123 4567 is an `'example'`: nobody has it. With `sample` it is `'fine'`. |
| `takeOver(people, before): Person[]` | A new list over an old one. Whoever is found again by staff number, e-mail or name keeps id, photo, languages, short name and what was called right. |
| `tidyCount(people, home?): number` | How many phone numbers are now written in one way. In words: `tidied(n)`. |
| `webFrom(people): string \| undefined` | The web address of the office, as the e-mail addresses say it. |
| `languageOf(people): Version` | The languages that the list can be made in. |
| `find(people, words): Person[]` | Search in names, job titles, staff number, mobile number and e-mail. احمد finds أحمد. |
| `newId(people): string` | The `id` for somebody who is added. Nobody ever had it, not even somebody who has left: ticks for certificates and what went out last remember people by it. |
| `nextNumber(people): string` | The next free staff number, written like the others: `0131`, `HR-08`, or empty. |
| `byName(people, lang): Person[]` | In the order of the alphabet, without looking at titles such as «م.» or "Dr.". |
| `tidyName(name): string` | "AL-WARRAQ, HUDA" becomes "Huda Al-Warraq". It is only offered (`name.en.form`), never done alone. |
| `shortName(name): string` | First name and family name: «محمد بن عبدالله السرحان» becomes «محمد السرحان», "Eng. Abdul Rahman Mohammed Al Shehri" becomes "Eng. Abdul Rahman Al Shehri". A proposal for `person.short`, never done alone. |
| `latinDigits(text): string` | The digits ٠١٢٣ and ۰۱۲۳ as 0123, before a field reads a number. |
| `nameOf(person, first = 'ar')`, `firstNameOf(person, first = 'ar')` | "Huda Al-Warraq", "Huda". The other language when one is missing. |
| `detailsOf(person, office = {}): Details` | What is printed: numbers written in one way, first name, rest of the name, first letters. |
| `SAMPLE_OFFICE`, `SAMPLE_PEOPLE`, `SAMPLE_FIRST`, `samplePictures(): Promise<Pictures>` | What the tool opens with: Ghaima Shades, two invented people with one mistake and with `sample: true`, who of them is shown first, two drawn portraits and a drawn logo. |

A file may have 30 MB, unpack to 80 MB and hold 5,000 parts. A sheet may have 10,000 rows and 20 million letters. More is refused with a reason and never cut off. Columns after the 200th are left out, and a cell ends after 300 letters.

### 3.2 What a careful colleague would say

| Call | Result |
| --- | --- |
| `checkPeople(people, { shown, home?, sample?, hasPicture?, pages? }): Problem[]` | All remarks, each one once, in the order of the list. `sample`: true only while our own sample is open (`project.sample`), because its numbers are examples. `shown`: `fieldsIn(designs)`, because only what is printed is checked. `pages(person)`: the finished pages of a person, which show what does not fit. They are the slow part, so keep them in a `WeakMap`. |
| `checkPage(page, personId?): Problem[]` | One page alone, for example while a part is being moved. |
| `checkLogo(loaded): Problem[]` | "This logo could not be taken off its background." |
| `countOf(problems): { fix, ask }` | For the button at the head of the list: "6 to fix", and when that is done, "2 questions". Every cause counts once, and one mistake in most of the list is one. Questions about the whole list are not counted; they stand above it as lines. |
| `linesOf(problems, people): Line[]` | The lines above the list, in the order in which they are said: a certain mistake in most of the list with its `head`, no English names, no Arabic names, photos, long names, a shared number or address, example numbers, gaps that some have, names in capitals. `{ problem, head?, text, act?, other? }`: every line can be settled by one of its two buttons. |
| `Act = { does, label }` | What the button of such a line does. `again`, `language`, `photos`: the screen where the list is pasted, the languages are chosen, photos are added. `shorten`, `tidy`, `keep`: the three calls of the next two rows, each with `line.problem`. |
| `shortenAll(people, problem)`, `tidyAll(people, problem): Person[]` | "Use first and last name" and "Write them like Huda Al-Warraq", for everybody whom the line is about. |
| `accept(people, problem): Person[]` | "It is right as it is", "Both are right", "Two lines": remembered with the value that stands there now. Another value is checked again. |
| `withoutSecond(people, problem): Person[]` | "Remove the second one": of two rows for one person the lower one goes. |
| `sentence(problem, people = []): Said` | `{ label, reason, help?, take?, keep?, drop? }`, each in both languages. `label` stands beside the circle. The rest are buttons: `take` takes over `problem.fix`, `keep` leaves it as it is (`accept`), `drop` removes the second row (`withoutSecond`). |
| `question(problem, person): { ar, en } \| undefined` | "Copy a question for Khalid". Nothing for remarks that the office has to settle itself. |
| `toFix(problems): Problem[]` | What `countOf` counts, one of every cause. |
| `nextToFix(problems, people, afterId?): Problem \| undefined` | Where that button jumps to: the next one below this person, then again from the top. Questions wait until nothing certain is left. |
| `circleOn(page, problem): partId \| undefined` | The part that the circle goes around. With `frameOf` it becomes a box. |

`sure: true` is a red circle. `sure: false` is only a question. Nothing is ever changed by itself.

A long name has three answers: two lines (`accept`), smaller letters (`person.smaller = true`), or another way to write it on the card (`person.short`, with `shortName` as a proposal).

### 3.3 The looks and the choices of the office

| Call | Result |
| --- | --- |
| `LOOKS: { signature, card, greeting, certificate }` | Lists of `{ id, name: { ar, en }, pages: Look[] }`, in the order in which they are offered. A card also has the pages of the other format, `wide` or `upright`. |
| `START: Settings` | How the page looks in its first second. |
| `designsOf(settings, office, people, from = today()): Design[]` | Everything that is made for an office: signature, card front, card back, greeting square, greeting upright, certificate. When the office has chosen the greeting for a chat, it stands between the other two. |
| `occasionOf(settings, from = today()): Coming` | `{ day, date, inDays, expected }`: the chosen occasion, or the next one. |
| `changeParts(settings, design, ids, change?): Settings` | One change that holds for everybody. Without a change these parts are as designed again. |
| `changeOf(settings, design, id): Change \| undefined` | What was changed by hand on this part. |
| `changeWords(settings, kind, words: Phrases, from?): Settings` | Own words for the greeting of this occasion, the back of the card or this certificate. An empty text brings the usual words back. |
| `dress(look, { colour, second?, version?, changes?, day?, dayColours?, usual?, texts?, letters?, code?, hideMobile?, plate?, only? }): Design` | One look with choices in it. `designsOf` does it for all; use this for a small preview of another look. |
| `forPerson(design, person): Design` | The design for somebody who wants smaller letters. `pagesOf` does it by itself. |
| `fieldsIn(designs): Field[]` | The details that these designs print. |
| `palette(colour, second?): Palette`, `contrast(a, b): number`, `mix(a, b, share): string` | 19 colours that can be read together, the contrast of two colours (4.5 is enough for small text), and a colour between two others. |
| `occasionsFrom(day, set?): Coming[]` | All five occasions, the next one first. `set`: dates that the office put in by hand. |
| `offeredUntil({ day, date }): Day` | The last day on which a greeting is offered to the colleagues. |
| `today(now?): Day` | The day on the calendar at the wall of the person. |
| `written(day, lang, how?: 'short' \| 'both'): string` | A date in words: "8 February 2027" / «8 فبراير 2027». `'short'`: without the year. `'both'`: in Arabic with the Umm al-Qura calendar too. |
| `DAYS`, `greetingWords(day, second = false): Phrases` | Name, colours and two sets of words for each occasion. |
| `certificateWords(kind, { ar, en }): Phrases`, `hours(n, lang, after = false): string` | The three sentences of a certificate, and "3 hours" with the right Arabic form. |
| `ticked(people, settings): Person[]` | Who gets a certificate. `settings.certificate.people` may still hold somebody who has left the list, so count these. |
| `signerOf(people, settings): Person \| undefined` | Who signs the certificates: the chosen person, or the general manager as long as nobody has chosen. |
| `missingFact(settings): 'course' \| undefined` | What nobody has typed yet although this kind of certificate cannot do without it. One language is enough: then the name of the course stands in both sentences. |

### 3.4 On the screen

| Call | Result |
| --- | --- |
| `loadFonts(letters?): Promise<void>` | Before anything is measured. `'hand'` or `'kufi'`: with these letters, too. |
| `browserKit(pictures): Kit` | The ruler for `layout()`. Make a new one after fonts or pictures have been loaded. |
| `loadPicture(file, ours = false): Promise<Loaded>` | Turns, shrinks (1,000 pixels) and saves a picture anew, so the place where a photo was taken disappears. Throws `TROUBLE.photo` when it is no picture. An SVG is taken only from a file that says so. `ours`: it comes out of a project file. |
| `loadLogo(file, ours = false): Promise<Loaded & { logo }>` | The logo without its white box and its margin. `logo.colours`: up to three colours, the first one for `settings.colour`, the second for `settings.second`. `logo.ground`: `clear`, `box`, `tile` or `busy`. |
| `detailsFor(person, design, office): Details` | What one page says about a person: the short name on a card and a greeting, and nobody on the back of a card, unless the code there holds a contact. |
| `pagesOf(person, { designs, office, kit }): { design, page }[]` | All pages of one person. |
| `layout(design, details, kit): Page` | One page alone. `layout(forPerson(design, person), detailsFor(person, design, office), kit)` is one page of `pagesOf`. |
| `draw(page, pictures, { scale?, dpi?, bleed? }): HTMLCanvasElement` | The preview. Use `scale: devicePixelRatio * zoom`. Without `bleed` a card has the 3 mm around it that a print shop cuts away; `bleed: 0` shows it as it will look after that. |
| `pngOf(page, pictures, drawing?): Promise<Uint8Array>` | "Save this picture". For a card and a certificate with `{ dpi: PRINT_DPI[kind], bleed: 0 }`, the size it really has. |
| `copy({ html, text }): boolean` | Puts exactly our HTML on the clipboard. Only inside a click. |
| `save(data, name): void` | The download. |
| `pause(): Promise<void>` | Lets the page answer between two pieces of long work, also in a hidden window. The files do it by themselves. `checkPeople()` with all pages does not: lay the pages out in steps, remember them, and call it once. |

Show the code of a mail in an `iframe` with `srcdoc` and `sandbox`, never in the page itself.

**Your name, woven.** Every name becomes its own band, inspired by Sadu weaving. These calls give the band alone, as a `Page` for `draw` and `pngOf`:

| Call | Result |
| --- | --- |
| `ribbon(person, w, h, colours): Page` | The band of a colleague, for a row of the list or a button. The same threads as on the card. |
| `wovenName(typed, w, h, colours): Page` | The band of whatever somebody types. A name without any letter that has a sign gives a page without one. |
| `bandToSave(typed, colours): Page` | "Save this band": 2,400 × 300 pixels with a light margin, for a door sign, a slide or a profile page. |
| `letterSigns(colours): { letter, page }[]` | Every Arabic letter with its sign, 68 × 68 pixels, for the page that explains the pattern. |
| `letters(name): string[]` | The letters that the band of this name is made of, in their order. |

**The poster of the team:**

| Call | Result |
| --- | --- |
| `posterPages(job): Page[]`, `posterPdf(job): Promise<Blob>` | One woven row for each colleague. On A3 up to 47 people, on A2 up to 75, on A1 up to 114, then on more sheets of A1: a name can always be read. In the colours and with the logo of the office. |
| `POSTER_FROM = 3` | So many people make a team. Offer no poster to fewer. |
| `teamSheets(people): { paper, looks }`, `teamCloth(people, w = 297, tallest = 420): Look` | What the poster is made of: its sheets as looks, and one sheet in a size of its own. Dress it and lay it out with `detailsOf({ id: '' }, office)`. |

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
| `photoMoved(photo, imageItem, dx, dy): { x, y }` | Dragging a photo inside its frame: the new `middle`, for this person only. `zoom` is a number from 1 to 3 beside it. `imageItem.full` is the whole photo, `imageItem.crop` the part of it that is seen. |
| `partsIn(design): { ids, hidden }[]` | The parts that can be switched off, both languages of a detail as one: for the ticks. |

A colour picked by hand that cannot be read where it stands becomes a little darker or lighter. Then the text item has `wish`, the colour that was picked, and the panel says `ADJUSTED`. In the same way a logo in one colour and the sign of a day stay in sight, and the quiet lines behind the words stay quiet. The three `colours` of the panel are shown the way each of them will look on this page.

### 3.6 What goes out

| Call | Result |
| --- | --- |
| `packageZip(job, contents, begins?): Promise<Blob>` | "Download for all": one ZIP with a folder for everyone who receives something: the colleagues, the print shop, a chat, each person, whoever gets a certificate, and the office itself for next time. The folders are numbered when the file is made, so no number is missing. `begins(entry)` is called when the next entry begins. |
| `Contents` | What is ticked: `page?: { parts, … the options of everyonePage }`, `cards?: { exact?, only? }`, `poster?`, `greetings?: { shape?, only? }`, `folders?: { only? }`, `certificates?`, `project?: () => Promise<Blob>`, `contacts?`, `list?`. `only`: these people, for example `newSince(…).card`. |
| `piecesIn(contents): Piece[]` | Which pieces go out with it, for `givenNow`. The staff page brings signature and greeting, a folder all three. |
| `sizesOf(job, contents): Promise<{ [entry]: number }>` | About how many bytes each entry will have. Three pieces are really made for it. |
| `packageName(office, language, day = today()): string` | "Ghaima Shades 2026-12-24", and "Staff list 2026-12-24" as long as the office has no name. |
| `everyonePage(job, parts, { colour, second?, mobiles = false, ask?, until?, fonts?, shape? }): Promise<Blob>` | One HTML file for the whole office, about 0.3 MB, and more with the fonts in it. Everyone finds their name, types their own mobile number, copies the signature and saves the greeting, also with a name that is not on the list. Without photos and staff numbers. `parts`: the script, the style and the licences of that page, made by `everyoneParts()` in `tools/build.mjs`. `ask`: the e-mail address for questions. `until`: see `offeredUntil`. `shape`: the greeting that is shown first. |
| `phonesLeftOut(people, office): Person[]`, `leadsToPhotos(job): boolean` | What the office has to know about that page: whose office phone stays out together with the mobile numbers, because it may be one, and whether it holds the web addresses of the photos. |
| `folderFiles(job)`, `foldersZip(job): Promise<Blob>` | A folder for each person: signature (.htm for classic Outlook, and .txt), card, greetings, certificate, contact. File by file, for a page that writes into a folder of the computer, or all in one ZIP. With one person in `job.people` it is "Download for this person only". |
| `cardsZip(job): Promise<Blob>` | All cards as pictures in their exact size: every front, named after the person, and the back once, because it is the same for everybody. With contacts in the code each person has an own one. |
| `greetingFiles(job, shape?)`, `greetingsZip(job, shape?): Promise<Blob>` | "Save all 30": the greetings, named after the people and the occasion, one file after the other or as one ZIP. With one person in `job.people` the first file is "Save this picture". |
| `printPdf(job, kind: 'card' \| 'certificate' = 'card', withBleed = kind === 'card'): Promise<Blob>` | One PDF, front and back in turn. A back that is the same for all is in it only once as a picture; with contacts in the code there are as many as people, and the file is about twice as large. With 3 mm on every side for a print shop, without for a card printer in the office. |
| `pagePdf(page \| pages, pictures, title, withBleed = false): Promise<Blob>` | "Save this card", "Save as PDF". |
| `signaturesOf(job, where: 'web' \| 'beside' \| 'none'): Promise<Signatures>` | `.of(person)` gives `{ html, text, length: 'fine' \| 'long' \| 'too long' }`. From 8,000 characters it is long, above 10,000 Gmail refuses it. `where`: the pictures of the signature lie in the public folder, beside the file, or stay out. |
| `webPicturesZip(job): Promise<Blob>`, `isWebFolder(address): boolean` | The pictures of the signatures for a public folder of the office, and a check of the typed address. |
| `messageFor(person, signature, language): { subject, html, text }` | "Copy a message for Huda": a few lines, a rule, and below it the signature. |
| `messageForAll(day?, signature = true): { ar, en }` | The message for the whole office, with a place for the link. `signature: false` when only the greeting is new. |
| `contactsFile({ people, office, language }): string` | The whole office for a phone book (.vcf). |
| `calendarOf(coming, lang): string` | The occasions for a calendar (.ics), each with a reminder one week before. |
| `writeXlsx(rows, { sheet = 'Staff', rtl = false }): Promise<Uint8Array>` | The corrected list as an Excel file. Every cell is text, so nothing can become a formula. |
| `saveProject(project, pictures): Promise<Blob>`, `openProject(bytes): Promise<{ project, pictures }>`, `isProject(bytes): boolean` | The file "for next time" (`.zumala`): a ZIP with readable JSON and the pictures. After opening, send each picture through `loadPicture(file, true)` or `loadLogo(file, true)` and put `middle` and `zoom` back. |
| `LONGEST_DETAIL`, `LONGEST_WORDS` | How many letters of a detail and of own words are saved: 300 and 1,000. A field on the screen takes no more. |
| `givenNow({ people, office, designs }, pieces, given?, day?): Given` | What to remember after a download. Pieces that did not go out keep what was remembered. |
| `givenTo(people, given): Given \| undefined` | The same without those who have left the list. What is saved goes through it. |
| `newSince({ people, office, designs }, given): Record<Piece, ids[]>` | Who needs which piece again: everyone after another look, logo or occasion, else only those for whom something changed that stands on this piece. |
| `changedSince(people, then): { person, what }[]`, `lookMarks(designs, office)` | Who is new or changed, for example since `given.card.people`; in words `changedIn(what)`. One mark for the look of each piece. |
| `PRINT_DPI` | 600 for cards, 300 for certificates, 200 for posters. A poster on A1 is a little coarser, because no iPhone can draw more points. |
| `fileName(text, rest = ''): string` | A name that every system accepts, with at most 120 letters. `rest`, such as ", Eid al-Adha - square", is never cut away. |

`progress(step)` gets `{ what, done, all, share }`: `making(step)` says "Staff card 18 of 30", `share` moves the bar. `signal` is for "Stop"; it leaves nothing behind.

**Pictures in signatures.** Mail programs show no pictures that are packed into the signature. The looks are finished without any picture. Whoever wants a logo has two ways: the office puts `webPicturesZip` into a public https folder and types its address, or each colleague inserts the logo by hand.

### 3.7 Words

Every sentence of the library stands once, in `say.ts`, in Arabic and in English, and `words.ts` has all printed words. Besides those named above: `TROUBLE[why](file)` for eleven files that cannot be used, `FIELD_NAMES`, `FILE_NAMES` (the names of files and folders), `PROGRAMS` (where a signature goes in Outlook, Gmail, Apple Mail and on a phone; `<b>` is the name of a menu there), `inDays(n)`, `nextOccasion(coming)`, `MOON`, `whiteOn(contrast)`, `colleagues(n)`, `namesFound(n)`, `noName(words)`.

Arabic numbers follow the grammar: موظف واحد، موظفان، 3 موظفين، 11 موظفًا، 100 موظف، 103 موظفين.

### 3.8 The types

`index.ts` exports them all. Those that chapter 2 does not show:

| Type | What it is |
| --- | --- |
| `Lang`, `Dir`, `Both` | `'ar' \| 'en'`, `'rtl' \| 'ltr'`, a text in both languages: `{ ar, en }` |
| `Sheet`, `Table` | `{ name, hidden, front?, read(withHidden?): Promise<Table> }`, `{ rows: string[][], hiddenRows, mended }` |
| `Reading`, `Column`, `Use` | What `readColumns` found. `Use`: a `Field`, `name`, `title` or `dept` (the letters decide about the language), `first`, `father`, `grandfather`, `family` (put together to one name; a column "Name" beside "Surname" counts as `first`), `skip`, `private`. |
| `Taken`, `LeftOut`, `Matched`, `Changed` | The results of `takePeople`, `matchPhotos` and `changedSince`. `LeftOut.why`: `no-name`, `total`, `heading-again`, `no-person` (a line that stands alone, such as the name of a department). |
| `ListTrouble` | Why a file cannot be used: `old-excel`, `locked`, `broken`, `big`, `empty`, `not-a-list`, `no-names`, `photo`, `logo`, `not-saved-here`, `newer`. |
| `Detail`, `Details`, `OfficeField` | Everything that a look can print: `FIELDS` (12, of the person), `OFFICE_FIELDS` (7, of the office), and `first`, `rest`, `initial`, `mark` with `Ar` or `En`. |
| `Scope`, `Code` | What `checkPeople` needs to know, and the 34 codes of chapter 9. |
| `Kind`, `Part`, `Look`, `Layer`, `Words`, `Phrase`, `Phrases` | How a look is written, chapter 6. `Phrases`: `greeting`, `wish`, `found`, `please`, `heading`, `before`, `after`, `signer`, `signerTitle`, each with `Ar` or `En`. |
| `Offered`, `Choices`, `Offering`, `Certificate` | A look with its pages, what `dress` takes, the four kinds that have settings, the three kinds of certificates. |
| `Role`, `Colour`, `Palette` | The name of one of the 19 colours, that or a hex value, and the whole set. |
| `Picture`, `DrawOptions` | What `kit.picture(name)` answers: `{ w, h, middle?, zoom?, pale? }`. How `draw` draws: `{ scale?, dpi?, bleed? }`. |
| `Changes`, `Signature` | `{ [partId]: Change }`. One signature: `{ html, text, length }`. |
| `EveryoneOptions`, `EveryoneParts`, `Font` | For the page for everyone. `Font = { family, weight, range?, data }`: WOFF2, `weight` is `'700'` or `'400 900'`, `range` says which letters come from this file, as in `unicode-range`. |
| `Entry`, `SavedPicture`, `Where` | One thing in the ZIP: a key of `Contents`. A picture in a saved file: `{ file, middle?, zoom? }`. Where the pictures of a signature lie. |

## 4. From each thing on the screens to its call

| On the screens | Call |
| --- | --- |
| The next occasion, "8 February, in 46 days", "expected" | `occasionOf`, `occasionsFrom`, `written(date, lang, 'short')`, `inDays`, `nextOccasion`, `MOON` |
| Another occasion, or a date set by hand | `settings.greeting.day`, `.dates` |
| The woven band above the pieces and in a row of the list | `ribbon` |
| "Type your name", every letter with its sign, "Save this band" | `wovenName`, `letters`, `letterSigns`, `bandToSave` |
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
| Letters: usual, handwritten, Kufi | `settings.greeting.letters`, `settings.certificate.letters`, first `loadFonts(letters)` |
| Kind of certificate, reason, date, who gets one | `settings.certificate` |
| "12 chosen", "Signed by", the name of the course that is missing | `ticked`, `signerOf`, `missingFact` |
| "6 to fix", the next one, the circle | `countOf`, `nextToFix`, `circleOn` |
| The lines above the list and their buttons | `linesOf`; `shortenAll`, `tidyAll`, `accept` |
| The words beside a circle and its buttons | `sentence`: `take` puts in `problem.fix`, `keep` is `accept`, `drop` is `withoutSecond` |
| "Copy a question for Khalid" | `question` |
| Languages of a piece, "Different for Huda" | `settings[kind].version`, `person.version` |
| "5,502 characters. Gmail stops at 10,000." | `signature.html.length`, `signature.length` |
| Search, "Add a person", the next number | `find`, `newId`, `nextNumber` |
| A new list over an own list, "11 phone numbers were tidied" | `takeOver`, `tidyCount`, `tidied` |
| "Which one can you read?" | `list.other` |
| "7 rows are hidden in Excel", "Names were put right" | `table.hiddenRows`, `sheet.read(true)`, `table.mended`; `hiddenRows`, `mendedIn` |
| A file that cannot be read | `ListError.trouble`, `TROUBLE` |
| "Ready to hand out": ticks, sizes, progress, stop | `packageZip`, `sizesOf`, `packageName`, `making`, `job.signal` |
| A print shop, or our own card printer | `settings.card.exact`, `contents.cards.exact`, `printPdf(job, 'card', false)`, `cardsZip` |
| "Only what is new since the last download" | `newSince`, `changedSince`, `changedIn`, and `only` in `Contents`; after it `givenNow` with `piecesIn(contents)` |
| The poster of the team | `posterPages`, `posterPdf`, `POSTER_FROM` |
| The page for colleagues without mobile numbers | `everyonePage`; `mobiles` is false unless somebody wants them in it |
| The greeting disappears from that page after the day | `offeredUntil`, option `until` |
| One message for all, one for each person | `messageForAll`, `messageFor`, `copy` |
| The occasions in a calendar | `calendarOf(occasionsFrom(today()), lang)` |
| "Download for this person only" | `foldersZip({ ...job, people: [person] })` |

## 5. The looks

| Kind | Looks | Size |
| --- | --- | --- |
| Signature | Weave (الحياكة), Axis (المحور), Letter (الحرف), Awning (المظلة), Lines (الخطوط), Band (الشريط), Quiet (الهادئ) | 440 px wide |
| Staff card, front and back | the same seven | 53.98 × 85.6 mm, and each of them lying down too. Axis was drawn wide, the other six upright |
| Greeting | Cloth (النسيج), Drawing (الرسمة), Scene (المشهد), Words (الكلمات) | 1080 × 1080, 1080 × 1350 (for a chat) and 1080 × 1920 px, for five occasions |
| Certificate | Weave, Axis, Awning, Lines, Band, Quiet | A4 landscape |
| Poster of the team | one | A3, A2 or A1, as high as the team needs |

"Your name, woven": every name becomes its own band, inspired by Sadu weaving, on every piece of the first three looks. The other four are for an office that wants no band. It is not a copy of any piece, and public texts should say it that way. The back of a card names nobody, so one back serves all. Only when its code holds a contact does each card have its own.

These parts are in each look and can be switched off. The ones in brackets are switched off at the start:

| Look | Parts |
| --- | --- |
| Signature Weave | strip, name, title, office, rule, mobile, phone, email (logo, photo, officePhone, web, address) |
| Signature Axis | axis, name, title, office, email, mobile, phone; with two languages also web and officePhone (logo, photo, address) |
| Signature Letter | plate, tile, initial, name, title, office, mobile, phone, email (logo, photo, officePhone, web, address) |
| Signatures Awning, Lines, Band, Quiet | roof (not in Quiet), name, title, office, mobile, phone, email (logo, photo, officePhone, web, address) |
| Card fronts | photo, name, first, rest, title, logo, office, number; Weave: edge, band; Axis: lines, edge, band, axis; Letter: initial; the other four: letterGround, initial, rule, numberWord, and at the head roof, hem, lines or edge |
| Card backs | found, please, office, address, officePhone, and code when the office has chosen one; Weave: cloth, rule; Axis: lines, logo, nameplate, axis; Letter: logo, cloth, mark; the other four: logo, nameplate, web, and at the foot roof, hem, lines, cloth, or edge and rule |
| Greetings | greeting, name, title, office, logo (photo); Cloth: band, rule, wish; Drawing: picture, wish; Scene: scene, wish; Words: sign; upright: band |
| Certificates | edge, logo, office, heading, before, name, after, rule, signer, signerTitle; Weave, Axis: band; Axis, Lines: lines; Awning, Lines, Band: roof; Awning: hem |

A signature is as high as its rows. A usual one has about 5,000 characters. All rows, a logo and a very long name together reach a little more than 10,000, and then `signature.long` says so.

## 6. How a look is written

A look is a list of layers, back to front. It is only data: `src/lib/parts.ts` has short names for writing it, and `test/lib/examples/look.ts` is a complete small look with comments. This is the Arabic name on the card Letter:

```ts
text('nameAr', 'both', [4.5, 51, 44.98, 9.6], ['$nameAr'], 'name', 6, 'onBrand', mid)
//   part      when    box: x, y, w, h         words        face    size colour    in the middle of its box
```

| Layer | Has |
| --- | --- |
| every layer | `id` (layers with one id are one part for the person), `box`, `when`, `hidden`, `stack` |
| `text` | `words`, `face`, `size`, `color`, `align` start, center, end, `stand` top, middle, bottom, `min`, `oneLine`, `grows`, `sky`, `link`, `spacing` |
| `shape` | `fill`, `to` (fades into this colour), `radius`, `stretch`, `rim` |
| `picture` | `from` photo or logo, `radius`, `stretch`, `rim`, `whole` start, center, end (never cropped), `ink` (in one colour) |
| `drawing` | `draw` band, cloth, scene, picture, sign, strip or lines, `of` (the name it is made from), `colors`, `turn`, `sides`, `cap`, `radius` |
| `outline` | a drawing of its own: `view`, `marks` with M, L, C and Z only, `opacity`, `radius` |
| `code` | a QR code: `holds` 'contact' or words, `color`, `rim` |

- **`when`** holds words that must all be true: `both`, `ar`, `en` are the languages of the page, `photo`, `logo`, `mobile` and every other detail mean "there is one", `!photo` means "there is none". On the back of a card `code`, `codeWeb` and `codeContact` ask in the same way for the QR code. One list of layers serves every case. Missing details leave no gap.
- **`rim`** is an area behind a part that reaches out of it on every side, such as the white frame of a photo or the white plate of a code. It belongs to the part, so it follows every change by hand.
- **A staff number that is switched off** counts as none, so the words beside it go too.
- **Sizes** are English sizes. Arabic takes its own from the type table, on the same first baseline. Signatures and greetings are in px, cards and certificates in mm. Backgrounds of cards begin at -3 and end 3 mm outside.
- **Colours** are names from the palette (`brand`, `ink`, `spark` …) or a hex value.
- **`sky: 'scene'` or `'picture'`**: these words stand in the free part of the drawing of the day. It is somewhere else every day, so the drawing says where (`lift`, `drop` and `roomAt` in `scene.ts`, `SPOT` in `picture.ts`).
- **`align: 'start'`** is the side where the language of this text begins. The field decides about it (`titleAr` begins at the right), the letters in it decide about their own order.
- **A text that is too long** takes the lines that fit into its box and gets smaller only as much as it must. `min` is the smallest share of the size that still looks right (0.6 when it is left out). Nothing gets smaller than 1.6 mm on paper or 8 px, and nothing is ever cut: what still does not fit has `fit: 'too long'`, which is a remark. `oneLine: true`: down to 66 % rather smaller than broken; a number is another share.
- **A name on a card or a greeting** has a size that is easy to read: 2.6 mm and 22 px in English, 14 % more in Arabic. Down to that size it may shrink, in one line as long as the letters stay clearly larger, then on two lines, or on three where there is room. Below it `fit` is `too long`.
- **A line never ends with «بن» or "bin"** when smaller letters can help, and «عبد» never leaves the word after it.
- **`stack`**: lines that close up when one is missing. `stacks: { who: 'middle' }` says where the stack stays. A text with `grows` takes only the height that it needs, and the rest of the stack comes up below it.
- **In a signature** a long text pushes everything below it down. A signature must fall apart into straight rows and columns: no layer on top of another, except areas of colour behind everything. `parts.overlap` names two that are in the way. A thin line between two parts goes when nothing is left below it.
- **The back of a card** names the office and nobody else, so its languages follow the names of the office. It asks for its return only in a language in which there is one.
- **After a new look**: put it into `looks.ts`, renew the list of places with `PLACES=write node --test test/lib/looks.test.ts`, look at the difference in `test/lib/places.txt`, which also has a checksum for every drawing, and run `npm run agree` and `npm run names`.

- **A QR code** stands black on white, with four empty squares around it, and its squares are whole dots of a printer. It can be read when 15 % of it are damaged. When a long contact would make its squares finer than 0.33 mm, it takes the form that stands 7 % and has larger ones. In its place of 26.1 mm that is enough for about 420 bytes, and an Arabic letter takes two of them. What is still too fine is said: `code.small`.

Letter spacing, fading grounds and own outlines are not used by the looks of the tool. The example look uses them, and they are tested.

## 7. Type and fonts

**The names of the font families stand in one place: the first lines of `src/lib/type.ts`.** For another set change these five lines, then compare the numbers in the table below them.

| Face | Family and weight | Arabic size for an English size of 1 | Line step, Arabic / English | Middle of the ink above the baseline |
| --- | --- | --- | --- | --- |
| `text` | Readex Pro 400 | 1.08 | 1.60 / 1.40 | 0.27 / 0.32 |
| `strong` | Readex Pro 600 | 1.08 | 1.60 / 1.35 | 0.27 / 0.33 |
| `name` | Alyamama 700 | 1.14 | 1.38 / 1.14 | 0.24 / 0.30 |
| `big` | Alyamama 800 | 1.14 | 1.34 / 1.08 | 0.25 / 0.30 |
| `poster` | Alyamama 900 | 1.14 | 1.20 / 0.98 | 0.26 / 0.30 |
| `hand` | Aref Ruqaa 700, English Alyamama 900 | 1.26 | 1.20 from the real ink / 0.98 | 0.33 / 0.30 |
| `kufi` | Reem Kufi 700, in both languages | 1.06 | 1.24 / 1.00 | 0.26 / 0.34 |
| `mail`, `mailStrong` | Tahoma, then Arial, 400 and 700 | 1.16 | 1.55 / 1.45 and 1.40 / 1.30 | 0.27 / 0.33 and 0.28 / 0.33 |

A mail uses only fonts that every computer has. `hand` and `kufi` are never written in a look: whoever chooses other letters puts them in the place of `poster`, for the greeting and the title of a certificate.

The font files and their licence texts (SIL Open Font License 1.1) lie in `fonts/`, split by alphabet, with the rules for them in `fonts/fonts.css`. `loadFonts()` waits for each weight with an Arabic and an English sample, and nothing may be measured before. Without the files everything still works, in Tahoma or Arial. The PDF holds pictures, so it needs no font file of its own. A computer without Tahoma, such as one with Linux, takes Alyamama for it in the tests, so they mean the same everywhere.

Rules for Arabic text, kept by the library:

- No letter spacing, no italics, no hyphenation, its own line height, digits as they were typed.
- Phone numbers, e-mail and web addresses read from left to right, in every program: they carry the marks U+202A and U+202C, because Safari ignores the newer ones on a canvas.
- The words of a handwritten line stand closer together than usual. The font has a narrow Arabic space of its own, and a canvas uses it only when it is told to put legibility first.
- Letters are always set large and then scaled down. A canvas rounds small sizes in its own way, and one word would differ from the next.

## 8. Colour and logo

`palette(colour, second?)` makes 19 colours out of one, in OKLCH, where equal steps look equal. Each pair is then moved until it can be read.

- The colour of the company is never changed. Where it is a surface, it is exactly the typed value. If it cannot carry small text on white, a darker sister does that job (`brandText`).
- Words on it are white. Where white is hard to read, they are a very dark tone of the same hue, and `whiteOn` tells the office so.
- Yellow becomes brown when it gets darker, not olive.
- The bright thread (`spark`) is the second colour of the logo if that is a strong one. Otherwise it is gold, or a warm red beside yellow and orange.
- Tested for about 1,800 company colours: at least 4.5 to 1 for all text on the company colour and for small text on paper, 7 on the dark tone, 10 for names.
- A greeting can use the colours of the day instead: `settings.greeting.dayColours`. Scene starts that way.

`loadLogo` looks at the rim of the picture. `clear`: nothing behind the sign. `box`: a white one, which is taken away. `tile`: a coloured one, which stays, because it belongs to the logo. `busy`: a photo or a pattern, which nobody can take away; then `checkLogo` says so. On a coloured ground the sign is drawn in one colour, or on a white plate when somebody wants that.

## 9. The remarks

| Code | When |
| --- | --- |
| `name.ar.missing` `name.en.missing` `photo.missing` | A look prints it, at least one person has it, and this one has none. |
| `number.missing` `phone.missing` `email.missing` `title.missing` | The same, but only when at least 80 % of the people have it. Titles are checked in each language. |
| `name.ar.letters` `name.en.letters` `name.lost` | The wrong alphabet, or "????" and other rests from a program that did not know Arabic. |
| `name.long` | The name fits only in letters that are hard to read. |
| `name.en.form` | A question: the English name is all in capitals, all in small letters, or has the family name first (`why`, and the better form in `fix`). |
| `person.twice` `number.twice` | The same person or staff number twice. Two rows with one name are certainly the same person when they also share a mobile number, an address or a staff number; else it is a question. |
| `phone.short` `phone.long` `phone.letter` `phone.damaged` | Digits too few or too many, a letter between the digits, or 9.66E+11 and ########: Excel has thrown the number away, and nobody guesses it. `phone.damaged` also speaks about a staff number. Such a rest is never printed. |
| `phone.example` | +966 00 123 4567 in a list of one's own: nobody can be reached there. |
| `email.broken` `email.domain` | No @, a space, or not a complete address. `exmaple.com` among many `example.com`. |
| `photo.unknown` `photo.small` `logo.small` | The list names a picture that is not there, or it has less than 150 dpi in print or less than one picture point per pixel on the screen. |
| `text.long` `words.long` | Only fits in letters that are too small to read, or leaves its place even then: a detail from the list, or own words. |
| `parts.overlap` `signature.long` | A mail cannot show it. The signature has more than 8,000 characters (a question) or more than 10,000: Gmail would refuse it. |
| `mobile.twice` `email.twice` `number.zero` `code.small` `logo.busy` `parts.touch` | Only questions: shared numbers, 101 among 0102 and 0103, two parts that touch. |

**One remark for the whole list**, without `person` and with everybody in `others`, instead of thirty circles that say the same:

- more than five people have no number, address, job title or photo, have a name that is too long or in capitals, or share one number or address;
- five or more people and more than 60 % of the list have any other trouble in common. That is probably a wrong column, or a file that Excel has damaged;
- most of the list has names in one language only, nobody has a detail that the look prints, or two parts of a look touch.

A certain mistake of this kind is one thing to fix, because it has one cause. Long names, example numbers, photos that are still to come and gaps are questions. `sentence()` and `linesOf()` speak about all of them at once.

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
- Columns with national ID, passport, salary, bank or birth data are recognised by their heading, ID numbers of Saudi Arabia, the Emirates, Egypt, Kuwait and Qatar also by their digits, whatever stands above them. They are never taken in. Under a heading that nobody knows, plain numbers are left out until somebody says what they are.
- Files that were built to freeze the page are refused, or read as fast as any list of their size: the limits stand in chapter 3.1, and a column is judged by its first 200 filled cells. The tests compare with the time for a usual list, never with a clock.
- A picture is painted anew before it is used. An SVG can hold a program, but in a picture a browser never runs it. One inside a project file is not taken at all: this tool never saves one.
- A project file from a stranger is read field by field. What is unknown or has the wrong form is dropped.
- A formula in a list stays text, in the page and in the exported file.
- The library never opens a connection. The page of the tool and the page for everyone both carry a rule (Content Security Policy) that lets only their own script run and stops the ways in which a page usually sends data (`connect-src 'none'`). It cannot stop everything that code could do, such as leading to another page, so the open code is the other half of the promise.

`npm run danger` tries all of it in a real browser, and first shows that it would notice.

## 13. Decisions that are not obvious

| Decision | Why |
| --- | --- |
| A look is one list of layers with `when`, not one design for each case. | Three languages, with and without photo, with and without logo: that would be twelve designs, and one of them would always be forgotten. |
| Changes by hand are relative and lie beside the look. | Fixed places and sizes would not fit a better look later. Switching a part off is a change like any other. |
| Mails are tables, cut from the same `Page`. | A signature that is written a second time as HTML would differ from the one on the screen, and nobody would notice. |
| Every canvas is drawn by the processor (`willReadFrequently`), not by the graphics card. | Chrome's graphics card painted a letter wrong in 2 of 12 large sheets, and in 1 of 40 pictures of a page. The processor did not in any of 56. |
| Letters are measured and set at 200 pixels and then scaled. | Some fonts change their shape with the size. Then a line would not be as wide as the layout thinks. |
| All files are made in the page itself, one piece after the other. | They come from the same fonts and the same canvas as the preview. Between two pieces the page takes a breath, so it always answers. |
| A PDF for the print shop holds pictures of the cards. | Arabic text in a PDF depends on the program that opens it. A picture of 600 dpi cannot come out wrong. |
| Dark parts fill the last pixel at the edge of a picture. | Half a pixel of white would be a light line along the edge of a dark card. |
| Of two remarks that have one cause only one is said, and one mistake in most of the list is one thing to fix. | A list with thirty red circles that say the same is a list that nobody reads. |
| What Excel has destroyed is said, never guessed. | A wrong number on a card is worse than none. |
| Letters that Windows has garbled are put right only when nothing but ordinary letters comes out. | The same: a name that is only nearly right is a wrong name. |
| The second download is remembered piece by piece. | With one common mark a change of the greeting would say that everybody needs a new card. |
| A week after its day a greeting makes room for the next one, also in the middle of Ramadan. | In 2027 the Founding Day falls into Ramadan. A rule for that one year would be wrong in the next. |
| The page for everyone asks for nothing newer than iOS 16.0. | Everybody has to open it, also with an old phone. What is older still reads one sentence that says so. |
| The functions of the library are pure wherever they can be. | Most of it runs in Node, so about 300 tests need no browser. |

## 14. What is proven

Seen on 27 December 2026 on one Mac (Apple M5, macOS 27.3, Node 26.13, Chrome 159), which was busy with other work. **A check that cannot fail proves nothing**, so each one also has to find mistakes that were made on purpose.

**The Arabic, `npm run agree`.** We set every line ourselves. The text engine of the browser then sets the same line a second time, as normal text of a page, and the two are compared by their ink: signatures, cards, greetings, certificates and the poster, in all looks, in Arabic, in English and in both. A line may stand one pixel beside its place and has to be 0.95 of 1 alike. Words with joined letters are also compared letter by letter.

| What people get | Lines compared | Moved by at most, Chrome 159 | Moved by at most, Safari's engine |
| --- | --- | --- | --- |
| On the screen | 8,127 | 0.0 px | 1.0 px |
| Mail (HTML of the signatures) | 3,307 | 1.0 px | 1.0 px |
| Pictures (PNG) | 4,820 | 1.0 px | 1.0 px |
| PDF against the picture | 494 pages | the same pixels | the same pixels |
| Joined letters | 623 words | at most 0.77 % of the ink differs | at most 1.79 % |

Made on purpose: letters that are not joined, in 285 words, and phone numbers without their direction marks, in 13 lines. All were found. It takes about five minutes.

**The names, `npm run names`.** 200 invented names of two to four parts, built the way names are in an office in Riyadh, in every look, in Arabic, in English and in both, for five occasions, with and without a photo: 252,000 pages in about two minutes. No letter leaves its place, no two parts touch, and every name is large enough to be read, but for nine names on the card Weave with two languages (upright seven when there is no photo and one beside a photo, wide one beside a photo). The page says so about each of them, and offers a shorter form.

**The codes, `node test/browser/codes.mjs`.** The code on every back, in both formats and with both contents, for 30 people and one with very long details: read from the finished picture at 300 dots per inch, square by square with a reader that knows nothing of ours, and by the reader of the browser, where the computer has one. With a row of squares painted over the first one reads nothing. The print file with contacts has the back of each person behind the front.

**Strangers, `npm run danger`.** 14 people whose names, addresses and numbers are code, on the page and in 135 files, in both languages: they are only words. 13 files that never end or that hold a program are refused, or are harmless. A photo from a phone loses the note of the place where it was taken. The same check finds 222 places when one rule after the other is taken away.

**Words, `npm run words`.** About 12,400 texts in the program, everything that the page shows, 6,572 texts on finished pieces and 198 in the files: no official slogan, no "woven" without "inspired by", no number and no address that somebody could have.

**The files, `node test/browser/folders.mjs`.** Everything for five difficult people is there, in the right size, under names that Windows and macOS accept, in Chrome and in the engine of Safari. The sizes that are told before the download are right within 13 %, also where Safari packs its pictures in its own way. Seven logos lose their white box and their margin, and keep their colours. The programs of macOS open the ZIP, the PDF (cards of 53.98 × 85.60 mm with 3 mm around them), the pictures and the Excel file, and Python reads the ZIP too.

**The page for everyone, `node test/browser/staff.mjs`.** A name is found in both languages and in other spellings, the copied signature is the one of the office letter by letter, the saved greeting pixel by pixel. After the last day the greeting is gone. The page asks nobody for anything, and the browser stops it when it is made to try. With the functions of an iPhone of 2022 it is the same page, and an older one gets a sentence.

**Without a browser, `npm test`.** More than 300 tests of the library. Two of them send random nonsense through everything: 250 people through all looks, and 300 lists through the reader and the checks. `test/lib/places.txt` has the place of every text and a checksum of every drawing, so a look cannot change unseen. A last one reads this guide: every call, code, command and file in it has to exist.

**Speed, `npm run measure`.** The slowest step decides how a page feels, so the longest moment without an answer is measured too:

| | 30 people | 200 people |
| --- | --- | --- |
| Layout and all checks | 0.03 s | 0.15 s |
| One greeting as a picture | 0.02 s, 93 KB | 0.01 s |
| Page for everyone, without its fonts | 0.54 s, 386 KB | 0.58 s, 445 KB |
| Greetings, two each | 1.0 s, 6.0 MB | 6.7 s, 39.8 MB |
| Cards for the print shop | 0.8 s, 12.6 MB | 5.3 s, 82.4 MB |
| Folder for each person | 4.2 s, 34.3 MB | 23.7 s, 228 MB |
| Everything in one ZIP | 1.4 s, 17.7 MB | 9.1 s, 108 MB |
| Longest moment without an answer | 0.03 s | 0.15 s, while everybody is checked at once |
| Most memory | 765 MB | 816 MB |

The first look at the sample, with its fonts, its pictures and all checks, is ready after 0.7 s.

## 15. What is not proven

- No real mail program has shown a signature yet. Say "built to the rules of", never "works in".
- The whole way through the page passed in Chrome, Edge on Windows, Firefox on Linux and Safari on a Mac, see "What was tested" in the [README](../../README.md). A real phone was not tried. By the tables of MDN the library needs Chrome or Edge 110, Firefox 115 or Safari 16.4, and the page for everyone runs from Safari 16.0 on. All files were also made in Chrome with the newer functions taken away.
- No file saved by Excel itself was opened. The tests build their .xlsx files by the rules of the format.
- No print shop has seen a PDF, and no card was printed. It is RGB, not CMYK, and the text is part of a picture (600 dpi for cards, 300 dpi for certificates). Letters of 1.6 mm and the thin threads of the bands need one test print.
- No phone has read a QR code from a printed card yet, only from the finished pictures. An Arabic contact of more than 425 bytes, with a very long name and a very long job title, needs squares of 0.25 mm, which is too fine. The page says so, and a shorter form of the name helps.
- The Arabic was not read by a native reader yet. One should read all of it once, best somebody from an office in Riyadh.
- The logo reader was tested with drawn logos and one photo of a sign. A soft shadow or a colour gradient behind a logo is the hard case.
- A preview inside a mail or chat app may not run the page for everyone. Then it shows a line that says so.
- Making the files takes up to 1 GB of memory, for 30 people as for 200. That may be too much for a phone. There offer the page for everyone and single pictures.
- On the narrow card Weave with two languages, 8 of 200 long names get letters that are hard to read, and the page says so. Four names have a line there that ends with "bin" when there is no photo.
- An Arabic job title of more than about 45 letters gets too small on the two-language card Weave. From about 55 letters on it also gets too small on Letter, and comes close to the staff number on Axis. The page says so, and the office has to shorten it.
- The invented company names (Ghaima Shades, and two more in the tests) were searched only once, before the page went public. Search again when a name is changed.

## 16. The files

| | |
| --- | --- |
| Reading | `list` (front door) `decode` `rows` `xlsx` `xml` `zip` `list-error` `columns` `people` `photos` |
| Knowing | `text` (Arabic and English) `groups` (sorts a list into groups) `phone` `person` `staff` `checks` `occasions` `say` (every sentence of the library) `words` (every printed text) |
| Looks | `design` (the format) `parts` (short names for writing one) `looks` (the list) `signatures` `cards` `card-formats` (their other format, and the places for a code) `greetings` `certificates` `styles` (Awning, Lines, Band and Quiet) `poster` `settings` `change` |
| Drawing | `type` (fonts and sizes) `colour` `logo` `weave` (names as threads) `ribbon` (a band alone) `outline` (the shapes of all drawings) `scene` `picture` `draw` `portrait` `qr` |
| Layout | `layout` `page` (the contract between layout and painters) `seen` (what touches, what lies behind) `click` |
| Painting | `canvas` `table` `signature` `html` `png` `pdf` `contact` `calendar` |
| Giving away | `browser` `handover` `package` `everyone` `everyone-page` `everyone.css` `project` `files` |
| Sample | `sample` |
| Front door | `index` |

`browser`, `handover`, `package`, `everyone` and `everyone-page` need a browser. Everything else also runs in Node.

- `test/lib/`: the unit tests, `kit.ts` with a paper ruler, `places.txt`, and `examples/` with a small look and the whole way from a file to a finished job.
- `test/browser/`: `agree`, `names`, `codes`, `words`, `danger`, `folders`, `staff`, `measure`, and `ends` (a check really ends, also on a Mac). `proof.ts` is what they do inside the browser, `views.mjs` knows every state of the page.
- `test/files/`: lists, photos and logos the way offices really have them, with what should come out of each.
- `tools/`: `types`, `webkit` (drives the engine of Safari, a small Swift program), `pixels` (compares ink).
- The structure of `qr.ts` follows the QR Code generator library of Project Nayuki (MIT). The full licence text is in the file and stays in the built files.
- TypeScript 6.0.3 (Apache-2.0) is the only tool that is needed besides Node, for the type check. It is never shipped.
