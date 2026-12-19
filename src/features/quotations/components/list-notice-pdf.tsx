/*
 * «Actualización de lista de precios» as a PDF for the list's customers (API #229), drawn in the
 * browser like the offer's (offer-pdf.tsx, whose fonts, palette and styles it shares). Only ever
 * loaded with `import()` (see `downloadListNoticePdf`). No costs and no margins: previous price,
 * new price, state and variation.
 */
import { Document, Image, Page, Text, View, pdf } from "@react-pdf/renderer";

import { formatCount, formatLongDay, formatMoney, formatVariation } from "../lib/format";
import { type NoticeLine, noticeCounts, noticeLines } from "../lib/list-notice";
import type { Quotation } from "../types/quotations.types";
import { Party, type Styles, makeStyles, paperPalette, registerFonts } from "./offer-pdf";

/** Column widths in points; the description takes what is left. */
const COLUMNS = { sku: 50, unit: 30, price: 62, state: 58, variation: 44 };

function ListNoticePdf({ quotation, rows, styles, logo }: { quotation: Quotation; rows: NoticeLine[]; styles: Styles; logo: string }) {
  const issued = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  const counts = noticeCounts(rows);
  const list = [quotation.price_list_id, quotation.price_list_name].filter(Boolean).join(" · ") || "—";
  return (
    <Document title={`Actualización de lista de precios ${list}`} author="Juan D. Hoyos Distribuciones" language="es-CO">
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          {/* react-pdf's Image is not an <img>: it takes no alt. */}
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          <Image src={logo} style={{ height: 40, width: 105 }} />
          <View>
            <Text style={styles.title}>Actualización de lista de precios</Text>
            <Text style={[styles.secondary, styles.right]}>Emitida el {formatLongDay(issued)}</Text>
            {quotation.activation_date && (
              <Text style={[styles.right, { fontWeight: 500 }]}>Vigente desde el {formatLongDay(quotation.activation_date)}</Text>
            )}
          </View>
        </View>
        <View style={styles.parties}>
          <Party
            title="Lista de precios"
            rows={[
              ["Lista", list],
              ["Cambian", formatCount(counts.Cambia)],
              ["Nuevas", formatCount(counts.Nueva)],
              ["Se mantienen", formatCount(counts["Se mantiene"])],
            ]}
            styles={styles}
          />
        </View>
        {rows.length === 0 ? (
          <Text style={styles.empty}>La lista no tiene referencias con precio.</Text>
        ) : (
          <NoticeTable rows={rows} styles={styles} />
        )}
        <View style={styles.footer} fixed>
          <Text>Precios sin IVA, en pesos colombianos (COP).</Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

function NoticeTable({ rows, styles }: { rows: NoticeLine[]; styles: Styles }) {
  const cell = (width: number, right = false) => ({ width, textAlign: right ? ("right" as const) : ("left" as const) });
  return (
    <View>
      <View style={styles.headRow} fixed>
        <Text style={[styles.th, cell(COLUMNS.sku)]}>Referencia</Text>
        <Text style={[styles.th, { flex: 1 }]}>Descripción</Text>
        <Text style={[styles.th, cell(COLUMNS.unit)]}>Und.</Text>
        <Text style={[styles.th, cell(COLUMNS.price, true)]}>Precio anterior</Text>
        <Text style={[styles.th, cell(COLUMNS.price, true)]}>Precio nuevo</Text>
        <Text style={[styles.th, cell(COLUMNS.state)]}>Estado</Text>
        <Text style={[styles.th, cell(COLUMNS.variation, true)]}>Var.</Text>
      </View>
      {rows.map(({ line, previous, next, state, variation }) => (
        <View key={line.sku} style={styles.row} wrap={false}>
          <Text style={[styles.td, styles.mono, cell(COLUMNS.sku)]}>{line.sku}</Text>
          <Text style={[styles.td, { flex: 1 }]}>{line.description ?? line.sku}</Text>
          <Text style={[styles.td, cell(COLUMNS.unit)]}>{line.unit ?? "—"}</Text>
          <Text style={[styles.td, cell(COLUMNS.price, true)]}>{previous === null ? "—" : formatMoney(previous)}</Text>
          <Text style={[styles.td, cell(COLUMNS.price, true), { fontWeight: 500 }]}>{formatMoney(next)}</Text>
          <Text style={[styles.td, cell(COLUMNS.state)]}>{state}</Text>
          <Text style={[styles.td, cell(COLUMNS.variation, true)]}>{variation === null ? "—" : formatVariation(variation)}</Text>
        </View>
      ))}
    </View>
  );
}

/** The notice's PDF as a blob, ready to save. */
export async function renderListNoticePdf(quotation: Quotation): Promise<Blob> {
  registerFonts();
  const styles = makeStyles(paperPalette());
  const logo = `${window.location.origin}/logos/full-black.png`;
  return pdf(<ListNoticePdf quotation={quotation} rows={noticeLines(quotation)} styles={styles} logo={logo} />).toBlob();
}
