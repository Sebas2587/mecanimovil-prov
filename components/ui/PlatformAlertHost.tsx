import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, SPACING, TYPOGRAPHY, BORDERS, SHADOWS } from '@/app/design-system/tokens';
import {
  registerPlatformAlertHost,
  type PlatformAlertRequest,
} from '@/utils/platformAlert';
import { dequeueAlert, emptyAlertQueue, enqueueAlert, type AlertQueue } from '@/utils/alertQueue';
import logger from '@/utils/logger';

const I = COLORS.institutional;
const FF = TYPOGRAPHY.fontFamily;

export function PlatformAlertHost() {
  const [request, setRequest] = useState<PlatformAlertRequest | null>(null);
  const queueRef = useRef<AlertQueue<PlatformAlertRequest>>(emptyAlertQueue());
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const narrow = width < 420;

  useEffect(
    () =>
      registerPlatformAlertHost((next) => {
        if (!next) {
          queueRef.current = emptyAlertQueue();
          setRequest(null);
          return;
        }
        queueRef.current = enqueueAlert(queueRef.current, next);
        setRequest(queueRef.current.current);
      }),
    [],
  );

  const close = (result?: boolean) => {
    const current = request;
    queueRef.current = dequeueAlert(queueRef.current);
    setRequest(queueRef.current.current);
    if (!current) return;
    if (current.kind === 'confirm') {
      if (result) {
        Promise.resolve(current.onConfirm?.()).catch((e) => {
          if (__DEV__) logger.error(e);
        });
      } else {
        current.onCancel?.();
      }
      return;
    }
    if (current.kind === 'buttons') {
      const cancel = current.buttons.find((b) => b.style === 'cancel');
      cancel?.onPress?.();
      return;
    }
    current.onDismiss?.();
  };

  if (!request) return null;

  const isConfirm = request.kind === 'confirm';
  const isButtons = request.kind === 'buttons';
  const buttons = isButtons
    ? request.buttons
    : [{ text: isConfirm ? (request.confirmText ?? 'Aceptar') : 'Entendido' }];
  const stackActions = isButtons || buttons.length > 2 || narrow;
  const primaryIndex = (() => {
    const idx = buttons.findIndex(
      (b) => b.style !== 'cancel' && b.style !== 'destructive',
    );
    return idx >= 0 ? idx : buttons.length - 1;
  })();

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => close(false)}
    >
      <Pressable
        style={[
          styles.backdrop,
          {
            paddingTop: Math.max(insets.top, SPACING.fixed.lg),
            paddingBottom: Math.max(insets.bottom, SPACING.fixed.lg),
          },
        ]}
        onPress={() => (isConfirm || isButtons ? close(false) : close(true))}
      >
        <Pressable
          testID="platform-alert-host"
          style={styles.card}
          onPress={(e) => e.stopPropagation()}
        >
          <Text testID="platform-alert-title" style={styles.title}>
            {request.title}
          </Text>
          {request.message ? (
            <ScrollView
              style={styles.messageScroll}
              contentContainerStyle={styles.messageScrollContent}
              nestedScrollEnabled
            >
              <Text style={styles.message}>{request.message}</Text>
            </ScrollView>
          ) : null}
          <View
            style={[
              styles.actions,
              isConfirm && !stackActions && styles.actionsConfirm,
              stackActions && styles.actionsStack,
            ]}
          >
            {isConfirm && !isButtons ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={request.kind === 'confirm' ? (request.cancelText ?? 'Cancelar') : 'Cancelar'}
                style={[styles.alertaBtn, styles.alertaSec, stackActions ? styles.btnStack : styles.btnRow]}
                onPress={() => close(false)}
              >
                <Text style={styles.alertaSecTexto}>{request.kind === 'confirm' ? (request.cancelText ?? 'Cancelar') : 'Cancelar'}</Text>
              </Pressable>
            ) : null}
            {buttons.map((btn, index) => {
              const isCancel = btn.style === 'cancel';
              const isDestructive = btn.style === 'destructive';
              const isPrimary = !isCancel && !isDestructive && index === primaryIndex;
              const variant = isDestructive
                ? 'destructiveOutline'
                : isCancel
                  ? 'outline'
                  : isPrimary
                    ? 'primary'
                    : 'secondary';
              return (
                <Pressable
                  key={`${btn.text}-${index}`}
                  testID={isPrimary ? 'platform-alert-primary' : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={btn.text}
                  style={[
                    styles.alertaBtn,
                    isPrimary ? styles.alertaPri : styles.alertaSec,
                    stackActions ? styles.btnStack : styles.btnRow,
                  ]}
                  onPress={() => {
                    if (request.kind === 'buttons') {
                      queueRef.current = dequeueAlert(queueRef.current);
                      setRequest(queueRef.current.current);
                      btn.onPress?.();
                    } else {
                      close(true);
                    }
                  }}
                >
                  <Text style={isPrimary ? styles.alertaPriTexto : isDestructive ? styles.alertaPeligro : styles.alertaSecTexto}>{btn.text}</Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  alertaBtn: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  alertaPri: { backgroundColor: '#F5F5F7' },
  alertaSec: { backgroundColor: '#1F1F23' },
  alertaPriTexto: { color: '#0A0A0B', fontSize: 16, fontWeight: '600' },
  alertaSecTexto: { color: '#F5F5F7', fontSize: 16, fontWeight: '500' },
  alertaPeligro: { color: '#E58A8A', fontSize: 16, fontWeight: '500' },

  backdrop: {
    flex: 1,
    backgroundColor: COLORS.background.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.fixed.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#141416',
    borderRadius: BORDERS.radius.modal.xl,
    borderWidth: BORDERS.width.thin,
    borderColor: 'rgba(255,255,255,0.09)',
    padding: SPACING.fixed.lg,
    ...SHADOWS.sm,
  },
  title: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontFamily: FF.sansSemiBold,
    color: '#F5F5F7',
    marginBottom: SPACING.fixed.sm,
  },
  message: {
    fontSize: TYPOGRAPHY.fontSize.base,
    fontFamily: FF.sansRegular,
    color: '#C7C7CC',
    lineHeight: Math.round(TYPOGRAPHY.fontSize.base * TYPOGRAPHY.lineHeight.normal),
  },
  messageScroll: {
    maxHeight: 220,
    marginBottom: SPACING.fixed.lg,
  },
  messageScrollContent: {
    paddingBottom: SPACING.fixed.xxs,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.fixed.sm,
  },
  actionsConfirm: {
    justifyContent: 'space-between',
  },
  actionsStack: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  btnRow: {
    minWidth: 96,
    flex: 1,
  },
  btnStack: {
    minWidth: 0,
    width: '100%',
  },
});
