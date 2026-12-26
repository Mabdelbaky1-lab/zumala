// Shows or hides a part for everybody. What a look does by itself is no change, so nobody is "new" after trying something out.
import { changeOf, changeParts, LOOKS, type Design, type Look, type Settings } from '../../lib/index.ts'

export const isShown = ({ layers }: Pick<Look, 'layers'>, id: string): boolean => layers.some(layer => layer.id === id && !layer.hidden)

export function switchPart(settings: Settings, look: Look | Design, id: string, on: boolean): Settings {
  const { hidden: _, ...rest } = changeOf(settings, look, id) ?? {}
  const looks: readonly { id: string; pages: readonly Look[] }[] = LOOKS[look.kind as keyof typeof LOOKS]
  const asDesigned = looks.find(one => one.id === look.id)!.pages.find(({ part }) => part === look.part)!
  return changeParts(settings, look, id, { ...rest, ...(on !== isShown(asDesigned, id) && { hidden: !on }) })
}
