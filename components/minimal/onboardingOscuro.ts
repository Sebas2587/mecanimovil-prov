/**
 * Onboarding proveedor — Coinbase / institucional (DESIGN_PROVEEDORES + OpenSpec design-system).
 * Solo estilos compartidos; la lógica vive en cada pantalla.
 */
import { Platform, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { SPACING, TYPOGRAPHY, BORDERS, withOpacity } from '@/design-system/tokens';
import { MINIMAL_FUENTE } from '@/components/minimal/tokens';
import { ONBOARDING_OSCURO } from '@/components/minimal/paletaOnboarding';

const I = ONBOARDING_OSCURO;
const FF = { sansRegular: MINIMAL_FUENTE.regular, sansMedium: MINIMAL_FUENTE.medio, sansSemiBold: MINIMAL_FUENTE.semi, sansBold: MINIMAL_FUENTE.negrita };
const hx = SPACING.container.horizontal;

const INSTITUTIONAL_SELECTION = {
  cardShell: {
    backgroundColor: I.paper,
    borderRadius: BORDERS.radius.xl,
    borderWidth: BORDERS.width.medium,
    borderColor: I.hairline,
    overflow: 'hidden',
  } satisfies ViewStyle,
  cardInset: {
    paddingHorizontal: SPACING.fixed.md,
    paddingVertical: SPACING.fixed.md,
  } satisfies ViewStyle,
  cardSelected: {
    backgroundColor: I.surfaceSoft,
    borderColor: I.primary,
  } satisfies ViewStyle,
  listRowShell: {
    backgroundColor: I.paper,
    borderRadius: BORDERS.radius.lg,
    borderWidth: BORDERS.width.medium,
    borderColor: I.hairline,
    overflow: 'hidden',
  } satisfies ViewStyle,
  listRowInset: {
    paddingHorizontal: SPACING.fixed.md,
    paddingVertical: SPACING.fixed.md,
  } satisfies ViewStyle,
  listRowSelected: {
    backgroundColor: I.surfaceSoft,
    borderColor: I.primary,
  } satisfies ViewStyle,
};

const institutionalInputStyles = StyleSheet.create({
  label: {
    fontSize: 14,
    fontFamily: FF.sansMedium,
    color: I.body,
    marginBottom: SPACING.fixed.xxs,
  } satisfies TextStyle,
  input: {
    borderWidth: BORDERS.width.thin,
    borderColor: I.hairline,
    borderRadius: 16,
    paddingHorizontal: SPACING.fixed.md,
    paddingVertical: SPACING.fixed.md,
    minHeight: 52,
    fontSize: 16,
    fontFamily: FF.sansRegular,
    color: I.ink,
    backgroundColor: I.surfaceSoft,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  } satisfies TextStyle,
});

export const onboardingInputPlaceholder = I.mutedSoft;

/** Ancho máximo del contenido en web/tablet (legibilidad tipo Coinbase). */
export const ONBOARDING_CONTENT_MAX_WIDTH = 560;

export const ONBOARDING = {
  /** Canvas Host `#F9F9F9` — no surfaceSoft. */
  screen: {
    flex: 1,
    backgroundColor: I.canvas,
  } satisfies ViewStyle,
  contentWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? ONBOARDING_CONTENT_MAX_WIDTH : undefined,
    alignSelf: 'center',
  } satisfies ViewStyle,
  scrollView: {
    flex: 1,
  } satisfies ViewStyle,
  /** Mismo gutter que `hostScreenStyles.scrollInner`. */
  scrollContent: {
    paddingHorizontal: hx,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.fixed.lg,
    alignItems: 'stretch',
    width: '100%',
  } satisfies ViewStyle,
  /** Paper Host (= `Card` padding host). */
  panel: {
    alignSelf: 'stretch',
    width: '100%',
    backgroundColor: I.paper,
    borderRadius: BORDERS.radius.lg,
    borderWidth: BORDERS.width.thin,
    borderColor: I.hairline,
    paddingHorizontal: SPACING.fixed.md,
    paddingVertical: SPACING.fixed.sm,
    
  } satisfies ViewStyle,
  footer: {
    backgroundColor: I.paper,
    borderTopWidth: BORDERS.width.thin,
    borderTopColor: I.hairline,
    paddingHorizontal: hx,
    paddingTop: SPACING.fixed.md,
    paddingBottom: SPACING.fixed.sm,
    
  } satisfies ViewStyle,
  primaryButton: {
    backgroundColor: I.primary,
    borderRadius: BORDERS.radius.pill,
    paddingVertical: SPACING.fixed.md,
    paddingHorizontal: SPACING.fixed.lg,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  } satisfies ViewStyle,
  primaryButtonDisabled: {
    backgroundColor: I.primaryDisabled,
  } satisfies ViewStyle,
  primaryButtonText: {
    color: '#0A0A0B',
    fontSize: 16,
    fontFamily: FF.sansSemiBold,
    letterSpacing: TYPOGRAPHY.letterSpacing.wide,
  } satisfies TextStyle,
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.fixed.sm,
    backgroundColor: withOpacity(I.primary, 0.06),
    borderRadius: BORDERS.radius.lg,
    borderWidth: BORDERS.width.thin,
    borderColor: withOpacity(I.primary, 0.2),
    padding: SPACING.fixed.md,
    marginBottom: SPACING.fixed.md,
  } satisfies ViewStyle,
  noticeText: {
    flex: 1,
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontFamily: FF.sansRegular,
    color: I.body,
    lineHeight: 20,
  } satisfies TextStyle,
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: I.paper,
    borderRadius: BORDERS.radius.lg,
    borderWidth: BORDERS.width.thin,
    borderColor: I.hairline,
    paddingHorizontal: SPACING.fixed.md,
    paddingVertical: SPACING.fixed.sm,
    marginBottom: SPACING.fixed.md,
  } satisfies ViewStyle,
  searchInput: {
    flex: 1,
    marginLeft: SPACING.fixed.sm,
    fontSize: 16,
    fontFamily: FF.sansRegular,
    color: I.ink,
    paddingVertical: SPACING.fixed.xs,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none' } as object : {}),
  } satisfies TextStyle,
  optionCard: INSTITUTIONAL_SELECTION.cardShell,
  optionCardBody: INSTITUTIONAL_SELECTION.cardInset,
  optionCardSelected: INSTITUTIONAL_SELECTION.cardSelected,
  optionTitle: {
    fontSize: TYPOGRAPHY.fontSize.lg,
    fontFamily: FF.sansSemiBold,
    color: I.ink,
  } satisfies TextStyle,
  optionTitleSelected: {
    color: I.primary,
  } satisfies TextStyle,
  optionDescription: {
    fontSize: TYPOGRAPHY.fontSize.base,
    fontFamily: FF.sansRegular,
    color: I.muted,
    lineHeight: 22,
    marginTop: SPACING.fixed.xs,
  } satisfies TextStyle,
  multimarcaToggle: {
    backgroundColor: I.paper,
    borderRadius: BORDERS.radius.lg,
    borderWidth: BORDERS.width.thin,
    borderColor: I.hairline,
    marginBottom: SPACING.fixed.md,
    overflow: 'hidden',
    
  } satisfies ViewStyle,
  multimarcaToggleBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.fixed.md,
    paddingVertical: SPACING.fixed.md,
  } satisfies ViewStyle,
  multimarcaToggleActive: {
    backgroundColor: I.primary,
    borderColor: I.primary,
  } satisfies ViewStyle,
  /** Alias → inputs canónicos del design system. */
  label: institutionalInputStyles.label,
  input: institutionalInputStyles.input,
  loadingCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.fixed.lg,
  } satisfies ViewStyle,
  loadingText: {
    marginTop: SPACING.fixed.sm,
    fontSize: TYPOGRAPHY.fontSize.base,
    fontFamily: FF.sansRegular,
    color: I.muted,
  } satisfies TextStyle,
} as const;

/** Color para placeholder de inputs en onboarding (= canónico). */


export const onboardingStyles = StyleSheet.create({
  ...ONBOARDING,
  optionsStack: {
    gap: SPACING.fixed.md,
    marginTop: SPACING.fixed.sm,
  },
  optionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.fixed.sm,
    marginBottom: SPACING.fixed.xs,
  },
  tertiaryLink: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.fixed.sm,
    paddingHorizontal: SPACING.fixed.md,
    borderRadius: BORDERS.radius.lg,
    backgroundColor: I.surfaceSoft,
    alignSelf: 'flex-start',
    marginBottom: SPACING.fixed.md,
  },
  tertiaryLinkText: {
    fontSize: TYPOGRAPHY.fontSize.sm,
    fontFamily: FF.sansSemiBold,
    color: I.primary,
  },
  selectionItem: {
    ...INSTITUTIONAL_SELECTION.listRowShell,
    marginBottom: SPACING.fixed.sm,
  },
  selectionItemBody: {
    ...INSTITUTIONAL_SELECTION.listRowInset,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  selectionItemSelected: {
    ...INSTITUTIONAL_SELECTION.listRowSelected,
    marginBottom: SPACING.fixed.sm,
  },
  /** Grupo Host paper (catálogo por marca) — mismo contrato que `Card`. */
  groupCard: {
    alignSelf: 'stretch',
    width: '100%',
    backgroundColor: I.paper,
    borderRadius: BORDERS.radius.lg,
    borderWidth: BORDERS.width.thin,
    borderColor: I.hairline,
    paddingHorizontal: SPACING.fixed.md,
    paddingVertical: SPACING.fixed.sm,
    marginBottom: SPACING.fixed.md,
    overflow: 'hidden',
    
  },
});
