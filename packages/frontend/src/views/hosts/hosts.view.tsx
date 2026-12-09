import type { JSX } from 'react';
import { PinForm } from '~/views/hosts/components/pin-form';

// page is behind pin
// When logged out we can create a host or enter name and pin
// when logged in we get the full host page of a show

export function HostsView(): JSX.Element {
  return (
    <>
      <PinForm />
    </>
  );
}
