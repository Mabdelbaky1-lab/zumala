// Five lists the way real offices have them, all invented: what somebody types over the years, and never thought that a program would
// read. Each one is a sheet, row by row.
type Rows = string[][]

/** A clinic: room for a logo, the name of the house across the sheet, and departments whose cell is merged over all their people. */
const clinic: Rows = [
  ['', '', '', '', ''],
  ['', '', '', '', ''],
  ['عيادات واحة المثال', '', '', '', ''],
  ['آخر تحديث: ديسمبر', '', '', '', ''],
  ['القسم', 'م', 'الاسم', 'الوظيفة', 'رقم التواصل'],
  ['الاستقبال', '1', 'هدى الوراق', 'مسؤولة استقبال', '٠٥٢٢٠٠٠١٠١'],
  ['', '2', 'ماجد الخياط', 'موظف استقبال', '٠٥٢ ٢٠٠ ٠١٠٢'],
  ['التمريض', '3', 'ريم السرحان', 'رئيسة التمريض', '+٩٦٦٥٢٢٠٠٠١٠٣'],
  ['', '4', 'لمى الدباغ', 'ممرضة', '٠٥٢٢٠٠٠١٠'],
  ['', '5', 'عبير النجار', 'ممرضة', '٠٥٢٢٠٠٠١٠٥'],
]

/** Printed from the pay program: everything in capitals, the family name first, and the bank account beside the phone. */
const payroll: Rows = [
  ['EMP CODE', 'EMPLOYEE NAME', 'DESIGNATION', 'IBAN', 'MOB NO', 'BASIC SALARY'],
  ['E-0007', 'AL-WARRAQ, HUDA', 'OPERATIONS MANAGER', 'SA00 0000 0000 0000 0000 0001', '00966522000201', '9000'],
  ['E-0008', 'AL-KHAYYAT, MAJED', 'SALES MANAGER', 'SA00 0000 0000 0000 0000 0002', '966522000202', '8500'],
  ['E-0009', 'DIZON, ROWENA', 'OFFICE COORDINATOR', 'SA00 0000 0000 0000 0000 0003', '522000203', '5000'],
  ['E-0010', 'THAPA, RAMESH', 'RIGGER', 'SA00 0000 0000 0000 0000 0004', '052-200-0204', '3500'],
  ['', '', '', '', 'TOTAL', '26000'],
]

/** A workshop: two people in one cell, two numbers in another, and a dash wherever nothing is known. */
const workshop: Rows = [
  ['Name', 'Job', 'Phone'],
  ['Huda Al-Warraq / Majed Al-Khayyat', 'Front desk', '0522000301 / 0522000302'],
  ['Ramesh Thapa', 'Rigger', '0522000303'],
  ['Tomas Reyes', '-', '-'],
  ['Nadir Baksh', 'Rigger', '0522000305 (WhatsApp)'],
]

/** A school: a name in four columns, a number of the state, an empty row after everybody, and notes that are for nobody else. */
const school: Rows = [
  ['مدرسة المثال الأهلية', '', '', '', '', '', ''],
  ['الرقم الوظيفي', 'الاسم الأول', 'اسم الأب', 'اسم الجد', 'العائلة', 'رقم الهوية', 'ملاحظات'],
  ['501', 'هدى', 'صالح', 'ناصر', 'الوراق', '1000000501', 'إجازة'],
  ['', '', '', '', '', '', ''],
  ['502', 'ماجد', 'علي', '', 'الخياط', '1000000502', ''],
  ['', '', '', '', '', '', ''],
  ['503', 'ريم', 'سعد', 'فهد', 'السرحان', '1000000503', 'نقل'],
  ['', '', '', '', '', '', ''],
  ['العدد', '3', '', '', '', '', ''],
]

/** Copied out of a chat: a greeting, numbers in front of the names, no headings. */
export const CHAT = `1. هدى الوراق 0522000401
2. ماجد الخياط 0522000402
3. ريم السرحان ٠٥٢٢٠٠٠٤٠٣
4. لمى الدباغ 052 200 0404`

export const OFFICES = { clinic, payroll, workshop, school }
