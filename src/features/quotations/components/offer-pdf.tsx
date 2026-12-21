/*
 * The customer's offer as a PDF, drawn in the browser with @react-pdf/renderer: the server never
 * renders it, and there is no print dialog (asked 2026-12-10: fastest, and no memory on the
 * server). Only ever loaded with `import()` (see `downloadOfferPdf`), so the library stays out
 * of the editor's bundle until someone downloads a PDF.
 *
 * Same blocks and data as the preview (offer-document.tsx): header, customer and seller, the
 * items, the totals with quantities and the conditions. The table's header and the page footer
 * repeat on every sheet.
 */
import { Document, Font, Image, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";

import { formatCount, formatLongDay, formatMoney, formatVariation, quantityInputText } from "../lib/format";
import { type OfferTotals, offerAmounts, offerConditions, offerLines, offerTotals } from "../lib/offer";
import type { Quotation, QuotationLine } from "../types/quotations.types";

const FAMILY = "Centrale Sans";
let fontsRegistered = false;

/** The brand font from /public/fonts (WOFF2 reads fine); the URLs are absolute for the fetch. */
export function registerFonts() {
  if (fontsRegistered) return;
  const url = (file: string) => `${window.location.origin}/fonts/${file}`;
  Font.register({
    family: FAMILY,
    fonts: [
      { src: url("centrale-sans-regular.woff2"), fontWeight: 400 },
      { src: url("centrale-sans-medium.woff2"), fontWeight: 500 },
      { src: url("centrale-sans-bold.woff2"), fontWeight: 700 },
    ],
  });
  // Words are never split with a hyphen: a reference or a product name stays whole.
  Font.registerHyphenationCallback((word) => [word]);
  fontsRegistered = true;
}

export type Palette = { text: string; secondary: string; border: string; control: string; subtle: string };

/** An `rgb()`/`rgba()` the browser computed, as an opaque hex over white (the paper). */
function opaqueHex(color: string, fallback: string): string {
  const parts = color.match(/[\d.]+/g)?.map(Number);
  if (!parts || parts.length < 3) return fallback;
  const alpha = parts[3] ?? 1;
  return `#${parts
    .slice(0, 3)
    .map((channel) => Math.round(channel * alpha + 255 * (1 - alpha)).toString(16).padStart(2, "0"))
    .join("")}`;
}

/**
 * The paper's colors from the design tokens (`.paper` maps the light ones in either theme). The
 * PDF cannot read `var()`, so a hidden probe resolves each token once, like the map does.
 */
export function paperPalette(): Palette {
  const probe = document.createElement("div");
  probe.className = "paper";
  probe.style.display = "none";
  document.body.appendChild(probe);
  const read = (token: string, fallback: string) => {
    probe.style.color = `var(${token})`;
    return opaqueHex(getComputedStyle(probe).color, fallback);
  };
  const palette = {
    text: read("--text-primary", "#1d1d1b"),
    secondary: read("--text-secondary", "#6c6c6a"),
    border: read("--border", "#d9d9d9"),
    control: read("--border-control", "#919189"),
    subtle: read("--canvas-subtle", "#f2f2f2"),
  };
  probe.remove();
  return palette;
}

const vatFormat = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

/** Letter, 0.6 in margins (43.2 pt), like the preview's sheets. */
const MARGIN = 43.2;

export function makeStyles(color: Palette) {
  return StyleSheet.create({
    page: { paddingTop: MARGIN, paddingHorizontal: MARGIN, paddingBottom: MARGIN + 18, fontFamily: FAMILY, fontSize: 9, color: color.text },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
    title: { fontSize: 18, fontWeight: 700, textAlign: "right" },
    secondary: { color: color.secondary },
    right: { textAlign: "right" },
    parties: { flexDirection: "row", gap: 10, marginBottom: 16 },
    party: { flex: 1, borderWidth: 0.75, borderColor: color.border, borderRadius: 4, padding: 8 },
    partyTitle: { fontSize: 8, fontWeight: 700, color: color.secondary, marginBottom: 4 },
    partyRow: { flexDirection: "row", gap: 8, marginBottom: 1.5 },
    partyLabel: { width: 78, color: color.secondary },
    partyValue: { flex: 1 },
    headRow: { flexDirection: "row", borderBottomWidth: 0.75, borderBottomColor: color.control },
    row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: color.border },
    th: { paddingVertical: 4, paddingHorizontal: 3, fontSize: 7.5, fontWeight: 700 },
    td: { paddingVertical: 4, paddingHorizontal: 3, fontSize: 8 },
    mono: { fontSize: 7.5 },
    empty: { backgroundColor: color.subtle, padding: 14, textAlign: "center", color: color.secondary, borderRadius: 4 },
    totals: { alignSelf: "flex-end", width: 240, marginTop: 14 },
    totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
    grandTotal: { flexDirection: "row", justifyContent: "space-between", marginTop: 3, paddingTop: 5, borderTopWidth: 0.75, borderTopColor: color.control, fontSize: 11, fontWeight: 700 },
    conditions: { marginTop: 18 },
    conditionsTitle: { fontSize: 11, fontWeight: 700, marginBottom: 6 },
    condition: { flexDirection: "row", gap: 6, marginBottom: 3 },
    footer: { position: "absolute", left: MARGIN, right: MARGIN, bottom: MARGIN - 14, flexDirection: "row", justifyContent: "space-between", fontSize: 7.5, color: color.secondary },
  });
}

export type Styles = ReturnType<typeof makeStyles>;

/** Column widths in points; the description takes what is left. */
const COLUMNS = { sku: 50, unit: 28, price: 56, vat: 30, liquor: 50, withVat: 58, variation: 38, quantity: 34, total: 62 };

function OfferPdf({ quotation, styles, logo }: { quotation: Quotation; styles: Styles; logo: string }) {
  const lines = offerLines(quotation);
  const totals = offerTotals(quotation);
  const issued = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  return (
    <Document title={`Cotización ${quotation.customer_name}`} author="Juan D. Hoyos Distribuciones" language="es-CO">
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          {/* 2.626 is the logo's own ratio (logo.tsx). react-pdf's Image is not an <img>: it takes no alt. */}
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={logo} style={{ height: 40, width: 105 }} />
          <View>
            <Text style={styles.title}>Cotización</Text>
            <Text style={[styles.secondary, styles.right]}>Emitida el {formatLongDay(issued)}</Text>
            <Text style={[styles.right, { fontWeight: 500 }]}>Válida hasta el {formatLongDay(quotation.valid_until)}</Text>
          </View>
        </View>
        <Parties quotation={quotation} styles={styles} />
        {lines.length === 0 ? (
          <Text style={styles.empty}>Aún no hay ítems en la oferta.</Text>
        ) : (
          <ItemsTable quotation={quotation} lines={lines} styles={styles} />
        )}
        {totals && <Totals totals={totals} styles={styles} />}
        <View style={styles.conditions} wrap={false}>
          <Text style={styles.conditionsTitle}>Condiciones de la oferta</Text>
          {offerConditions(quotation).map((condition, index) => (
            <View key={`${index}-${condition}`} style={styles.condition}>
              <Text>•</Text>
              <Text style={{ flex: 1 }}>{condition}</Text>
            </View>
          ))}
        </View>
        <View style={styles.footer} fixed>
          <Text>Valores en pesos colombianos (COP).</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

function Parties({ quotation, styles }: { quotation: Quotation; styles: Styles }) {
  const seller = quotation.include_seller ? quotation.seller_contact : null;
  const customer: [string, string | null | undefined][] = quotation.temporary_customer
    ? [
        ["Nombre", quotation.temporary_customer.name],
        ["Razón social", quotation.temporary_customer.legal_name],
        ["Nombre comercial", quotation.temporary_customer.trade_name],
        ["NIT", quotation.temporary_customer.nit],
      ]
    : quotation.business_group
      ? [
          ["Grupo empresarial", quotation.business_group],
          ["Clientes", quotation.group_customers ? String(quotation.group_customers) : null],
          ["Canal", quotation.channel],
        ]
      : [
          ["Nombre", quotation.customer_name],
          ["NIT", quotation.customer_nit],
          ["Canal", quotation.channel],
        ];
  return (
    <View style={styles.parties}>
      <Party title="Cliente" rows={customer} styles={styles} />
      {seller && (
        <Party
          title="Asesor comercial"
          rows={[
            ["Nombre", seller.name],
            ["Correo", seller.email],
            ["Celular", seller.phone],
          ]}
          styles={styles}
        />
      )}
    </View>
  );
}

export function Party({ title, rows, styles }: { title: string; rows: [string, string | null | undefined][]; styles: Styles }) {
  return (
    <View style={styles.party}>
      <Text style={styles.partyTitle}>{title}</Text>
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <View key={label} style={styles.partyRow}>
            <Text style={styles.partyLabel}>{label}</Text>
            <Text style={styles.partyValue}>{value}</Text>
          </View>
        ))}
    </View>
  );
}

function ItemsTable({ quotation, lines, styles }: { quotation: Quotation; lines: QuotationLine[]; styles: Styles }) {
  const withQuantities = quotation.quote_quantities;
  const withVariation = quotation.include_variation;
  const cell = (width: number, right = false) => ({ width, textAlign: right ? ("right" as const) : ("left" as const) });
  return (
    <View>
      <View style={styles.headRow} fixed>
        <Text style={[styles.th, cell(COLUMNS.sku)]}>Referencia</Text>
        <Text style={[styles.th, { flex: 1 }]}>Descripción</Text>
        <Text style={[styles.th, cell(COLUMNS.unit)]}>Und.</Text>
        <Text style={[styles.th, cell(COLUMNS.price, true)]}>Sin IVA</Text>
        <Text style={[styles.th, cell(COLUMNS.vat, true)]}>IVA</Text>
        <Text style={[styles.th, cell(COLUMNS.liquor, true)]}>Imp. consumo</Text>
        <Text style={[styles.th, cell(COLUMNS.withVat, true)]}>Con IVA</Text>
        {withVariation && <Text style={[styles.th, cell(COLUMNS.variation, true)]}>Var.</Text>}
        {withQuantities && <Text style={[styles.th, cell(COLUMNS.quantity, true)]}>Cant.</Text>}
        {withQuantities && <Text style={[styles.th, cell(COLUMNS.total, true)]}>Total</Text>}
      </View>
      {lines.map((line) => {
        const amounts = offerAmounts(line);
        const consumption = Number(line.value_tax_amount ?? 0);
        return (
          <View key={line.sku} style={styles.row} wrap={false}>
            <Text style={[styles.td, styles.mono, cell(COLUMNS.sku)]}>{line.origin === "local" ? "Por crear" : line.sku}</Text>
            <Text style={[styles.td, { flex: 1 }]}>{line.description ?? line.sku}</Text>
            <Text style={[styles.td, cell(COLUMNS.unit)]}>{line.unit ?? "—"}</Text>
            <Text style={[styles.td, cell(COLUMNS.price, true)]}>{amounts ? formatMoney(amounts.price) : "—"}</Text>
            <Text style={[styles.td, cell(COLUMNS.vat, true)]}>{amounts ? `${vatFormat.format(amounts.vatPct)} %` : "—"}</Text>
            <Text style={[styles.td, cell(COLUMNS.liquor, true)]}>{consumption > 0 ? formatMoney(consumption) : "—"}</Text>
            <Text style={[styles.td, cell(COLUMNS.withVat, true), { fontWeight: 500 }]}>{amounts ? formatMoney(amounts.priceWithVat) : "—"}</Text>
            {withVariation && (
              <Text style={[styles.td, cell(COLUMNS.variation, true)]}>{line.new_price !== null ? formatVariation(line.variation_pct) : "—"}</Text>
            )}
            {withQuantities && (
              <Text style={[styles.td, cell(COLUMNS.quantity, true)]}>{line.quantity ? quantityInputText(line.quantity) : "—"}</Text>
            )}
            {withQuantities && (
              <Text style={[styles.td, cell(COLUMNS.total, true), { fontWeight: 500 }]}>
                {amounts?.total != null ? formatMoney(amounts.total) : "—"}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function Totals({ totals, styles }: { totals: OfferTotals; styles: Styles }) {
  return (
    <View style={styles.totals} wrap={false}>
      <View style={[styles.totalRow, styles.secondary]}>
        <Text>Ítems con cantidad</Text>
        <Text>{formatCount(totals.itemCount)}</Text>
      </View>
      <View style={styles.totalRow}>
        <Text>Subtotal</Text>
        <Text>{formatMoney(totals.subtotal)}</Text>
      </View>
      {totals.vatGroups.map((group) => (
        <View key={group.vatPct} style={styles.totalRow}>
          <Text>
            IVA {vatFormat.format(group.vatPct)} % <Text style={styles.secondary}>sobre {formatMoney(group.base)}</Text>
          </Text>
          <Text>{formatMoney(group.vat)}</Text>
        </View>
      ))}
      {totals.liquorTax > 0 && (
        <View style={styles.totalRow}>
          <Text>Impuesto al consumo</Text>
          <Text>{formatMoney(totals.liquorTax)}</Text>
        </View>
      )}
      <View style={styles.grandTotal}>
        <Text>Total</Text>
        <Text>{formatMoney(totals.total)}</Text>
      </View>
    </View>
  );
}

/** The offer's PDF as a blob, ready to save. */
export async function renderOfferPdf(quotation: Quotation): Promise<Blob> {
  registerFonts();
  const styles = makeStyles(paperPalette());
  const logo = `${window.location.origin}/logos/full-black.png`;
  return pdf(<OfferPdf quotation={quotation} styles={styles} logo={logo} />).toBlob();
}
