export const VIETQR_BANK_INFO = {
  bankName: 'Techcombank',
  bankBin: '970407',
  accountNumber: '19077742964012',
  accountName: 'TRUONG VAN TINH',
  currencyNumeric: '704',
  countryCode: 'VN',
} as const;

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/**
 * Computes EMVCo standard CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF).
 */
export function crc16CcittFalse(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= (input.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function formatTransferMemo(proposalCode: string): string {
  return `NORDIC ${proposalCode}`.toUpperCase().replace(/[^A-Z0-9 -]/g, '').slice(0, 40);
}

/**
 * Builds an authentic NAPAS 247 / EMVCo Merchant-Presented VietQR payload
 * for Techcombank (970407 / 19077742964012 / TRUONG VAN TINH).
 */
export function buildVietQrEmvPayload(amountVnd: number, proposalCode: string): string {
  const cleanAmount = Math.max(0, Math.round(amountVnd));
  const memo = formatTransferMemo(proposalCode);

  const beneficiaryInfo =
    tlv('00', VIETQR_BANK_INFO.bankBin) + tlv('01', VIETQR_BANK_INFO.accountNumber);

  const merchantAccountInfo =
    tlv('00', 'A000000727') +
    tlv('01', beneficiaryInfo) +
    tlv('02', 'QRIBFTTA');

  const additionalData = tlv('08', memo);

  const withoutCrc =
    tlv('00', '01') +
    tlv('01', '12') +
    tlv('38', merchantAccountInfo) +
    tlv('53', VIETQR_BANK_INFO.currencyNumeric) +
    (cleanAmount > 0 ? tlv('54', String(cleanAmount)) : '') +
    tlv('58', VIETQR_BANK_INFO.countryCode) +
    tlv('62', additionalData) +
    '6304';

  const checksum = crc16CcittFalse(withoutCrc);
  return `${withoutCrc}${checksum}`;
}
