// Which column holds what, from its heading or from its cells, and which rows are people.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isNationalId, readColumns, readHeading } from '../../src/lib/columns.ts'
import { byLanguage, takePeople } from '../../src/lib/people.ts'
import { readRows } from '../../src/lib/rows.ts'

test('headings in both languages, in the spellings that people use', () => {
  const same: [string, string[]][] = [
    [
      'nameAr',
      [
        'الاسم بالعربي', 'الإسم بالعربى', 'اسم الموظف (عربي)', 'الاسم باللغة العربية', 'Name (AR)', 'Arabic Name', 'name_ar',
        'nameAr', 'Full Name - Arabic', 'الأسم عربي',
      ],
    ],
    [
      'nameEn',
      [
        'الاسم بالإنجليزي', 'الاسم بالانجليزي', 'الاسم انجليزي', 'Name (EN)', 'English Name', 'Employee Name (English)',
        'NAME_EN', 'الاسم باللغة الإنجليزية',
      ],
    ],
    [
      'name',
      [
        'الاسم', 'اسم', 'إسم', 'الإسم', 'اسم الموظف', 'Name', 'NAME:', 'Full Name', 'Employee Name', 'الاسم / Name',
        'Name as in passport', 'الاسم حسب الهوية', 'الاسم الرباعي',
      ],
    ],
    ['titleAr', ['المسمى الوظيفي عربي', 'Job Title (Arabic)', 'المسمى الوظيفي بالعربي']],
    ['title', ['المسمى الوظيفي', 'المسمي الوظيفى', 'مسمى وظيفي', 'الوظيفة', 'المنصب', 'Job Title', 'JobTitle', 'Position', 'Designation']],
    ['dept', ['القسم', 'الإدارة', 'الاداره', 'اسم الإدارة', 'Department', 'Dept.', 'Department Name']],
    [
      'number',
      [
        'الرقم الوظيفي', 'رقم الموظف', 'الرقم الوظيفى', 'Employee ID', 'Emp. No.', 'EMP_NO', 'Staff No', 'Staff number',
        'Badge #', 'Emp #', 'Employee Code',
      ],
    ],
    [
      'mobile',
      [
        'الجوال', 'جوال', 'رقم الجوال', 'رقم التواصل', 'رقم الجوّال', 'الموبايل', 'رقم الواتساب', 'الهاتف المحمول', 'Mobile',
        'Mobile No.', 'Mobile Number', 'Cell Phone', 'WhatsApp',
      ],
    ],
    ['phone', ['الهاتف', 'رقم الهاتف', 'تلفون', 'هاتف العمل', 'Phone', 'Tel.', 'Telephone', 'Office Phone']],
    ['ext', ['التحويلة', 'رقم التحويلة', 'Ext', 'Ext.', 'Extension']],
    ['email', ['البريد الإلكتروني', 'البريد الالكتروني', 'الايميل', 'الإيميل', 'E-mail', 'Email', 'e-mail address', 'Email Address']],
    ['photo', ['الصورة', 'صورة', 'Photo', 'Picture file']],
    [
      'private',
      [
        'رقم الهوية', 'رقم الهويه', 'الهوية الوطنية', 'السجل المدني', 'رقم الإقامة', 'رقم الاقامه', 'National ID', 'Iqama No.',
        'ID Number', 'Passport No', 'IBAN', 'رقم الآيبان', 'الراتب الأساسي', 'Basic Salary', 'تاريخ الميلاد', 'Date of Birth',
        'DOB', 'الجنسية', 'Nationality', 'Birthdate', 'BirthDate', 'Birth year', 'Resident ID', 'Residence ID', 'ID Card', 'ID Card No.', 'Civil ID No',
        'QID', 'CPR No.', 'Government ID', 'Net pay', 'Basic pay', 'Gross Pay', 'Wage', 'Pay', 'الأجر', 'الأجر الأساسي', 'صافي الراتب', 'بدل السكن',
        'الرقم الشخصي', 'البطاقة المدنية', 'رقم البطاقة السكانية', 'رقم التأشيرة', 'Visa No.', 'Work permit no.', 'مكان الميلاد', 'EID No',
      ],
    ],
    [
      'skip',
      [
        'م', '#1 No.', 'S/N', 'Sr. No.', 'المدير المباشر', 'اسم المدير المباشر', 'Line Manager', 'Manager Name', 'Company Name',
        'اسم الشركة', 'ملاحظات', 'تاريخ التعيين', 'Joining Date', 'اسم المستخدم', 'Emergency Contact Name',
      ],
    ],
    ['first', ['الاسم الأول', 'الاسم الاول', 'First Name', 'firstName', 'Given name']],
    ['family', ['اسم العائلة', 'اسم العائله', 'العائلة', 'اللقب', 'Last Name', 'Surname', 'Family Name']],
  ]
  for (const [use, headings] of same) for (const heading of headings) assert.equal(readHeading(heading), use, heading)
  for (const other of ['', 'هدى الحربي', 'Huda Al-Harbi', 'Riyadh', '0522000967']) assert.equal(readHeading(other), undefined, other)
})

const people = (text: string) => {
  const rows = readRows(text), reading = readColumns(rows)
  return { ...takePeople(rows, reading), uses: reading.columns.map(c => c.use), columns: reading.columns }
}

test('a typical list: title on top, row numbers, headings in Arabic', () => {
  const { people: list, uses } = people('قائمة الموظفين 2026\t\t\t\t\n\t\t\t\t\nم\tالرقم الوظيفي\tالاسم\tالمسمى الوظيفي\tالجوال\n1\t0101\tهدى الحربي\tمديرة المبيعات\t0522000967\n2\t0102\tأحمد  الزهراني \tمحاسب\t0522000943\n\t\t\t\t\nالمجموع\t2\t\t\t')
  assert.deepEqual(uses, ['skip', 'number', 'name', 'title', 'mobile'])
  assert.deepEqual(list, [
    { id: 'p1', nameAr: 'هدى الحربي', titleAr: 'مديرة المبيعات', number: '0101', mobile: '0522000967' },
    { id: 'p2', nameAr: 'أحمد الزهراني', titleAr: 'محاسب', number: '0102', mobile: '0522000943' },
  ])
})

test('two rows of headings, one per language or one per part', () => {
  const merged = people('Name\tName\tTitle\tTitle\nArabic\tEnglish\tArabic\tEnglish\nهدى الحربي\tHuda Al-Harbi\tمحاسبة\tAccountant')
  assert.deepEqual(merged.uses, ['nameAr', 'nameEn', 'titleAr', 'titleEn'])
  assert.equal(merged.people.length, 1)
  const twice = people('الاسم\tالجوال\nName\tMobile\nهدى الحربي\t0522000967')
  assert.deepEqual([twice.uses, twice.people.length], [['name', 'mobile'], 1])
})

test('names in parts are put together, in each language', () => {
  const { people: list } = people('First Name,Last Name,الاسم الأول,اسم الأب,اسم العائلة,Email\nHuda,Al-Harbi,هدى,سعد,الحربي,huda@example.com')
  assert.deepEqual(list, [{ id: 'p1', nameAr: 'هدى سعد الحربي', nameEn: 'Huda Al-Harbi', email: 'huda@example.com' }])
})

test('"Name" beside "Surname" holds only the first name, so no family name is lost', () => {
  const names = (text: string) => people(text).people.map(({ nameAr, nameEn }) => [nameAr, nameEn].filter(Boolean).join(' | '))
  assert.deepEqual(names('Name,Surname\nHuda,Al-Warraq\nAbdul Rahman,Al-Kayyal'), ['Huda Al-Warraq', 'Abdul Rahman Al-Kayyal'])
  assert.deepEqual(names('Surname,Name\nAl-Warraq,Huda'), ['Huda Al-Warraq'])
  assert.deepEqual(names('الاسم,اسم الأب,العائلة\nهدى,سعد,الوراق\nعبد الرحمن,,الكيال'), ['هدى سعد الوراق', 'عبد الرحمن الكيال'])
  assert.deepEqual(names('الاسم,العائلة,Name,Surname\nهدى,الوراق,Huda,Al-Warraq'), ['هدى الوراق | Huda Al-Warraq'])
  assert.deepEqual(names('الاسم,Name,Surname\nهدى الوراق,Huda,Al-Warraq'), ['هدى الوراق | Huda Al-Warraq'], 'only one language is in parts')
  // The whole name stands there already, so its parts say nothing new
  assert.deepEqual(people('Name,Surname\nHuda Al-Warraq,Al-Warraq\nShafiq,\nReem Al-Kayyal,Al-Kayyal').uses, ['name', 'skip'])
  assert.deepEqual(names('الموظف,اسم الأب,اسم العائلة\nهدى سعد الوراق,سعد,الوراق'), ['هدى سعد الوراق'])
  assert.deepEqual(names('First Name,Name\nHuda,Al-Warraq'), ['Huda Al-Warraq'], 'here "Name" is the family name')
  assert.deepEqual(names('Name,First Name,Surname\nHuda,Huda,Al-Warraq'), ['Huda Al-Warraq'])
  assert.deepEqual(names('Surname,Mobile\nAl-Warraq,0522000981'), ['Al-Warraq'], 'better than nobody')
  // «اللقب» is the family name in one office and "Mr" or "Dr" in the next
  assert.deepEqual(people('اللقب,الاسم\nد.,هدى\nالسيد,خالد').uses, ['skip', 'name'])
})

test('an Arabic name that lost letters stays an Arabic name, and does not push the English one out', () => {
  const lost = new TextDecoder('windows-1252').decode(new TextEncoder().encode('الحداد').subarray(0, -1)) // "Ø§Ù„Ø\u00ADØ¯Ø§Ø"
  const expected = [{ id: 'p1', nameAr: lost.replaceAll('\u00AD', ''), nameEn: 'Khalid' }]
  for (const headings of ['الاسم,Name', 'الاسم الأول,First Name']) {
    assert.deepEqual(people(`${headings}\n${lost},Khalid`).people, expected, headings)
  }
  assert.deepEqual(people(`${lost} ${lost},Khalid Al-Haddad`).uses, ['nameAr', 'nameEn'])
})

test('both languages in one cell are parted, a mixed job title is not', () => {
  assert.deepEqual(byLanguage('هدى الحربي / Huda Al-Harbi'), { ar: 'هدى الحربي', en: 'Huda Al-Harbi' })
  assert.deepEqual(byLanguage('Huda Al-Harbi\nهدى الحربي'), { ar: 'هدى الحربي', en: 'Huda Al-Harbi' })
  assert.deepEqual(byLanguage('هدى الحربي Huda Al-Harbi', true), { ar: 'هدى الحربي', en: 'Huda Al-Harbi' })
  assert.deepEqual(byLanguage('مدير IT'), { ar: 'مدير IT', en: '' })
  assert.deepEqual(byLanguage('مدير IT - IT Manager'), { ar: 'مدير IT', en: 'IT Manager' })
  assert.deepEqual(byLanguage('Sales/Marketing'), { ar: '', en: 'Sales/Marketing' })
})

test('no headings: the cells say what they are', () => {
  const { uses, people: list, columns } = people('0101\tهدى الحربي\tHuda Al-Harbi\tمديرة المبيعات\t0522000967\thuda@example.com\n0102\tأحمد الزهراني\tAhmad Al-Zahrani\tمحاسب\t0522000943\tahmad@example.com')
  assert.deepEqual(uses, ['number', 'nameAr', 'nameEn', 'title', 'mobile', 'email'])
  assert.equal(list.length, 2)
  assert.ok(columns.every(column => column.because === 'content'))
  assert.deepEqual(people('هدى الحربي\nأحمد الزهراني\nنورة').people.map(p => p.nameAr), ['هدى الحربي', 'أحمد الزهراني', 'نورة'])
})

test('no headings: file names of photos, office phones and departments are known by their looks too', () => {
  const { uses, people: list } = people([
    'هدى الوراق\thuda.jpg\t0522000981\t0110000001\tالمبيعات', 'خالد الحداد\tkhalid.PNG\t0522000982\t0110000002\tالموارد البشرية',
  ].join('\n'))
  assert.deepEqual(uses, ['nameAr', 'photo', 'mobile', 'phone', 'dept'])
  assert.deepEqual(list[0], {
    id: 'p1', nameAr: 'هدى الوراق', deptAr: 'المبيعات', mobile: '0522000981', phone: '0110000001', photo: 'huda.jpg',
  })
  assert.deepEqual(people('هدى الوراق\t0110000001').uses, ['nameAr', 'phone'], 'also when nobody has a mobile')
  assert.deepEqual(people('هدى الوراق\t0522000981\t0522000982').uses, ['nameAr', 'mobile', 'phone'], 'two mobiles: none is lost')
})

test('"011 123 4567 ext 4518" in one cell is a phone number and an extension, both as they were typed', () => {
  const read = (phone: string, ext = '') => {
    const [person] = people(`Name,Phone,Ext\nHuda Al-Warraq,${phone},${ext}`).people
    return [person!.phone, person!.ext]
  }
  assert.deepEqual(read('+966 00 123 4500 ext. 4518'), ['+966 00 123 4500', '4518'])
  assert.deepEqual(read('(011) 000-0001 (x4518)'), ['(011) 000-0001', '4518'])
  assert.deepEqual(read('٠١١٠٠٠٠٠٠١ تحويلة ٤٥١٨'), ['٠١١٠٠٠٠٠٠١', '٤٥١٨'])
  assert.deepEqual(read('تحويلة 4518'), [undefined, '4518'], 'nothing but the extension')
  assert.deepEqual(read('+966 00 123 4500'), ['+966 00 123 4500', undefined])
  assert.deepEqual(read('+966 00 123 4500 ext 4518', '٤٥١٨'), ['+966 00 123 4500', '٤٥١٨'], 'the same one in a column of its own')
  assert.deepEqual(read('+966 00 123 4500 ext 4518', '4600'), ['+966 00 123 4500 ext 4518', '4600'], 'two different ones: both stay')
})

test('a heading that only says "number": the cells decide what it is, and 1, 2, 3 is left out', () => {
  const second = (heading: string, cells: string[]) => {
    const { use, because } = people([
      `الاسم,${heading}`,
      ...cells.map((cell, i) => `${['هدى الوراق', 'خالد الحداد', 'ريم الكيال'][i]},${cell}`),
    ].join('\n')).columns[1]!
    return `${use}, ${because}`
  }
  for (const heading of ['الرقم', 'رقم', 'No.', 'Number', '#']) {
    assert.equal(second(heading, ['1', '2', '3']), 'skip, nothing', heading)
    assert.equal(second(heading, ['0101', '0107', '0130']), 'number, content', heading)
    assert.equal(second(heading, ['0522000967', '0522000955', '0522000956']), 'mobile, content', heading)
    assert.equal(second(heading, ['1000000008', '2000000006', '1000000008']), 'private, content', heading)
  }
  assert.equal(second('رقم العقد', ['701', '702', '703']), 'skip, heading', 'the number of something else')
  assert.deepEqual(
    people('الرقم,الاسم,الرقم الوظيفي\n7,هدى الوراق,0101\n9,خالد الحداد,0102').uses,
    ['skip', 'name', 'number'],
    'there is a better one')
})

test('private columns are recognised and never taken in, even under a harmless heading', () => {
  assert.ok(isNationalId('1000000008') && isNationalId('2000000006') && !isNationalId('1000000001') && !isNationalId('0101'))
  const { uses, people: list } = people('ID,الاسم,Salary,رقم الهوية\n1000000008,هدى الحربي,9000,1000000008\n2000000006,أحمد الزهراني,8000,2000000006')
  assert.deepEqual(uses, ['private', 'name', 'private', 'private'])
  assert.ok(!/1000000008|9000/.test(JSON.stringify(list)))
})

const NAMES = ['Huda Al-Warraq', 'Khalid Al-Haddad', 'Reem Al-Kayyal', 'Majed Al-Khayyat', 'Sara Al-Own']
const beside = (headings: string, ...cells: string[][]) =>
  people([`Name\t${headings}\tMobile`, ...NAMES.map((name, i) => [name, ...cells.map(column => column[i]), `05220009${61 + i}`].join('\t'))].join('\n'))

test('ID numbers of the neighbours too are never taken in, whatever stands above them', () => {
  const ids = {
    emirates: ['784-1980-1234560-0', '784-1985-1234561-8', '784-1990-1234562-6', '784-1995-1234563-4', '784-1999-1234564-2'],
    egypt: ['28001010100011', '28502020100022', '29003030100033', '29504040100044', '30105050100055'],
    kuwait: ['280010100011', '285020200022', '290030300033', '295040400044', '301050500055'],
    qatar: ['28063400011', '28563400022', '29063400033', '29563400044', '30163400055'],
  }
  for (const [country, cells] of Object.entries(ids)) {
    for (const heading of ['ID', 'Employee ID', 'الرقم', 'Something else', '']) {
      const { columns, people: list } = beside(heading, cells)
      assert.equal(columns[1]!.use, 'private', `${country} under “${heading}”`)
      assert.ok(!cells.some(cell => JSON.stringify(list).includes(cell)))
    }
  }
  // Without a right check digit, or with nothing to check: under "ID" so many digits are no staff number of anybody
  for (const cells of [
    ['1000000001', '2000000002', '1000000003', '2000000004', '1000000005'], ['800101001', '850202002', '900303003', '950404004', '990505005'],
    ['9801010001', '9802020002', '9803030003', '9804040004', '9805050005'],
  ]) assert.equal(beside('ID', cells).uses[1], 'private', cells[0])
  assert.deepEqual(beside('Worker file', ['2400000001', '2400000002', '2400000003', '2400000004', '2400000005']).uses[1], 'private')
})

test('salaries and dates are never taken for a staff number or a phone number', () => {
  const pay = ['5000', '5351', '6200', '7150', '8025'], born = ['1990-01-01', '1985-11-23', '1979-06-30', '01/02/1991', '1988.12.05']
  assert.deepEqual(beside('Net pay', pay).uses, ['name', 'private', 'mobile'])
  assert.deepEqual(beside('Birthdate', born).uses, ['name', 'private', 'mobile'])
  assert.deepEqual(beside('Since', born).uses, ['name', 'skip', 'mobile'], 'nobody knows this heading')
  assert.deepEqual(beside('Since', born.map((_, i) => `199${i}0105`)).uses, ['name', 'skip', 'mobile'])
  assert.deepEqual(beside('', born).uses, ['name', 'skip', 'mobile'])
  assert.deepEqual(beside('Per month', pay).uses, ['name', 'skip', 'mobile'], 'a heading that nobody knows may be anything')
  assert.deepEqual(beside('', ['0101', '0102', '0103', '0104', '0105']).uses, ['name', 'number', 'mobile'], 'without any heading the cells decide')
})

test('under "ID" the page asks, and the column that says more is the staff number', () => {
  const [short, better] = [['7', '9', '12', '15', '21'], ['0101', '0102', '0103', '0104', '0105']]
  const { use, because } = beside('ID', short).columns[1]!
  assert.deepEqual([use, because], ['number', 'content'])
  assert.deepEqual(beside('ID\tStaff No', short, better).uses, ['name', 'skip', 'number', 'mobile'])
  assert.deepEqual(beside('Staff No\tID', better, short).uses, ['name', 'number', 'skip', 'mobile'])
  const resident = beside('Resident ID\tStaff No', ['2400000001', '2400000002', '2400000003', '2400000004', '2400000005'], better)
  assert.deepEqual([resident.uses, resident.people[0]!.number], [['name', 'private', 'number', 'mobile'], '0101'])
  assert.equal(beside('Employee ID', short).columns[1]!.because, 'heading')
})

test('a title of Mr and Mrs is not a job title, and a second mobile column is not lost in the first', () => {
  const { uses } = people('Title,Name,Mobile,Mobile 2,Position\nMrs.,Huda Al-Harbi,0522000967,0522000968,Accountant\nMr.,Ahmad Al-Zahrani,0522000943,,Driver')
  assert.deepEqual(uses, ['skip', 'name', 'mobile', 'skip', 'title'])
})

test('the name of the company or of a department above the list is not the row of headings', () => {
  const body = 'الاسم,المسمى الوظيفي,الجوال\nهدى الوراق,محاسبة,0522000981\nخالد الحداد,سائق,0522000982'
  for (const title of [
    'شركة غيمة للمظلات,,', 'إدارة الموارد البشرية,,', 'شركة غيمة للمظلات,,\nقسم المبيعات,,\n,,',
    'القسم: المبيعات,التاريخ: ديسمبر,', 'Company: Ghaima Shades,,', 'شركة غيمة,شركة غيمة,شركة غيمة',
  ]) {
    const { people: list, uses } = people(`${title}\n${body}`)
    assert.deepEqual([list.map(person => person.nameAr), uses], [['هدى الوراق', 'خالد الحداد'], ['name', 'title', 'mobile']], title)
  }
  const { people: list } = people('هدى الوراق,محاسبة,0522000981\nخالد الحداد,مدير القسم,0522000982\nريم الكيال,مديرة الإدارة,قسم المبيعات')
  assert.equal(list.length, 3, 'a list without headings: a row full of known words is still a person')
})

test('headings between the people and notes below them are no people', () => {
  const rows = [
    'الاسم,Name,المسمى الوظيفي,الجوال', 'قسم المبيعات,,,', 'هدى الوراق,Huda Al-Warraq,مديرة,0522000981',
    'قسم المستودع,قسم المستودع,قسم المستودع,قسم المستودع', 'Warehouse Department,,,',
    'خالد الحداد,Khalid Al-Haddad,سائق,0522000982', 'ريم الكيال,,,', '64,,,', 'إعداد: هدى الوراق,,مديرة,اعتماد المدير: .......',
  ]
  const { people: list, leftOut } = people(rows.join('\n'))
  assert.deepEqual(
    list.map(person => person.nameAr),
    ['هدى الوراق', 'خالد الحداد', 'ريم الكيال'],
    'a person with nothing but a name is a person')
  assert.deepEqual(leftOut.map(({ row, why }) => `${row} ${why}`), [
    '2 no-person', '4 no-person', '5 no-person', '8 no-name', '9 no-person',
  ])
  assert.deepEqual(people('الاسم\nقسم المبيعات\nهدى الوراق').people.length, 2, 'names only: nothing tells a department from a person')
})

test('"there is none" is an empty cell, and a stretched name is written as usual', () => {
  const { people: list } = people('الاسم,Name,الجوال,البريد الإلكتروني\nمحـــمد الكيّـال,Na Li,لا يوجد,N/A\nهدى الوراق,Huda,-,NA\nخالد الحداد,Khalid,0522000981,لايوجد')
  assert.deepEqual(list, [
    { id: 'p1', nameAr: 'محمد الكيّال', nameEn: 'Na Li' },
    { id: 'p2', nameAr: 'هدى الوراق', nameEn: 'Huda' },
    { id: 'p3', nameAr: 'خالد الحداد', nameEn: 'Khalid', mobile: '0522000981' },
  ])
})

test('the number or the point in front of a name belongs to the list and not to the person', () => {
  const names = (text: string) => people(text).people.map(({ nameAr, nameEn }) => [nameAr, nameEn].filter(Boolean).join(' + '))
  assert.deepEqual(names('1. Huda Al-Warraq\n2) Ahmad Al-Khayyat\n13 - Na Li'), ['Huda Al-Warraq', 'Ahmad Al-Khayyat', 'Na Li'])
  assert.deepEqual(names('١- هدى الوراق\n٢ - أحمد الخياط'), ['هدى الوراق', 'أحمد الخياط'])
  assert.deepEqual(names('• Huda Al-Warraq\n- هدى الوراق'), ['Huda Al-Warraq', 'هدى الوراق'])
  assert.deepEqual(names('الاسم\tالجوال\n1- هدى الوراق - Huda Al-Warraq\t0522000967'), ['هدى الوراق + Huda Al-Warraq'])
  assert.deepEqual(names('Name\n3M Huda\n(Reem) Al-Sarhan'), ['3M Huda', '(Reem) Al-Sarhan'], 'nothing else is taken away')
})

test('an address out of a mail program: only the address stays', () => {
  const cells = [
    'Huda Al-Warraq <huda@example.com>', 'mailto:ahmad@example.com', 'lina@example.com;', '<reem@example.com>', 'ziad@example.com',
  ]
  const typed = ['omar@example,com', 'nadia @example.com', 'a@example.com; b@example.com'] // the page asks about these
  const { people: list } = people(['Name\tE-mail', ...[...cells, ...typed].map(cell => `Huda\t${cell}`)].join('\n'))
  assert.deepEqual(
    list.map(({ email }) => email),
    ['huda@example.com', 'ahmad@example.com', 'lina@example.com', 'reem@example.com', 'ziad@example.com', ...typed])
})

test('rows that are not people are left out and reported', () => {
  const { people: list, leftOut } = people('الاسم,الجوال\nهدى الحربي,0522000967\nالاسم,الجوال\n-,\nأحمد الزهراني,0522000943\nالإجمالي,2')
  assert.equal(list.length, 2)
  assert.deepEqual(leftOut, [{ row: 3, why: 'heading-again' }, { row: 4, why: 'no-name' }, { row: 6, why: 'total' }])
  // The list begins in the second column, and somebody has the same name in both
  const further = people(',Name,Name AR\n,Priya,Priya\n,Huda,هدى\n,Name,Name AR')
  assert.deepEqual(further.people.map(({ nameEn }) => nameEn), ['Priya', 'Huda'])
  assert.deepEqual(further.leftOut, [{ row: 4, why: 'heading-again' }])
})

test('a department that is called Total Quality is no sum, and a sum is no person', () => {
  const { people: list, leftOut } = people([
    'Department\tName\tMobile', 'Total Quality Management\tHuda Al-Warraq\t0522000967', 'Sales\tMajed Al-Khayyat\t0522000968',
    'Total Rewards\tSara Al-Own\t', 'العدد والآلات\t\t0522000970', 'Total\t64 employees\t64', 'المجموع\t64 موظفًا\t', 'Total Rewards\t\t',
  ].join('\n'))
  assert.deepEqual(list.map(({ nameEn, mobile }) => nameEn ?? mobile), ['Huda Al-Warraq', 'Majed Al-Khayyat', 'Sara Al-Own', '0522000970'])
  assert.deepEqual(leftOut.map(({ row }) => row), [6, 7, 8])
  assert.equal(people('Name\tMobile\nTotal\t64\nCount Hill\t0522000967').people.length, 1)
})
