import { createParamDecorator } from '@nestjs/common';
import { ClsServiceManager } from 'nestjs-cls';
import { AuthStore } from '~/features/auth/store/auth.store.js';

export const CurrentHost = createParamDecorator(() =>
  ClsServiceManager.getClsService<AuthStore>().get('host'),
);
