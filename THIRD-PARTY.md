# What Zumala contains from others

Zumala itself is under the MIT licence, see [LICENSE](LICENSE). It contains no package. These parts come from others.

## Fonts

The files in `fonts/` are unchanged. Each one is under the SIL Open Font License 1.1, and the full text travels with it. The years are those in the font files; the texts of the
licence that came with Readex Pro and Aref Ruqaa name earlier ones.

| Font | From | Licence text |
| --- | --- | --- |
| Readex Pro | Copyright 2019 The Readex Pro Project Authors (github.com/ThomasJockin/readexpro), with Reserved Font Name “RevReading Lexend” | [OFL-Readex-Pro.txt](fonts/OFL-Readex-Pro.txt) |
| Alyamama | Copyright 2025 The Alyamama Project Authors (github.com/Mestaratype/AlYamama) | [OFL-Alyamama.txt](fonts/OFL-Alyamama.txt) |
| Aref Ruqaa | Copyright 2015-2021 The Aref Ruqaa Project Authors (github.com/alif-type/aref-ruqaa), with Reserved Font Name EURM10 | [OFL-Aref-Ruqaa.txt](fonts/OFL-Aref-Ruqaa.txt) |
| Reem Kufi | Copyright 2015-2022 The Reem Kufi Project Authors (github.com/aliftype/reem-kufi), with Reserved Font Name “Josefin Sans” | [OFL-Reem-Kufi.txt](fonts/OFL-Reem-Kufi.txt) |

The staff page that an office gives to its colleagues carries Readex Pro and Alyamama inside, and Aref Ruqaa or Reem Kufi when the
greeting has handwritten or Kufi letters. The same licence holds for them there. A note at the end of that file has the copyright lines and the full text of the licences: of the
fonts, of the code below and of Zumala itself.

## Code

The structure of `src/lib/qr.ts` follows the QR Code generator library of Project Nayuki.

> Copyright (c) Project Nayuki. (MIT License)
> nayuki.io/page/qr-code-generator-library
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
> "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
> distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
> the following conditions:
>
> - The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
> - The Software is provided "as is", without warranty of any kind, express or implied, including but not limited to the warranties of
>   merchantability, fitness for a particular purpose and noninfringement. In no event shall the authors or copyright holders be liable for
>   any claim, damages or other liability, whether in an action of contract, tort or otherwise, arising from, out of or in connection with
>   the Software or the use or other dealings in the Software.

## Only for building

These are not in the page and not in this repository.

| Tool | Licence | For |
| --- | --- | --- |
| TypeScript 6.0.3 | Apache License 2.0 | checking the types |
