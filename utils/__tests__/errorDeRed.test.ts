import { esErrorDeRed } from '@/utils/errorDeRed';

describe('esErrorDeRed', () => {
  it('detecta fallas de red sin respuesta del servidor', () => {
    expect(esErrorDeRed({ message: 'Network Error' })).toBe(true);
    expect(esErrorDeRed({ code: 'ERR_NETWORK', message: 'Network Error' })).toBe(true);
    expect(esErrorDeRed({ code: 'ECONNABORTED', message: 'timeout of 10000ms exceeded' })).toBe(true);
    expect(esErrorDeRed(new TypeError('Failed to fetch'))).toBe(true);
  });
  it('un error del servidor no es falta de red', () => {
    expect(esErrorDeRed({ message: 'Request failed with status code 500', response: { status: 500 } })).toBe(false);
    expect(esErrorDeRed(null)).toBe(false);
  });
});
