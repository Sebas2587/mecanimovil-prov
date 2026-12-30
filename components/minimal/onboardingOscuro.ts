/**
 * Onboarding proveedor — Coinbase / institucional (DESIGN_PROVEEDORES + OpenSpec design-system).
 * Solo estilos compartidos; la lógica vive en cada pantalla.
 */
import { Platform, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { SPACING, TYPOGRAPHY, BORDERS, withOpacity } from '@/design-system/tokens';
import { MINIMAL_FUENTE, MINIMAL, MINIMAL_ESPACIO as E, MINIMAL_MEDIDA as M, MINIMAL_RADIO as R, MINIMAL_TEXTO as T } from '@/components/minimal/tokens';
import { ONBOARDING_OSCURO } from '@/components/minimal/paletaOnboarding';

const I = ONBOARDING_OSCURO;
const FF = { sansRegular: MINIMAL_FUENTE.regular, sansMedium: MINIMAL_FUENTE.medio, sansSemiBold: MINIMAL_FUENTE.semi, sansBold: MINIMAL_FUENTE.negrita };
const hx = SPACING.container.horizontal;

const INSTITUTIONAL_SELECTION = {
  cardShell: { backgroundColor: MINIMAL.tarjeta, borderRadius: R.tarjeta, borderWidth: 1, borderColor: MINIMAL.borde, overflow: 'hidden' } satisfies ViewStyle,
  cardInset: { minHeight: M.opcion - 2, padding: E.xl, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'flex-start', gap: E.lg } satisfies ViewStyle,
  cardSelected: { backgroundColor: MINIMAL.elevado, borderColor: MINIMAL.tintaSuave } satisfies ViewStyle,
  listRowShell: { backgroundColor: MINIMAL.tarjeta, borderRadius: R.control, borderWidth: 1, borderColor: MINIMAL.borde, overflow: 'hidden' } satisfies ViewStyle,
  listRowInset: { minHeight: 64, paddingHorizontal: E.lg, paddingVertical: E.md } satisfies ViewStyle,
  listRowSelected: { backgroundColor: MINIMAL.elevado, borderColor: MINIMAL.tintaSuave } satisfies ViewStyle,
};

const institutionalInputStyles = StyleSheet.create({
  label: { ...T.etiqueta, marginBottom: E.sm } satisfies TextStyle,
  input: { borderWidth: 1, borderColor: MINIMAL.bordeChip, borderRadius: R.control, paddingHorizontal: E.lg, paddingVertical: E.md, minHeight: M.control, fontSize: T.cuerpo.fontSize, fontFamily: T.cuerpo.fontFamily, color: MINIMAL.tinta, backgroundColor: MINIMAL.tarjeta, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) } satisfies TextStyle,
});

export const onboardingInputPlaceholder = I.mutedSoft;

/** Ancho máximo del contenido en web/tablet (legibilidad tipo Coinbase). */
export const ONBOARDING_CONTENT_MAX_WIDTH = M.anchoContenido;

export const ONBOARDING = {
  /** Canvas Host `#F9F9F9` — no surfaceSoft. */
  screen: {
    flex: 1,
    backgroundColor: I.canvas,
  } satisfies ViewStyle,
  contentWrapper: { flex: 1, width: '100%', maxWidth: M.anchoContenido, alignSelf: 'center' } satisfies ViewStyle,
  scrollView: {
    flex: 1,
  } satisfies ViewStyle,
  /** Mismo gutter que `hostScreenStyles.scrollInner`. */
  scrollContent: { paddingHorizontal: E.margen, paddingTop: E.md, paddingBottom: E.xxxl, alignItems: 'stretch', width: '100%' } satisfies ViewStyle,
  /** Paper Host (= `Card` padding host). */
  panel: { alignSelf: 'stretch', width: '100%', backgroundColor: MINIMAL.tarjeta, borderRadius: R.tarjeta, padding: E.xl } satisfies ViewStyle,
  footer: { backgroundColor: MINIMAL.fondo, borderTopWidth: 0, paddingHorizontal: E.margen, paddingTop: E.lg, paddingBottom: E.lg } satisfies ViewStyle,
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
  noticeText: { ...T.secundario, flexShrink: 1 } satisfies TextStyle,
  searchRow: { flexDirection: 'row', alignItems: 'center', minHeight: M.control, backgroundColor: MINIMAL.tarjeta, borderRadius: R.control, borderWidth: 1, borderColor: MINIMAL.bordeChip, paddingHorizontal: E.lg, paddingVertical: E.xs, marginBottom: E.xxl } satisfies ViewStyle,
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
  optionTitle: { ...T.seccion } satisfies TextStyle,
  optionTitleSelected: {
    color: I.primary,
  } satisfies TextStyle,
  optionDescription: { ...T.cuerpo, color: MINIMAL.tenue, marginTop: E.xs } satisfies TextStyle,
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
  label: { ...T.etiqueta, marginBottom: E.sm } satisfies TextStyle,
  input: { borderWidth: 1, borderColor: MINIMAL.bordeChip, borderRadius: R.control, paddingHorizontal: E.lg, paddingVertical: E.md, minHeight: M.control, fontSize: T.cuerpo.fontSize, fontFamily: T.cuerpo.fontFamily, color: MINIMAL.tinta, backgroundColor: MINIMAL.tarjeta, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}) } satisfies TextStyle,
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
  optionsStack: { gap: E.md, marginTop: 0 },
  optionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: E.md, marginBottom: E.xs },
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
    marginBottom: E.md,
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
    marginBottom: E.md,
  },
  /** Grupo Host paper (catálogo por marca) — mismo contrato que `Card`. */
  groupCard: { alignSelf: 'stretch', width: '100%', backgroundColor: MINIMAL.tarjeta, borderRadius: R.tarjeta, borderWidth: 1, borderColor: MINIMAL.borde, paddingHorizontal: E.xl, paddingVertical: E.lg, marginBottom: E.xxl, overflow: 'hidden' },
});
