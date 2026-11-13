const text = (value) => typeof value === 'string' ? value.trim() : '';

export function getServiceInfo(env = process.env) {
  const contact = { email: text(env.SERVICE_CONTACT_EMAIL), phone: text(env.SERVICE_CONTACT_PHONE), hours: text(env.SERVICE_HOURS) };
  const payment = { bank: text(env.PAYMENT_BANK_NAME), accountName: text(env.PAYMENT_ACCOUNT_NAME), accountNumber: text(env.PAYMENT_ACCOUNT_NUMBER) };
  const policies = { cancellation: text(env.SERVICE_CANCELLATION_POLICY), refund: text(env.SERVICE_REFUND_POLICY),
    dataRetention: text(env.SERVICE_DATA_RETENTION_POLICY), reference: text(env.SERVICE_POLICY_REFERENCE) };
  const contactReady = Boolean(contact.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email) && contact.hours);
  const ready = Boolean(contactReady
    && payment.bank && payment.accountName && /^\d[\d -]{4,39}$/.test(payment.accountNumber)
    && policies.cancellation && policies.refund && policies.dataRetention && policies.reference);
  const explicitlyOpen = env.PUBLIC_RENTAL_OPEN === 'true';
  const rentalOpen = env.NODE_ENV === 'production' ? explicitlyOpen && ready
    : env.PUBLIC_RENTAL_OPEN !== 'false';
  const identityOpen = env.NODE_ENV !== 'production' || Boolean(contactReady && policies.dataRetention && policies.reference);
  return { rentalOpen, identityOpen, ready, contact, payment: ready ? payment : null, policies };
}
