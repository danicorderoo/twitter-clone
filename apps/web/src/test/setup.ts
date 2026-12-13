import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server';

// Toda request sin handler falla el test: nada sale a la red real.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => server.close());

// jsdom no implementa los modales nativos: `showModal` marca `open` y `close` lo quita y emite
// `close`, como el navegador (lo usan EditProfileDialog y ComposeDialog).
// Los tests con entorno node (p. ej. el proxy) no tienen DOM.
const dialogProto =
  typeof HTMLDialogElement === 'undefined' ? undefined : HTMLDialogElement.prototype;
if (dialogProto && !dialogProto.showModal) {
  dialogProto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
}
if (dialogProto && !dialogProto.close) {
  dialogProto.close = function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
