import { Transform } from 'class-transformer';

export const NormalizeName = () =>
  Transform(({ value }) =>
    typeof value === 'string' ? value.trim().normalize('NFC') : value,
  );
