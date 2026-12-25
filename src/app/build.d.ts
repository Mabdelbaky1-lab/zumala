// What tools/build.mjs writes in front of the program.

/**
 * The script with everything that the page for the staff is made of, its fonts included. It is large, so only the download loads it:
 * await import(STAFF_FILE) as StaffFile
 */
declare const STAFF_FILE: string
type StaffFile = { parts: import('../lib/index.ts').EveryoneParts; fonts: import('../lib/index.ts').Font[] }
