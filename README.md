# Zumala <span lang="ar">زملاء</span>

<a href="https://mabdelbaky1-lab.github.io/zumala/?lang=en"><picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/pictures/zumala-en.png"><img src="docs/pictures/zumala-en.gif" width="960" alt="Somebody clicks on one name after the other, and signature, staff card and greeting change with it. A list is pasted, two circled mistakes are fixed, and the greetings of all 30 people appear. A colleague finds her name and copies her signature."></picture></a>

Paste one list of names. Get everyone’s e-mail signature, staff card and greeting card, correct in Arabic and in English.

### [Open Zumala](https://mabdelbaky1-lab.github.io/zumala/?lang=en) · [العربية](README.ar.md)

Free, without an account, and your list never leaves your browser. It opens with two invented people, so there is something to click on at once. One press removes them.

## One list in, everybody’s set out

<img src="docs/pictures/download-en.png" width="960" alt="The window before the download: a page for the colleagues, the cards for the print shop, the greetings for WhatsApp, a folder for each person, and a file for next time.">

Mistakes are circled in red and fixed in place: a number with a digit missing, a name without its Arabic, two people with one staff number. Then one download holds a page on which each colleague finds their own signature and greeting, all cards as a PDF, and a picture for each person.

## Arabic that is right without any setting

<img src="docs/pictures/arabic-en.png" width="960" alt="A staff card, front and back, with the name in Arabic and in English.">

Letters are joined, names and numbers stand in the right order, and both languages look the same size. You need not take our word for it: one command compares every line on every piece with what the browser itself would set, and hundreds of words letter by letter. It has to fail when the letters are taken apart on purpose.

## A greeting with each person’s name

<img src="docs/pictures/greetings-en.png" width="960" alt="Thirty Ramadan greetings beside each other, each with another name and another band.">

For Ramadan, Founding Day, both Eids and National Day, in four looks and three sizes: square, for a chat, and upright for Status. The large words can also be handwritten or Kufi. In the first look, and on the cards in the style Weave, every name is woven into a band of its own: each letter has a sign, and all the signs are our own drawings, inspired by Sadu weaving.

## New in version 1.1

<img src="docs/pictures/styles-en.png" width="960" alt="A staff card lying down, front and back, with a code to scan on its back. Beside it seven styles to choose from.">

Seven styles instead of three, for signatures and cards, four of them calm, without a band. Every card upright or wide, with a code on its back for your website or for the contact of its owner. Greetings for a chat, and Kufi letters.

## In four steps

1. **Paste.** Copy the cells in Excel, headings too, and paste them. Names alone are enough to start.
2. **Fix.** Go from circle to circle. No mistake ever stops the download.
3. **Choose.** Logo, colour, look, occasion. The colours come out of the logo.
4. **Hand out.** One button, one ZIP file, and a message to send with it.

**Also in it**

- Certificates of thanks, attendance or a finished course, for whoever you tick.
- A poster with a band for each member of the team.
- The second download: only what is new, for a new colleague or the next occasion.
- The five occasions as a file for your calendar.
- A code of signs for any name you type, to save or to send as a link.

## Is my list safe?

There is no server behind the page that could receive it. The first line of the page blocks the ways in which pages usually send data, and the browser keeps to that. The program uses no other way: you can see it in the network list and in the open code. Check it yourself:

- Switch off the internet. After one visit everything still works.
- Press F12, choose Network, and use the page. No other address appears.
- Read the rule at the top of [`src/index.html`](src/index.html): `connect-src 'none'`.

Your list stays in your browser, so it is there again tomorrow. “Remove everything” in the menu deletes it. On a shared computer, do that before you leave.

## What was tested

A program goes the whole way in both languages: it removes the two samples, fixes the mistakes of an office of thirty, pastes a list, copies a signature, downloads all files, opens them, and comes back for the next occasion. This is the last time it did, in each browser:

<!-- tested -->
| Browser | Version | System | Date | Result |
| --- | --- | --- | --- | --- |
| Chrome | 159 | macOS 27.3 | 27 December 2026 | Passed |
| Edge | 159 | Windows Server 2025 | 27 December 2026 | Passed |
| Firefox | 162 | Ubuntu 26.04 | 27 December 2026 | Passed |
| Safari | 27.2 | macOS 26.7.3 | 27 December 2026 | Passed |
<!-- /tested -->

Chrome ran with version 1.1 on our own Mac. The other three ran with version 1.0 on machines of GitHub. `npm run finished` runs this and 14 more checks, among them the comparison of the Arabic, 200 long and short names in every look, names that try to be code, the whole way with the keyboard alone, and every state of the page in eight widths.

## What is not tested yet

- **Mail programs.** Nobody has looked at a signature in a real one. It is built to the rules of Outlook, Gmail and Apple Mail.
- **The dark preview** is a simulation. Each program darkens in its own way.
- **Print.** The file is RGB, its pages are pictures of 600 dots per inch, and the smallest letters are 1.6 mm. No print shop has seen it.
- **Codes.** Every code on a card is read back from the finished picture by two programs. No phone has scanned a printed one yet.
- **Dates.** Ramadan and both Eids are calculated. The sighting of the moon decides, and a date can move by a day.
- **Attachments.** Some mail systems stop `.html` files. From a cloud folder, colleagues may have to download the staff page first.
- **Memory.** The files need up to about 1 GB while they are made. On a phone that can be too much.
- **Safari** removes stored lists after 7 days without a visit. The file for next time does not forget.
- **Logos** were invented ones. A soft shadow behind a logo is the hard case.
- **Phone numbers.** The plans of the countries are checked once a year. For the Emirates and Jordan the sources were weak, so the check there is generous.
- **Screen readers.** Names and order of everything are tested by a program, but nobody has listened to the page yet.
- **The Arabic** still waits for one native reader who goes through all of it.
- **Real devices.** The phone in the tests is a window of the size of a phone. In Apple’s iPhone simulator, copying a signature, making all files and opening the staff page work. A phone in the hand has not been tried.

## For the print shop

Cards of 53.98 × 85.60 mm, upright or wide, with 3 mm extra on every side, front and back in turn, 600 dots per inch, RGB. Ask for one printed card first. For a card printer in the office there is the exact size without the extra edge.

## For developers

TypeScript without any package in the page. Node 26 builds and tests it, and Chrome has to be installed for the tests.

```
npm ci              TypeScript, for the type check only
npm run build       writes the page into dist/
npm run serve       shows it at http://localhost:4720/zumala/
npm test            the tests that need no browser
npm run finished    all 15 checks, with one table at the end. It also draws the pictures of this page again
node tools/report.mjs    writes the browsers that were tried here into the table above
```

- `src/lib` makes the pieces and knows nothing about the screen. [Its guide](src/lib/README.md) explains every call.
- `src/app` is the page: `frame` is the list, `desk` the results, `more` the certificates and the photo. [Its guide](src/app/README.md) says why there is no framework, what two windows do, and how a version is taken back.
- **A look is data.** It says once where everything stands. The screen, the picture, the PDF and the mail only draw that, so they cannot differ.
- **How the Arabic is checked.** `npm run agree` sets every line a second time, as normal text of a page, and compares the ink of the two.
- On a server of your own the page needs `https`. Without it, browsers allow no work without the internet, and the staff page cannot be made.

## Licence

[MIT](LICENSE). The fonts Readex Pro, Alyamama, Aref Ruqaa and Reem Kufi are under the SIL Open Font License, and [THIRD-PARTY.md](THIRD-PARTY.md) names everything that others have made. All people, companies and numbers in the samples and in these pictures are invented.

AI tools helped in the process.
