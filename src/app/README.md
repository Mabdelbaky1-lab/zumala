# The page of Zumala

`src/lib` makes the pieces and knows nothing about the screen. Everything here shows them and changes the list. No framework: a store, functions that build elements, and one function that puts them into the page.

- **`store.ts`** holds what the page knows: `doc` (people, office, settings; it is saved and has Undo) and `view` (what is open; it is neither). Nothing in them is ever changed in place, so Undo is a list of old states, and what is worked out from an unchanged person is worked out once.
- **`contract.ts`** says what the three parts offer each other: `frame` is the paper with the list, `desk` the results, `more` the certificates, the photo and the letters. Each part knows the store and this file, and nothing else of the others.
- **How something changes.** A click calls `store.change()` or `store.show()`. The store tells everybody, and each part draws itself again from what it finds there. `viewAfter()` in the store decides what else opens or closes with it, in one place.
- **`element.ts`**: `h()` builds an element, and text is only ever text. `fill()` puts the new elements into a place and leaves the control that has the focus on the page, with everything that is typed in it. What somebody types is told when the focus has left the field and arrived somewhere else.
- **`gallery.ts`** paints the small pictures of looks and people between two turns of the page, and only when something under them has changed. **`letters-choice.ts`** is the choice of the large letters, for greetings and certificates.
- **`texts.ts`** has every word in both languages. The type check finds one that is missing.
- **`kept.ts`** keeps the list in this browser, `way-back.ts` leads the back button of a phone to the list, `src/sw.ts` lets the page work without the internet.

## Decisions that are not obvious

| Decision | Reason |
| --- | --- |
| No framework. | The page has one screen and one store, and drawing it again from the store is a hundred lines in `element.ts`. The staff page uses the same ones, and there every kilobyte goes to each colleague. |
| A bundler of our own, `tools/bundle.mjs`, about 60 lines. | Whoever wants to know that a list stays in the browser has to be able to read everything between the source and the page. A usual tool brings thousands of files that nobody here has read. The price: only four forms of `import` and `export`, no two files with the same name in one script, and a wrong name stops the build. |
| Two windows show the same list, and the last change wins. | A window writes when somebody leaves it, and the other one reads when somebody comes to it, so in practice there is one list. The form of a person writes only the fields that were touched. Two people at two computers are not meant: they send each other the file for next time. |
| A saved list has a number for its form. | An older version of the page that meets a newer list says so and leaves it alone until somebody decides. |

## Taking a version back

A bad version is public, and the browsers of the visitors have kept it. `git revert` on `main` is enough: the checks run, the older state goes public as a new version, the browser of each visitor fetches it at the next visit and shows it at the one after that. Lists in the browsers are not touched. When the bad version has changed the form of the saved list, the reverted one cannot read these, and says so instead of writing over them, so the repair should rather read both forms.
