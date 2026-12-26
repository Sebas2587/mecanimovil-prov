import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { haptics } from '../haptics';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.reject(new Error('sin motor'))),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success' },
}));

const original = Platform.OS;
afterEach(() => { Platform.OS = original; });

describe('haptics', () => {
  it('no hace nada en web', () => {
    Platform.OS = 'web';
    haptics.seleccion();
    haptics.medio();
    haptics.exito();
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it('en nativo vibra y traga los fallos del motor', () => {
    Platform.OS = 'android';
    haptics.seleccion();
    expect(() => haptics.ligero()).not.toThrow();
    expect(Haptics.selectionAsync).toHaveBeenCalled();
    expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  });
});
