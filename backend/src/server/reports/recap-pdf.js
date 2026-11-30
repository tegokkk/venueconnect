// Zero-dependency PDF 1.4 generator for VenueConnect Polinela booking recap reports.
// Uses standard PDF Type1 fonts (Helvetica & Helvetica-Bold) and A4 portrait layout (595.28 x 841.89 pt).

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const MARGIN_TOP = 42;
const MARGIN_BOTTOM = 46;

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
  AWAITING_PAYMENT: 'Menunggu Pembayaran',
  CONFIRMED: 'Terkonfirmasi',
  REJECTED: 'Ditolak',
  CANCELLED: 'Dibatalkan',
  COMPLETED: 'Selesai',
  EXPIRED: 'Kedaluwarsa'
};

function sanitizePdfText(input) {
  return String(input ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00B7/g, '|')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateText(text, maxChars) {
  const clean = String(text ?? '').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 3))}...`;
}

function formatWib(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '-';
  return (
    new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta'
    }).format(d) + ' WIB'
  );
}

function fmtNum(val) {
  return new Intl.NumberFormat('id-ID').format(val ?? 0);
}

class PdfDocBuilder {
  constructor() {
    this.pages = [];
    this.currentOps = [];
    this.y = PAGE_HEIGHT - MARGIN_TOP;
    this.newPage();
  }

  newPage() {
    if (this.currentOps.length > 0) {
      this.pages.push(this.currentOps);
    }
    this.currentOps = [];
    this.y = PAGE_HEIGHT - MARGIN_TOP;
  }

  ensureSpace(neededHeight, onNewPage) {
    if (this.y - neededHeight < MARGIN_BOTTOM) {
      this.newPage();
      if (onNewPage) onNewPage();
    }
  }

  rect(x, yBottom, w, h, { fill = null, stroke = null, lineWidth = 0.6 } = {}) {
    const ops = ['q'];
    if (fill) ops.push(`${fill[0]} ${fill[1]} ${fill[2]} rg`);
    if (stroke) ops.push(`${stroke[0]} ${stroke[1]} ${stroke[2]} RG ${lineWidth} w`);
    ops.push(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re`);
    if (fill && stroke) ops.push('B');
    else if (fill) ops.push('f');
    else if (stroke) ops.push('S');
    ops.push('Q');
    this.currentOps.push(ops.join(' '));
  }

  line(x1, y1, x2, y2, color = [0.85, 0.87, 0.85], width = 0.6) {
    this.currentOps.push(
      `q ${color[0]} ${color[1]} ${color[2]} RG ${width} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`
    );
  }

  text(str, x, yBaseline, { size = 9, bold = false, color = [0.09, 0.1, 0.11], align = 'left' } = {}) {
    const plain = String(str ?? '')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u00B7/g, '|')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
    const safe = sanitizePdfText(plain);
    const fontKey = bold ? 'F2' : 'F1';
    let drawX = x;
    if (align === 'right') {
      const approxWidth = plain.length * size * (bold ? 0.54 : 0.5);
      drawX = x - approxWidth;
    } else if (align === 'center') {
      const approxWidth = plain.length * size * (bold ? 0.54 : 0.5);
      drawX = x - approxWidth / 2;
    }
    this.currentOps.push(
      `q BT /${fontKey} ${size} Tf ${color[0]} ${color[1]} ${color[2]} rg ${drawX.toFixed(2)} ${yBaseline.toFixed(2)} Td (${safe}) Tj ET Q`
    );
  }

  finalize() {
    if (this.currentOps.length > 0) {
      this.pages.push(this.currentOps);
      this.currentOps = [];
    }

    const totalPages = this.pages.length;
    // Append footer with page number to every page
    this.pages.forEach((ops, idx) => {
      const footerY = 24;
      ops.push(
        `q 0.85 0.87 0.85 RG 0.5 w ${MARGIN_X} ${footerY + 12} m ${(PAGE_WIDTH - MARGIN_X).toFixed(2)} ${footerY + 12} l S Q`
      );
      ops.push(
        `q BT /F1 7.5 Tf 0.38 0.42 0.42 rg ${MARGIN_X} ${footerY} Td (${sanitizePdfText(
          'VenueConnect Politeknik Negeri Lampung - Dokumen Rekapitulasi Resmi'
        )}) Tj ET Q`
      );
      const pageLabel = `Halaman ${idx + 1} dari ${totalPages}`;
      const rightX = PAGE_WIDTH - MARGIN_X - pageLabel.length * 7.5 * 0.52;
      ops.push(
        `q BT /F1 7.5 Tf 0.38 0.42 0.42 rg ${rightX.toFixed(2)} ${footerY} Td (${sanitizePdfText(pageLabel)}) Tj ET Q`
      );
    });

    // Build PDF objects:
    // 1: Catalog
    // 2: Pages
    // 3: Font F1 (Helvetica)
    // 4: Font F2 (Helvetica-Bold)
    // 5..: Page + Content stream pairs
    const objects = [];
    objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    const pageObjIds = [];
    for (let i = 0; i < totalPages; i += 1) {
      pageObjIds.push(5 + i * 2);
    }

    objects.push(
      `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`
    );
    objects.push(
      '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n'
    );
    objects.push(
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n'
    );

    this.pages.forEach((ops, idx) => {
      const pageId = 5 + idx * 2;
      const contentId = pageId + 1;
      const streamData = ops.join('\n');
      const streamByteLen = Buffer.byteLength(streamData, 'latin1');

      objects.push(
        `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
      );
      objects.push(
        `${contentId} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamData}\nendstream\nendobj\n`
      );
    });

    const header = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const parts = [Buffer.from(header, 'latin1')];
    const offsets = [0];
    let byteOffset = parts[0].length;

    for (const objStr of objects) {
      offsets.push(byteOffset);
      const buf = Buffer.from(objStr, 'latin1');
      parts.push(buf);
      byteOffset += buf.length;
    }

    const xrefStart = byteOffset;
    const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
    for (let i = 1; i <= objects.length; i += 1) {
      xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
    parts.push(Buffer.from(xrefLines.join('') + trailer, 'latin1'));

    return Buffer.concat(parts);
  }
}

export function generateRecapPdf(recap) {
  const doc = new PdfDocBuilder();
  const scopeLabel = recap.selectedBuilding ? recap.selectedBuilding.name : 'Seluruh Gedung';
  const periodTitle = PERIOD_TITLE_MAP[recap.period] || recap.period;
  const generatedLabel = formatWib(recap.generatedAt || new Date().toISOString());
  const totals = recap.totals || {};

  const BRAND = [0.141, 0.361, 0.302]; // #245C4D
  const BRAND_LIGHT = [0.91, 0.949, 0.933]; // #E8F2EE
  const INK = [0.09, 0.098, 0.106]; // #17191B
  const MUTED = [0.384, 0.416, 0.424]; // #626A6C
  const BORDER = [0.85, 0.875, 0.85]; // #D9DFD9
  const ZEBRA = [0.973, 0.976, 0.969]; // #F8F9F7
  const WHITE = [1, 1, 1];

  // 1. Header Banner
  const shortPeriodLabel =
    recap.period === 'week' ? 'Perminggu' : recap.period === 'month' ? 'Perbulan' : 'Pertahun';
  const bannerHeight = 56;
  doc.rect(MARGIN_X, doc.y - bannerHeight, CONTENT_WIDTH, bannerHeight, { fill: BRAND });
  doc.text(
    truncateText(`REKAP PEMINJAMAN - ${scopeLabel.toUpperCase()} (${shortPeriodLabel.toUpperCase()})`, 58),
    MARGIN_X + 14,
    doc.y - 23,
    {
      size: 12.5,
      bold: true,
      color: WHITE
    }
  );
  doc.text('VenueConnect - Subbagian Rumah Tangga Politeknik Negeri Lampung', MARGIN_X + 14, doc.y - 40, {
    size: 8.5,
    color: [0.88, 0.94, 0.92]
  });
  doc.y -= bannerHeight + 12;

  // 2. Metadata Filter Box
  const metaHeight = 46;
  doc.rect(MARGIN_X, doc.y - metaHeight, CONTENT_WIDTH, metaHeight, {
    fill: ZEBRA,
    stroke: BORDER
  });
  doc.text(`Cakupan Gedung  : ${truncateText(scopeLabel, 48)}`, MARGIN_X + 12, doc.y - 16, {
    size: 8.5,
    bold: true,
    color: INK
  });
  doc.text(`Jangka Periode  : ${periodTitle} (${recap.periodLabel || '-'})`, MARGIN_X + 12, doc.y - 30, {
    size: 8.5,
    color: INK
  });
  doc.text(`Dicetak: ${generatedLabel}`, MARGIN_X + CONTENT_WIDTH - 12, doc.y - 16, {
    size: 8,
    color: MUTED,
    align: 'right'
  });
  doc.y -= metaHeight + 14;

  // 3. Summary KPI Row (4 Boxes)
  const kpiGap = 8;
  const kpiWidth = (CONTENT_WIDTH - kpiGap * 3) / 4;
  const kpiHeight = 48;
  const kpiItems = [
    { label: 'TOTAL PEMINJAMAN', value: fmtNum(totals.totalBookings ?? 0), sub: `${fmtNum(totals.internalCount ?? 0)} internal / ${fmtNum(totals.rentalCount ?? 0)} sewa` },
    { label: 'PEMINJAM UNIK', value: fmtNum(totals.uniqueRequesters ?? 0), sub: 'Akun pemohon berbeda' },
    { label: 'DISETUJUI / SELESAI', value: fmtNum(totals.confirmedCount ?? 0), sub: 'Terkonfirmasi & tuntas' },
    { label: 'DALAM PROSES', value: fmtNum(totals.pendingCount ?? 0), sub: 'Menunggu tinjauan / bayar' }
  ];

  kpiItems.forEach((item, idx) => {
    const x = MARGIN_X + idx * (kpiWidth + kpiGap);
    doc.rect(x, doc.y - kpiHeight, kpiWidth, kpiHeight, { fill: WHITE, stroke: BORDER });
    doc.rect(x, doc.y - 3, kpiWidth, 3, { fill: BRAND });
    doc.text(item.label, x + 8, doc.y - 14, { size: 6.8, bold: true, color: MUTED });
    doc.text(item.value, x + 8, doc.y - 30, { size: 14, bold: true, color: INK });
    doc.text(truncateText(item.sub, 24), x + 8, doc.y - 42, { size: 6.5, color: MUTED });
  });
  doc.y -= kpiHeight + 18;

  // Helper to draw section title
  const drawSectionTitle = (title) => {
    doc.ensureSpace(36);
    doc.text(title, MARGIN_X, doc.y - 10, { size: 10, bold: true, color: BRAND });
    doc.line(MARGIN_X, doc.y - 14, MARGIN_X + CONTENT_WIDTH, doc.y - 14, BORDER, 0.8);
    doc.y -= 20;
  };

  // 4. Table 1: Tren Peminjaman per Periode
  drawSectionTitle(`1. Rekap Tren Peminjaman - ${periodTitle} (${scopeLabel})`);
  const seriesCols = [
    { label: 'Periode', w: 155, align: 'left' },
    { label: 'Total', w: 50, align: 'right' },
    { label: 'Internal', w: 55, align: 'right' },
    { label: 'Sewa', w: 48, align: 'right' },
    { label: 'Disetujui', w: 58, align: 'right' },
    { label: 'Peminjam', w: 58, align: 'right' },
    { label: 'Visual Grafik', w: CONTENT_WIDTH - 424, align: 'left' }
  ];

  const drawTableHeader = (cols) => {
    const h = 18;
    doc.rect(MARGIN_X, doc.y - h, CONTENT_WIDTH, h, { fill: BRAND });
    let cx = MARGIN_X;
    cols.forEach((col) => {
      const tx = col.align === 'right' ? cx + col.w - 6 : cx + 6;
      doc.text(col.label, tx, doc.y - 12, { size: 7.5, bold: true, color: WHITE, align: col.align });
      cx += col.w;
    });
    doc.y -= h;
  };

  drawTableHeader(seriesCols);
  const series = recap.series || [];
  const maxSeries = Math.max(1, ...series.map((s) => s.count || 0));

  series.forEach((item, idx) => {
    const rowH = 16;
    doc.ensureSpace(rowH, () => drawTableHeader(seriesCols));
    doc.rect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, {
      fill: idx % 2 === 1 ? ZEBRA : WHITE,
      stroke: BORDER,
      lineWidth: 0.4
    });
    let cx = MARGIN_X;
    const vals = [
      truncateText(item.fullLabel || item.shortLabel, 28),
      fmtNum(item.count ?? 0),
      fmtNum(item.internalCount ?? 0),
      fmtNum(item.rentalCount ?? 0),
      fmtNum(item.confirmedCount ?? 0),
      fmtNum(item.uniqueRequesters ?? 0)
    ];
    vals.forEach((v, colIdx) => {
      const col = seriesCols[colIdx];
      const tx = col.align === 'right' ? cx + col.w - 6 : cx + 6;
      doc.text(v, tx, doc.y - 11, { size: 7.5, bold: colIdx === 1 && (item.count || 0) > 0, color: INK, align: col.align });
      cx += col.w;
    });

    // Mini proportional bar inside PDF cell
    const barTrackW = seriesCols[6].w - 14;
    const barFillW = item.count > 0 ? Math.max(4, (item.count / maxSeries) * barTrackW) : 0;
    doc.rect(cx + 6, doc.y - 11.5, barTrackW, 6, { fill: [0.91, 0.93, 0.91] });
    if (barFillW > 0) {
      doc.rect(cx + 6, doc.y - 11.5, barFillW, 6, { fill: BRAND });
    }
    doc.y -= rowH;
  });

  // Total row for Table 1
  const totalRowH = 18;
  doc.ensureSpace(totalRowH, () => drawTableHeader(seriesCols));
  doc.rect(MARGIN_X, doc.y - totalRowH, CONTENT_WIDTH, totalRowH, { fill: BRAND_LIGHT, stroke: BORDER });
  let tcx = MARGIN_X;
  [
    'TOTAL',
    fmtNum(totals.totalBookings ?? 0),
    fmtNum(totals.internalCount ?? 0),
    fmtNum(totals.rentalCount ?? 0),
    fmtNum(totals.confirmedCount ?? 0),
    fmtNum(totals.uniqueRequesters ?? 0),
    ''
  ].forEach((v, colIdx) => {
    const col = seriesCols[colIdx];
    const tx = col.align === 'right' ? tcx + col.w - 6 : tcx + 6;
    if (v) doc.text(v, tx, doc.y - 12, { size: 7.8, bold: true, color: BRAND, align: col.align });
    tcx += col.w;
  });
  doc.y -= totalRowH + 16;

  // 5. Table 2: Rekap Tiap Gedung (untuk Seluruh Gedung) atau Ringkasan Kategori Pemohon (untuk 1 Gedung)
  if (recap.selectedBuilding) {
    drawSectionTitle(`2. Ringkasan Peminjaman ${scopeLabel} per Kategori Pemohon`);
    const catCols = [
      { label: 'No', w: 28, align: 'right' },
      { label: 'Kategori Pemohon', w: 230, align: 'left' },
      { label: 'Jumlah Peminjaman', w: 120, align: 'right' },
      { label: 'Porsi (%)', w: CONTENT_WIDTH - 378, align: 'right' }
    ];
    const byCat = totals.byCategory || {};
    const totalB = totals.totalBookings || 0;
    const catRows = [
      { label: 'Mahasiswa Polinela', count: byCat.MAHASISWA ?? 0 },
      { label: 'Dosen / Pegawai', count: byCat.DOSEN_PEGAWAI ?? 0 },
      { label: 'Masyarakat Umum (Sewa)', count: byCat.UMUM ?? 0 }
    ];
    drawTableHeader(catCols);
    catRows.forEach((c, idx) => {
      const rowH = 16;
      doc.ensureSpace(rowH, () => drawTableHeader(catCols));
      doc.rect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, {
        fill: idx % 2 === 1 ? ZEBRA : WHITE,
        stroke: BORDER,
        lineWidth: 0.4
      });
      const pct = totalB > 0 ? Math.round((c.count / totalB) * 1000) / 10 : 0;
      let cx = MARGIN_X;
      [String(idx + 1), c.label, fmtNum(c.count), `${pct}%`].forEach((v, colIdx) => {
        const col = catCols[colIdx];
        const tx = col.align === 'right' ? cx + col.w - 6 : cx + 6;
        doc.text(v, tx, doc.y - 11, {
          size: 7.5,
          bold: colIdx === 2 && c.count > 0,
          color: INK,
          align: col.align
        });
        cx += col.w;
      });
      doc.y -= rowH;
    });
  } else {
    drawSectionTitle('2. Rekapitulasi Peminjaman Tiap Gedung');
    const bldgCols = [
      { label: 'No', w: 26, align: 'right' },
      { label: 'Nama Gedung / Ruang', w: 190, align: 'left' },
      { label: 'Total', w: 50, align: 'right' },
      { label: 'Internal', w: 55, align: 'right' },
      { label: 'Sewa', w: 48, align: 'right' },
      { label: 'Disetujui', w: 56, align: 'right' },
      { label: 'Peminjam', w: 54, align: 'right' },
      { label: 'Porsi', w: CONTENT_WIDTH - 479, align: 'right' }
    ];

    const buildingRows = (recap.byBuilding || []).filter((b) => b.count > 0 || b.internalLoanEnabled);

    drawTableHeader(bldgCols);
    if (buildingRows.length === 0) {
      doc.rect(MARGIN_X, doc.y - 18, CONTENT_WIDTH, 18, { fill: WHITE, stroke: BORDER });
      doc.text('Belum ada data gedung pada periode ini.', MARGIN_X + 8, doc.y - 12, { size: 7.8, color: MUTED });
      doc.y -= 18;
    } else {
      buildingRows.forEach((b, idx) => {
        const rowH = 16;
        doc.ensureSpace(rowH, () => drawTableHeader(bldgCols));
        doc.rect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, {
          fill: idx % 2 === 1 ? ZEBRA : WHITE,
          stroke: BORDER,
          lineWidth: 0.4
        });
        let cx = MARGIN_X;
        [
          String(idx + 1),
          truncateText(b.name, 35),
          fmtNum(b.count ?? 0),
          fmtNum(b.internalCount ?? 0),
          fmtNum(b.rentalCount ?? 0),
          fmtNum(b.confirmedCount ?? 0),
          fmtNum(b.uniqueRequesters ?? 0),
          `${b.percentage ?? 0}%`
        ].forEach((v, colIdx) => {
          const col = bldgCols[colIdx];
          const tx = col.align === 'right' ? cx + col.w - 5 : cx + 5;
          doc.text(v, tx, doc.y - 11, {
            size: 7.5,
            bold: colIdx === 2 && (b.count || 0) > 0,
            color: INK,
            align: col.align
          });
          cx += col.w;
        });
        doc.y -= rowH;
      });
    }
  }
  doc.y -= 16;

  // 6. Table 3: Daftar Rincian Pengajuan Peminjaman
  drawSectionTitle(`3. Daftar Rincian Pengajuan - ${scopeLabel} (${fmtNum((recap.bookings || []).length)} Data)`);
  const detailCols = [
    { label: 'No', w: 22, align: 'right' },
    { label: 'Kode Ref', w: 80, align: 'left' },
    { label: 'Gedung', w: 86, align: 'left' },
    { label: 'Nama Kegiatan', w: 112, align: 'left' },
    { label: 'Pemohon', w: 78, align: 'left' },
    { label: 'Jadwal Mulai (WIB)', w: 74, align: 'left' },
    { label: 'Status', w: CONTENT_WIDTH - 452, align: 'left' }
  ];

  drawTableHeader(detailCols);
  const bookings = recap.bookings || [];
  if (bookings.length === 0) {
    doc.rect(MARGIN_X, doc.y - 20, CONTENT_WIDTH, 20, { fill: WHITE, stroke: BORDER });
    doc.text('Belum ada pengajuan peminjaman pada periode dan gedung yang dipilih.', MARGIN_X + 8, doc.y - 13, {
      size: 7.8,
      color: MUTED
    });
    doc.y -= 20;
  } else {
    bookings.forEach((b, idx) => {
      const rowH = 16;
      doc.ensureSpace(rowH, () => drawTableHeader(detailCols));
      doc.rect(MARGIN_X, doc.y - rowH, CONTENT_WIDTH, rowH, {
        fill: idx % 2 === 1 ? ZEBRA : WHITE,
        stroke: BORDER,
        lineWidth: 0.4
      });
      let cx = MARGIN_X;
      [
        String(idx + 1),
        truncateText(b.publicReference || '-', 16),
        truncateText(b.building?.name || '-', 17),
        truncateText(b.eventName || '-', 22),
        truncateText(b.requester?.name || '-', 15),
        truncateText(formatWib(b.startsAt).replace(' WIB', ''), 16),
        truncateText(STATUS_ID_MAP[b.status] || b.status || '-', 14)
      ].forEach((v, colIdx) => {
        const col = detailCols[colIdx];
        const tx = col.align === 'right' ? cx + col.w - 4 : cx + 4;
        doc.text(v, tx, doc.y - 11, { size: 7, color: INK, align: col.align });
        cx += col.w;
      });
      doc.y -= rowH;
    });
  }

  return doc.finalize();
}
