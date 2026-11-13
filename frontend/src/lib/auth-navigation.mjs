export function workspaceForRoles(roles = []) {
  if (roles.some((r) => ['ADMIN', 'APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'].includes(r))) {
    return '/admin';
  }
  return '/dashboard';
}

export function canAccessOperatorPath(pathname, roles = []) {
  // The payment queue API requires this role even for administrators.
  if (pathname === '/admin/pembayaran' || pathname.startsWith('/admin/pembayaran/')) {
    return roles.includes('PAYMENT_VERIFIER');
  }
  if (roles.includes('ADMIN')) return true;
  if (pathname === '/admin' && roles.some((r) => ['APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER'].includes(r))) {
    return true;
  }
  const rules = [
    ['/persetujuan', ['APPROVER']],
    ['/admin/penyewaan', ['PAYMENT_VERIFIER']],
    ['/admin/gedung', ['PAYMENT_VERIFIER']],
    ['/admin/handover', ['BUILDING_OFFICER']],
    ['/admin/pengembalian', ['BUILDING_OFFICER']],
    ['/admin/transaksi-aktif', ['APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']],
    ['/admin/jadwal', ['APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']],
    ['/admin/riwayat', ['APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']],
    ['/admin/notifikasi', ['APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']],
    ['/admin/pengajuan', ['APPROVER', 'PAYMENT_VERIFIER', 'BUILDING_OFFICER']]
  ];
  return rules.some(([prefix, allowed]) => (pathname === prefix || pathname.startsWith(`${prefix}/`)) && allowed.some((role) => roles.includes(role)));
}

export function loginDestination(redirect, roles = []) {
  const fallback = roles.includes('ADMIN') ? '/admin'
    : roles.includes('PAYMENT_VERIFIER') ? '/admin/gedung'
    : roles.includes('APPROVER') ? '/persetujuan'
    : roles.includes('BUILDING_OFFICER') ? '/admin/jadwal'
    : workspaceForRoles(roles);
  if (typeof redirect !== 'string' || !redirect.startsWith('/') || redirect.startsWith('//') || /[\\\x00-\x20]/.test(redirect)) return fallback;
  const url = new URL(redirect, 'https://venueconnect.invalid');
  if (url.origin !== 'https://venueconnect.invalid' || ['/masuk', '/daftar', '/lupa-kata-sandi', '/atur-ulang-kata-sandi'].includes(url.pathname)
    || url.pathname.startsWith('/api/')) return fallback;
  if ((url.pathname === '/admin' || url.pathname.startsWith('/admin/') || url.pathname.startsWith('/persetujuan'))
    && !canAccessOperatorPath(url.pathname, roles)) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
