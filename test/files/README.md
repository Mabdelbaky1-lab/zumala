# Files the way offices really have them

Everybody in here is invented, and nobody has an address at `example.com`. The phone and ID numbers are made up as well, but they have to look right to be tested: we cannot be sure that nobody has them, so please do not call them.
Drop any of these files on the page to see what it makes of them. `test/lib/offices.test.ts` checks what the tables say, and `test/browser/folders.mjs` the logos.

## Lists

| File | What is the matter with it | What the page makes of it |
| --- | --- | --- |
| `messy-64.xlsx` | A real list, as it grows over the years: a title above the headings, three sheets with the list on the second one, headings that come again in the middle, a department in a row of its own, a total and a line for signatures at the end. Phone numbers in four spellings, names in capitals or in the wrong order, one person twice. A column with ID numbers and one with salaries | 64 people. 4 rows are left out, each with its reason. The ID numbers and the salaries never arrive. 11 things to fix and 3 questions |
| `messy-64.txt` | The same list, copied in Excel and pasted. One mobile number arrives as `9.66522E+11` | The same, and this number: 12 to fix |
| `messy-64.csv` | The same list, saved as CSV by an Arabic Windows (Windows-1256, semicolons). This encoding has no Arabic digits, so another number arrives as `??????????` | The same, and both numbers: 13 to fix |
| `three-branches.xlsx` | One sheet per branch: الرياض with 14 people, جدة with 9, الدمام with 7 | Riyadh is open, the others can be chosen |
| `filtered.xlsx` | 30 people, and a filter hides the 7 managers | 23 people. The page says that 7 rows are hidden, and one click takes them in |
| `windows-1256.csv` | 12 people in the encoding of an old Arabic Windows | Read right, without a question |
| `which-reading.csv` | 7 people in ISO-8859-6. Nobody can be sure of it from the bytes alone | The page shows both readings and asks which one is right |
| `garbled.txt`, `garbled.xlsx` | Ten people whose Arabic another program has garbled: «ط¨ط¯ط±» on a Windows in Arabic, "Ø¨Ø¯Ø±" on one in English. One name was cut in the middle of a letter | 24 cells are put right. The cut name cannot be saved: it gets a red circle, and the English name beside it stays |
| `mobiles-cut.csv` | Excel has shortened every mobile number to `9.66522E+11` | One thing to fix, and not twelve |
| `mobiles-whole.csv` | The same list with whole numbers | Nothing to fix |
| `before-2007.xls`, `with-password.xlsx` | An Excel file from before 2007, and one with a password. Only their first bytes are real | The page says what it is and how to save it so that it opens |
| `names-200.txt` | 200 names, short, long and mixed, one per line: Arabic, a tab, English | Every name has its room on every piece. Only on the narrow card Weave with two languages do eight of them need letters that are hard to read, and the page says so: `npm run names` |

## Photos and logos

| File | What for |
| --- | --- |
| `photos/` | 30 drawn portraits for the office of thirty, named the way people name such files: `0102.jpg`, `120.jpg`, `0115 Hamdi.JPG`, `IMG_0117 (2).jpg`, `ندى الكحال.jpg`. 28 find their owner. `IMG_4471.jpg` could be anybody, and `waleed (1).jpg` is a second one of Waleed. Rowena has none, and `0125.jpg` is too small for print |
| `rowena.jpg` | The photo that is missing there. Rowena's card has a red circle until somebody chooses this file |
| `logos/two-colours.svg`, `with-name.svg` | A sign in two colours, and the same with a name beside it |
| `logos/from-illustrator.svg` | The first one, saved by a program that adds an element of its own. A browser shows such a drawing, but nothing that was made from it could be saved |
| `logos/white-box.jpg` | A logo in a white box with a wide margin |
| `logos/white.png` | A white logo on nothing, which nobody sees on a light card |
| `logos/on-a-square.png` | A white sign on a coloured square |
| `logos/photo-of-a-sign.jpg` | Not a logo at all: a photo of a sign on a wall |

`lists.ts` describes the lists, and `node test/files/make.mjs` writes all of these files again.

`thirty.ts` is the office that most tests work with: Ghaima Shades, thirty invented people with the six mistakes that every list has. The page itself begins with two people, so the tests put this office in their place, or open it as a saved file with `thirty-file.mjs`.

## A file from version 1.0

`saved-by-1.0.zumala` was made in the page as it went public on 27 December 2026, with the mouse and the keyboard, and saved with its own button. It is never made again: `test/lib/saved.test.ts` opens it and holds every page against `saved-by-1.0.txt`, letter by letter. The office of thirty lies in it with its photos, the six mistakes put right, and somebody new with an English card and small letters. Every setting that 1.0 has is another one than at the start:

- a logo with a name, on a white plate, two colours, and no name beside the logo;
- the style Axis on signature, card and certificate, and changes by hand on Axis and on Weave: size, place, colour, corners, hidden parts, a name on one line, own words on the back;
- the signature in English, and Huda's in Arabic; cards for a printer in the office; one photo closer;
- a greeting for Eid al-Fitr, upright, in Arabic, with own words, handwritten letters, the colours of the day, and a date that was set after the moon was seen;
- certificates of a course for three people, with every fact, a date and somebody who signs;
- one download, so the file knows what has gone out.
