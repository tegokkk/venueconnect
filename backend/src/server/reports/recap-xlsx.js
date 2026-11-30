import { deflateRawSync } from 'node:zlib';

function escapeXml(value) {
  return String(value ?? '')
    // Strip illegal XML 1.0 control characters so Excel never rejects the sheet
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeSpreadsheetText(value) {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function columnLetter(index) {
  let n = index + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

// CRC-32 table for ZIP archive entries
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawBuf = Buffer.isBuffer(entry.content) ? entry.content : Buffer.from(entry.content, 'utf8');
    const compressedBuf = deflateRawSync(rawBuf, { level: 6 });
    const checksum = crc32(rawBuf);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressedBuf.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressedBuf);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8); // flags
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12); // mod time
    centralHeader.writeUInt16LE(0x5421, 14); // mod date
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressedBuf.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra len
    centralHeader.writeUInt16LE(0, 32); // comment len
    centralHeader.writeUInt16LE(0, 34); // disk start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressedBuf.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

// Style indices in xl/styles.xml:
// 0 = normal text
// 1 = title bold (14pt dark ink)
// 2 = subtitle / metadata (10pt muted)
// 3 = table header (bold white on #245C4D fill + border)
// 4 = data cell bordered text
// 5 = data cell bordered integer
// 6 = data cell bordered zebra text (#F8F9F7)
// 7 = data cell bordered zebra integer (#F8F9F7)
// 8 = section heading bold (11pt #173B32)
// 9 = total row bold bordered (#E8F2EE)
// 10 = total row bold bordered integer (#E8F2EE)

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="5">
    <font><sz val="10"/><color rgb="FF17191B"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF17191B"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF505759"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF173B32"/><name val="Calibri"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF245C4D"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8F9F7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8F2EE"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD9DFD9"/></left>
      <right style="thin"><color rgb="FFD9DFD9"/></right>
      <top style="thin"><color rgb="FFD9DFD9"/></top>
      <bottom style="thin"><color rgb="FFD9DFD9"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="11">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="3" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="3" fontId="4" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;
}

function buildWorksheetXml(rows, colWidths = []) {
  const colsXml = colWidths.length
    ? `<cols>${colWidths
        .map(
          (width, idx) =>
            `<col min="${idx + 1}" max="${idx + 1}" width="${width}" customWidth="1"/>`
        )
        .join('')}</cols>`
    : '';

  const rowsXml = rows
    .map((row, rowIdx) => {
      const rNum = rowIdx + 1;
      const heightAttr = row.height ? ` ht="${row.height}" customHeight="1"` : '';
      const cellsXml = (row.cells || [])
        .map((cell, colIdx) => {
          if (cell == null) return '';
          const ref = `${columnLetter(colIdx)}${rNum}`;
          const value = typeof cell === 'object' && !Array.isArray(cell) ? cell.v : cell;
          const style = typeof cell === 'object' && !Array.isArray(cell) && cell.s != null ? cell.s : 0;
          if (typeof value === 'number' && Number.isFinite(value)) {
            return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
        })
        .join('');
      return `<row r="${rNum}"${heightAttr}>${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;
}

const PERIOD_TITLE_MAP = {
  week: 'Perminggu (8 Minggu Terakhir)',
  month: 'Perbulan (Januari - Desember)',
  year: 'Pertahun (5 Tahun Terakhir)'
};

const STATUS_ID_MAP = {
  DRAFT: 'Draf',
  SUBMITTED: 'Menunggu Tinjauan',
  UNDER_REVIEW: 'Sedang Ditinjau',
  REVISION_REQUESTED: 'Perlu Perbaikan',
  AWAITING_APPROVAL: 'Menunggu Persetujuan',
  AWAITING_PAYMENT: 'Disetujui, Menunggu Pembayaran',
  CONFIRMED: 'Terkonfirmasi',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan',
  COMPLETED: 'Selesai',
  EXPIRED: 'Kedaluwarsa'
};

const CATEGORY_ID_MAP = {
  MAHASISWA: 'Mahasiswa Polinela',
  DOSEN_PEGAWAI: 'Dosen / Pegawai',
  UMUM: 'Masyarakat Umum'
};

function formatWib(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta'
  }).format(d) + ' WIB';
}

export function generateRecapXlsx(recap) {
  const scopeLabel = recap.selectedBuilding ? recap.selectedBuilding.name : 'Seluruh Gedung';
  const shortPeriodLabel =
    recap.period === 'week' ? 'Perminggu' : recap.period === 'month' ? 'Perbulan' : 'Pertahun';
  const periodTitle = PERIOD_TITLE_MAP[recap.period] || recap.period;
  const generatedLabel = formatWib(recap.generatedAt || new Date().toISOString());
  const totals = recap.totals || {};

  // Sheet 1: Ringkasan & Tren Periode
  const sheet1Rows = [
    { height: 24, cells: [{ v: `REKAP PEMINJAMAN - ${scopeLabel.toUpperCase()} (${shortPeriodLabel.toUpperCase()})`, s: 1 }] },
    { cells: [{ v: 'VenueConnect - Subbagian Rumah Tangga Politeknik Negeri Lampung', s: 2 }] },
    { cells: [] },
    { cells: [{ v: 'Cakupan Gedung', s: 8 }, { v: scopeLabel, s: 0 }] },
    { cells: [{ v: 'Jangka Periode', s: 8 }, { v: `${periodTitle} (${recap.periodLabel || '-'})`, s: 0 }] },
    { cells: [{ v: 'Waktu Cetak', s: 8 }, { v: generatedLabel, s: 0 }] },
    { cells: [] },
    { cells: [{ v: 'RINGKASAN UTAMA', s: 8 }] },
    {
      height: 22,
      cells: [
        { v: 'Indikator', s: 3 },
        { v: 'Jumlah', s: 3 },
        { v: 'Keterangan', s: 3 }
      ]
    },
    { cells: [{ v: 'Total Melakukan Peminjaman', s: 4 }, { v: totals.totalBookings ?? 0, s: 5 }, { v: `Total pengajuan non-draf pada ${scopeLabel}`, s: 4 }] },
    { cells: [{ v: 'Peminjaman Internal', s: 6 }, { v: totals.internalCount ?? 0, s: 7 }, { v: 'Sivitas akademika (Mahasiswa / Dosen & Pegawai)', s: 6 }] },
    { cells: [{ v: 'Penyewaan Umum', s: 4 }, { v: totals.rentalCount ?? 0, s: 5 }, { v: 'Penyewa eksternal / masyarakat umum', s: 4 }] },
    { cells: [{ v: 'Jumlah Peminjam Unik (Akun)', s: 6 }, { v: totals.uniqueRequesters ?? 0, s: 7 }, { v: 'Akun pemohon berbeda yang mengajukan', s: 6 }] },
    { cells: [{ v: 'Disetujui / Selesai', s: 4 }, { v: totals.confirmedCount ?? 0, s: 5 }, { v: 'Status Terkonfirmasi atau Selesai', s: 4 }] },
    { cells: [{ v: 'Dalam Antrean / Proses', s: 6 }, { v: totals.pendingCount ?? 0, s: 7 }, { v: 'Menunggu tinjauan, persetujuan, atau pembayaran', s: 6 }] },
    { cells: [] },
    { cells: [{ v: `TREN PEMINJAMAN (${periodTitle.toUpperCase()})`, s: 8 }] },
    {
      height: 22,
      cells: [
        { v: 'Periode', s: 3 },
        { v: 'Total Peminjaman', s: 3 },
        { v: 'Peminjaman Internal', s: 3 },
        { v: 'Penyewaan Umum', s: 3 },
        { v: 'Disetujui / Selesai', s: 3 },
        { v: 'Peminjam Unik', s: 3 }
      ]
    }
  ];

  (recap.series || []).forEach((item, idx) => {
    const zebra = idx % 2 === 1;
    const tStyle = zebra ? 6 : 4;
    const nStyle = zebra ? 7 : 5;
    sheet1Rows.push({
      cells: [
        { v: item.fullLabel || item.shortLabel, s: tStyle },
        { v: item.count ?? 0, s: nStyle },
        { v: item.internalCount ?? 0, s: nStyle },
        { v: item.rentalCount ?? 0, s: nStyle },
        { v: item.confirmedCount ?? 0, s: nStyle },
        { v: item.uniqueRequesters ?? 0, s: nStyle }
      ]
    });
  });

  sheet1Rows.push({
    height: 20,
    cells: [
      { v: 'TOTAL', s: 9 },
      { v: totals.totalBookings ?? 0, s: 10 },
      { v: totals.internalCount ?? 0, s: 10 },
      { v: totals.rentalCount ?? 0, s: 10 },
      { v: totals.confirmedCount ?? 0, s: 10 },
      { v: totals.uniqueRequesters ?? 0, s: 10 }
    ]
  });

  // Sheet 2: Rekap Tiap Gedung (untuk Seluruh Gedung) atau Rekap Kategori Pemohon (untuk 1 Gedung)
  let sheet2Rows;
  let sheet2Name;
  let sheet2Widths;

  if (recap.selectedBuilding) {
    sheet2Name = 'Rekap Kategori';
    sheet2Widths = [6, 34, 20, 14];
    const byCat = totals.byCategory || {};
    const totalB = totals.totalBookings || 0;
    const catRows = [
      { label: 'Mahasiswa Polinela', count: byCat.MAHASISWA ?? 0 },
      { label: 'Dosen / Pegawai', count: byCat.DOSEN_PEGAWAI ?? 0 },
      { label: 'Masyarakat Umum (Sewa)', count: byCat.UMUM ?? 0 }
    ];
    sheet2Rows = [
      { height: 24, cells: [{ v: `RINGKASAN KATEGORI PEMOHON - ${scopeLabel.toUpperCase()}`, s: 1 }] },
      { cells: [{ v: `Periode: ${periodTitle} (${recap.periodLabel || '-'})`, s: 2 }] },
      { cells: [] },
      {
        height: 22,
        cells: [
          { v: 'No', s: 3 },
          { v: 'Kategori Pemohon', s: 3 },
          { v: 'Jumlah Peminjaman', s: 3 },
          { v: 'Porsi (%)', s: 3 }
        ]
      }
    ];
    catRows.forEach((c, idx) => {
      const zebra = idx % 2 === 1;
      const tStyle = zebra ? 6 : 4;
      const nStyle = zebra ? 7 : 5;
      const pct = totalB > 0 ? Math.round((c.count / totalB) * 1000) / 10 : 0;
      sheet2Rows.push({
        cells: [
          { v: idx + 1, s: nStyle },
          { v: c.label, s: tStyle },
          { v: c.count, s: nStyle },
          { v: `${pct}%`, s: tStyle }
        ]
      });
    });
    sheet2Rows.push({
      height: 20,
      cells: [
        { v: '', s: 9 },
        { v: 'TOTAL', s: 9 },
        { v: totalB, s: 10 },
        { v: totalB > 0 ? '100%' : '0%', s: 9 }
      ]
    });
  } else {
    sheet2Name = 'Rekap Tiap Gedung';
    sheet2Widths = [6, 36, 18, 20, 18, 18, 15, 12];
    sheet2Rows = [
      { height: 24, cells: [{ v: 'REKAPITULASI PEMINJAMAN TIAP GEDUNG', s: 1 }] },
      { cells: [{ v: `Periode: ${periodTitle} (${recap.periodLabel || '-'}) · Cakupan Aktif: ${scopeLabel}`, s: 2 }] },
      { cells: [] },
      {
        height: 22,
        cells: [
          { v: 'No', s: 3 },
          { v: 'Nama Gedung / Ruang', s: 3 },
          { v: 'Total Peminjaman', s: 3 },
          { v: 'Peminjaman Internal', s: 3 },
          { v: 'Penyewaan Umum', s: 3 },
          { v: 'Disetujui / Selesai', s: 3 },
          { v: 'Peminjam Unik', s: 3 },
          { v: 'Porsi (%)', s: 3 }
        ]
      }
    ];

    const buildingRows = recap.byBuilding || [];
    buildingRows.forEach((b, idx) => {
      const zebra = idx % 2 === 1;
      const tStyle = zebra ? 6 : 4;
      const nStyle = zebra ? 7 : 5;
      sheet2Rows.push({
        cells: [
          { v: idx + 1, s: nStyle },
          { v: b.name, s: tStyle },
          { v: b.count ?? 0, s: nStyle },
          { v: b.internalCount ?? 0, s: nStyle },
          { v: b.rentalCount ?? 0, s: nStyle },
          { v: b.confirmedCount ?? 0, s: nStyle },
          { v: b.uniqueRequesters ?? 0, s: nStyle },
          { v: `${b.percentage ?? 0}%`, s: tStyle }
        ]
      });
    });

    sheet2Rows.push({
      height: 20,
      cells: [
        { v: '', s: 9 },
        { v: 'TOTAL', s: 9 },
        { v: buildingRows.reduce((s, b) => s + (b.count || 0), 0), s: 10 },
        { v: buildingRows.reduce((s, b) => s + (b.internalCount || 0), 0), s: 10 },
        { v: buildingRows.reduce((s, b) => s + (b.rentalCount || 0), 0), s: 10 },
        { v: buildingRows.reduce((s, b) => s + (b.confirmedCount || 0), 0), s: 10 },
        { v: totals.uniqueRequesters ?? 0, s: 10 },
        { v: buildingRows.length ? '100%' : '0%', s: 9 }
      ]
    });
  }

  // Sheet 3: Rincian Peminjaman
  const sheet3Rows = [
    { height: 24, cells: [{ v: `DAFTAR RINCIAN PENGAJUAN - ${scopeLabel.toUpperCase()} (${shortPeriodLabel.toUpperCase()})`, s: 1 }] },
    { cells: [{ v: `Gedung: ${scopeLabel} · Periode: ${periodTitle} (${recap.periodLabel || '-'})`, s: 2 }] },
    { cells: [] },
    {
      height: 22,
      cells: [
        { v: 'No', s: 3 },
        { v: 'Kode Referensi', s: 3 },
        { v: 'Tanggal Pengajuan (WIB)', s: 3 },
        { v: 'Gedung / Ruang', s: 3 },
        { v: 'Nama Kegiatan', s: 3 },
        { v: 'Jenis', s: 3 },
        { v: 'Kategori Pemohon', s: 3 },
        { v: 'Nama Pemohon', s: 3 },
        { v: 'Email Pemohon', s: 3 },
        { v: 'Jadwal Mulai (WIB)', s: 3 },
        { v: 'Jadwal Selesai (WIB)', s: 3 },
        { v: 'Peserta', s: 3 },
        { v: 'Status', s: 3 }
      ]
    }
  ];

  const bookings = recap.bookings || [];
  if (bookings.length === 0) {
    sheet3Rows.push({
      cells: [{ v: 'Belum ada data pengajuan pada periode dan gedung terpilih.', s: 4 }]
    });
  } else {
    bookings.forEach((row, idx) => {
      const zebra = idx % 2 === 1;
      const tStyle = zebra ? 6 : 4;
      const nStyle = zebra ? 7 : 5;
      sheet3Rows.push({
        cells: [
          { v: idx + 1, s: nStyle },
          { v: safeSpreadsheetText(row.publicReference || '-'), s: tStyle },
          { v: formatWib(row.createdAt), s: tStyle },
          { v: safeSpreadsheetText(row.building?.name || '-'), s: tStyle },
          { v: safeSpreadsheetText(row.eventName || '-'), s: tStyle },
          { v: row.bookingType === 'RENTAL' ? 'Penyewaan Umum' : 'Peminjaman Internal', s: tStyle },
          { v: CATEGORY_ID_MAP[row.applicantCategory] || row.applicantCategory || '-', s: tStyle },
          { v: safeSpreadsheetText(row.requester?.name || '-'), s: tStyle },
          { v: safeSpreadsheetText(row.requester?.email || '-'), s: tStyle },
          { v: formatWib(row.startsAt), s: tStyle },
          { v: formatWib(row.endsAt), s: tStyle },
          { v: row.attendeeCount ?? 0, s: nStyle },
          { v: STATUS_ID_MAP[row.status] || row.status || '-', s: tStyle }
        ]
      });
    });
  }

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Ringkasan &amp; Tren" sheetId="1" r:id="rId1"/>
    <sheet name="${escapeXml(sheet2Name)}" sheetId="2" r:id="rId2"/>
    <sheet name="Rincian Peminjaman" sheetId="3" r:id="rId3"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildZip([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: buildStylesXml() },
    {
      name: 'xl/worksheets/sheet1.xml',
      content: buildWorksheetXml(sheet1Rows, [32, 18, 22, 18, 18, 16])
    },
    {
      name: 'xl/worksheets/sheet2.xml',
      content: buildWorksheetXml(sheet2Rows, sheet2Widths)
    },
    {
      name: 'xl/worksheets/sheet3.xml',
      content: buildWorksheetXml(sheet3Rows, [6, 22, 22, 28, 34, 20, 20, 26, 28, 22, 22, 10, 26])
    }
  ]);
}
