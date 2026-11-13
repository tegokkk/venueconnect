-- Registration now requires the identity appropriate to each applicant category.
ALTER TABLE "IdentityVerification"
  DROP CONSTRAINT "IdentityVerification_internal_category";

ALTER TABLE "IdentityVerification"
  ADD CONSTRAINT "IdentityVerification_applicant_category"
  CHECK ("requestedCategory" IN ('MAHASISWA', 'DOSEN_PEGAWAI', 'UMUM'));
