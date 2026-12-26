// The office of thirty as the page holds it. The page itself begins with two people, and with those there is not much to test.
import { START, type Project } from '../../src/lib/index.ts'
import { SAMPLE_OFFICE, SAMPLE_PEOPLE } from '../files/thirty.ts'

export const SAMPLE = { people: SAMPLE_PEOPLE, office: SAMPLE_OFFICE, settings: START, sample: true } as const satisfies Project
