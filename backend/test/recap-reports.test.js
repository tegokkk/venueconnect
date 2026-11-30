import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';

import { generateRecapPdf } from '../src/server/reports/recap-pdf.js';
import { generateRecapXlsx } from '../src/server/reports/recap-xlsx.js';

function parseZipEntries(buffer) {
  assert.equal(buffer.readUInt32LE(0), 0x04034b50, 'XLSX must begin with ZIP local header signature');
  const entries = new Map();
  let offset = 0;
  while (offset + 4 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const name = buffer.subarray(nameStart, nameStart + nameLength).toString('utf8');
    const dataStart = nameStart + nameLength + extraLength;
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
    const content = inflateRawSync(compressed).toString('utf8');
    entries.set(name, content);
    offset = dataStart + compressedSize;
  }
  return entries;
}

function makeFixture({ period = 'month', selectedBuilding = null, bookingCount = 3 } = {}) {
  const bookings = Array.from({ length: bookingCount }, (_, idx) => ({
    id: `booking-${idx + 1}`,
    publicReference: `BK-2026-00${idx + 1}`,
    eventName: `Seminar Nasional Polinela #${idx + 1}`,
    bookingType: idx % 2 === 0 ? 'INTERNAL' : 'RENTAL',
    applicantCategory: idx % 2 === 0 ? 'MAHASISWA' : 'UMUM',
    status: idx % 2 === 0 ? 'CONFIRMED' : 'COMPLETED',
    attendeeCount: 80 + idx * 10,
    startsAt: '2026-11-12T01:00:00.000Z',
    endsAt: '2026-11-12T05:00:00.000Z',
    createdAt: '2026-11-10T04:15:00.000Z',
    building: { id: 'b-gsg', name: selectedBuilding?.name || 'Gedung GSG', slug: 'gedung-gsg' },
    requester: { id: `u-${idx + 1}`, name: `Pemohon ${idx + 1}`, email: `user${idx + 1}@polinela.ac.id` }
  }));

  return {
    generatedAt: '2026-11-30T02:20:00.000Z',
    period,
    periodLabel: period === 'week' ? '12 Okt - 6 Des 2026' : period === 'year' ? 'Tahun 2022 - 2026' : 'Januari - Desember 2026',
    buildingId: selectedBuilding?.id || 'ALL',
    selectedBuilding,
    totals: {
      totalBookings: bookingCount,
      internalCount: Math.ceil(bookingCount / 2),
      rentalCount: Math.floor(bookingCount / 2),
      uniqueRequesters: bookingCount,
      confirmedCount: bookingCount,
      pendingCount: 0
    },
    series: [
      {
        key: '2026-11',
        shortLabel: 'Nov',
        fullLabel: 'November 2026',
        count: bookingCount,
        internalCount: Math.ceil(bookingCount / 2),
        rentalCount: Math.floor(bookingCount / 2),
        confirmedCount: bookingCount,
        uniqueRequesters: bookingCount
      }
    ],
    byBuilding: [
      {
        buildingId: 'b-gsg',
        name: 'Gedung GSG',
        slug: 'gedung-gsg',
        internalLoanEnabled: true,
        publicRentalEnabled: true,
        count: bookingCount,
        internalCount: Math.ceil(bookingCount / 2),
        rentalCount: Math.floor(bookingCount / 2),
        confirmedCount: bookingCount,
        uniqueRequesters: bookingCount,
        percentage: 100
      }
    ],
    bookings
  };
}

test('generateRecapPdf produces a valid multi-page PDF 1.4 document for all periods and building scopes', () => {
  for (const period of ['week', 'month', 'year']) {
    const pdfAll = generateRecapPdf(makeFixture({ period, selectedBuilding: null, bookingCount: 45 }));
    const textAll = pdfAll.toString('latin1');
    assert.ok(textAll.startsWith('%PDF-1.4\n'), `PDF (${period}) must start with %PDF-1.4`);
    assert.ok(textAll.includes('xref\n'), `PDF (${period}) must include xref table`);
    assert.ok(textAll.trimEnd().endsWith('%%EOF'), `PDF (${period}) must end with %%EOF`);
    assert.ok(textAll.includes('Seluruh Gedung'), 'PDF should show Seluruh Gedung scope');
    assert.ok(textAll.includes('Halaman 2 dari'), '45 rows should trigger multi-page PDF pagination');
    assert.ok(textAll.includes('BK-2026-001'), 'PDF should include booking references');
  }

  const pdfSingle = generateRecapPdf(
    makeFixture({ period: 'week', selectedBuilding: { id: 'b-gsg', name: 'Gedung GSG', slug: 'gedung-gsg' }, bookingCount: 2 })
  );
  const textSingle = pdfSingle.toString('latin1');
  assert.ok(textSingle.includes('REKAP PEMINJAMAN - GEDUNG GSG \\(PERMINGGU\\)'), 'Single-building PDF title should reflect Gedung GSG & Perminggu');
  assert.ok(textSingle.includes('Ringkasan Peminjaman Gedung GSG per Kategori Pemohon'), 'Single-building PDF should show category breakdown for selected building');
  assert.ok(textSingle.includes('Halaman 1 dari 1'), 'Short single-building PDF fits on 1 page');
});

test('generateRecapXlsx produces a valid multi-sheet OOXML workbook (.xlsx)', () => {
  const xlsx = generateRecapXlsx(makeFixture({ period: 'year', selectedBuilding: null, bookingCount: 4 }));
  const entries = parseZipEntries(xlsx);

  for (const required of [
    '[Content_Types].xml',
    '_rels/.rels',
    'xl/workbook.xml',
    'xl/_rels/workbook.xml.rels',
    'xl/styles.xml',
    'xl/worksheets/sheet1.xml',
    'xl/worksheets/sheet2.xml',
    'xl/worksheets/sheet3.xml'
  ]) {
    assert.ok(entries.has(required), `XLSX archive must contain ${required}`);
  }

  assert.ok(entries.get('xl/workbook.xml').includes('Ringkasan &amp; Tren'));
  assert.ok(entries.get('xl/workbook.xml').includes('Rekap Tiap Gedung'));
  assert.ok(entries.get('xl/workbook.xml').includes('Rincian Peminjaman'));
  assert.ok(entries.get('xl/worksheets/sheet1.xml').includes('Seluruh Gedung'));
  assert.ok(entries.get('xl/worksheets/sheet2.xml').includes('Gedung GSG'));
  assert.ok(entries.get('xl/worksheets/sheet3.xml').includes('BK-2026-001'));
  assert.ok(entries.get('xl/worksheets/sheet3.xml').includes('Seminar Nasional Polinela #1'));

  const xlsxSingle = generateRecapXlsx(
    makeFixture({ period: 'week', selectedBuilding: { id: 'b-gsg', name: 'Gedung GSG', slug: 'gedung-gsg' }, bookingCount: 1 })
  );
  const singleEntries = parseZipEntries(xlsxSingle);
  assert.ok(singleEntries.get('xl/workbook.xml').includes('Rekap Kategori'));
  assert.ok(singleEntries.get('xl/worksheets/sheet1.xml').includes('REKAP PEMINJAMAN - GEDUNG GSG (PERMINGGU)'));
  assert.ok(singleEntries.get('xl/worksheets/sheet2.xml').includes('RINGKASAN KATEGORI PEMOHON - GEDUNG GSG'));
});

test('generateRecapXlsx neutralizes spreadsheet formula injection and strips invalid XML control chars', () => {
  const fixture = makeFixture({ period: 'week', selectedBuilding: null, bookingCount: 1 });
  fixture.bookings[0].eventName = "=CMD|'/C calc'!A0\x00\x0BTest";
  fixture.bookings[0].requester.name = '+Admin@Evil';
  const xlsx = generateRecapXlsx(fixture);
  const entries = parseZipEntries(xlsx);
  const sheet3 = entries.get('xl/worksheets/sheet3.xml');

  assert.ok(!/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(sheet3), 'XLSX XML must not contain illegal XML 1.0 control chars');
  assert.ok(sheet3.includes('&apos;=CMD|&apos;/C calc&apos;!A0Test'), 'Formula-like eventName must be prefixed with apostrophe');
  assert.ok(sheet3.includes('&apos;+Admin@Evil'), 'Formula-like requester name must be prefixed with apostrophe');
});
