import React, { Children, useEffect } from 'react';
import {
  Animated,
  Modal,
  Platform,
  Pressable,
  View,
  StyleSheet,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, BORDERS, SPACING, SHADOWS } from '@/app/design-system/tokens';
import { ICON_STROKE_WIDTH } from '@/app/design-system/iconography';
import { useSheetDismissGesture } from '@/app/design-system/components/useSheetDismissGesture';

const C = COLORS;
const I = COLORS.institutional;
const IS_WEB = Platform.OS === 'web';

export type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Menos padding inferior cuando el sheet incluye footer sticky (botonera). */
  stickyFooter?: boolean;
};

/**
 * Móvil (nativo y web <768px): hoja inferior arrastrable — tap en el scrim o swipe down cierra.
 * Escritorio web (>=768px): diálogo centrado — click fuera o swipe down cierra.
 */
export function BottomSheet({
  visible,
  onClose,
  children,
  style,
  stickyFooter = false,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktopDialog = IS_WEB && width >= 768;
  const { translateY, panHandlers, reset } = useSheetDismissGesture(onClose);
  const bottomPad = isDesktopDialog
    ? SPACING.fixed.lg
    : stickyFooter
      ? Math.max(insets.bottom, SPACING.fixed.md)
      : Math.max(insets.bottom, SPACING.fixed.lg);

  useEffect(() => {
    if (visible) reset();
  }, [visible, reset]);

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={isDesktopDialog ? 'fade' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
      presentationStyle="overFullScreen"
    >
      {/*
        El scrim es hermano del paper, no su padre. En web Touchable/Pressable
        se vuelven <button>; si envuelven el sheet, anidan botones (switch, X, CTAs).
      */}
      <View
        pointerEvents="box-none"
        style={[styles.overlay, isDesktopDialog && styles.overlayWeb]}
      >
        <Pressable
          onPress={onClose}
          style={styles.scrim}
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
        />
        <Animated.View
          collapsable={false}
          style={[
            styles.sheet,
            stickyFooter && !isDesktopDialog && styles.sheetSticky,
            { paddingBottom: bottomPad, transform: [{ translateY }] },
            style,
            isDesktopDialog && styles.sheetWeb,
            stickyFooter && isDesktopDialog && styles.sheetWebSticky,
          ]}
          {...panHandlers}
        >
          {isDesktopDialog ? (
            <View style={styles.dialogBar}>
              <Pressable
                onPress={onClose}
                hitSlop={4}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
              >
                <X size={18} color={I.ink} strokeWidth={ICON_STROKE_WIDTH} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.mobileHeaderBar}>
              <View style={styles.mobileHeaderSpacer} />
              <View
                style={styles.handleHit}
                accessibilityRole="adjustable"
                accessibilityLabel="Arrastra hacia abajo para cerrar"
              >
                <View style={styles.handle} />
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={4}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
              >
                <X size={18} color={I.ink} strokeWidth={ICON_STROKE_WIDTH} />
              </Pressable>
            </View>
          )}
          {stickyFooter ? (
            <View style={styles.stickyInner}>{Children.toArray(children)}</View>
          ) : (
            children
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    width: '100%',
    height: '100%',
    justifyContent: 'flex-end',
    backgroundColor: C.background.overlay,
  },
  overlayWeb: {
    justifyContent: 'center',
    alignItems: 'center',
    ...StyleSheet.absoluteFill,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    zIndex: 1,
    backgroundColor: C.background.paper,
    borderTopLeftRadius: BORDERS.radius.modal.xl,
    borderTopRightRadius: BORDERS.radius.modal.xl,
    paddingHorizontal: SPACING.fixed.lg,
    paddingTop: SPACING.fixed.sm,
    maxHeight: '92%',
    width: '100%',
    ...SHADOWS.editorial,
  },
  sheetWeb: {
    borderRadius: BORDERS.radius.modal.md,
    borderTopLeftRadius: BORDERS.radius.modal.md,
    borderTopRightRadius: BORDERS.radius.modal.md,
    maxWidth: 480,
    width: '92%',
    maxHeight: '86%',
    paddingTop: SPACING.fixed.xs,
    ...SHADOWS.editorial,
  },
  sheetWebSticky: {
    overflow: 'hidden',
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
  },
  sheetSticky: {
    flexGrow: 0,
    flexShrink: 1,
    minHeight: 0,
  },
  stickyInner: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
    width: '100%',
    flexDirection: 'column',
  },
  mobileHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.fixed.xs,
    minHeight: 44,
  },
  mobileHeaderSpacer: {
    width: 44,
  },
  handleHit: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.fixed.sm,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border.main,
  },
  dialogBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: SPACING.fixed.xs,
    minHeight: 44,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: I.surfaceSoft,
  },
});

export default BottomSheet;
