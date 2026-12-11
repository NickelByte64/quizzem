import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = '__is_public__';
export const Public = () => SetMetadata(IS_PUBLIC, true);
