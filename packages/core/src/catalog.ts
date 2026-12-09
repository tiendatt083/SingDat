import { z } from '@karaoke/contracts';
import { accentFold, canonicalQuery } from './search';
export const catalogRowSchema = z.strictObject({ id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/), title: z.string().trim().min(1).max(1000), artist: z.string().trim().min(1).max(300), provenance: z.string().trim().min(8).max(1000) });
export type CatalogRow = z.infer<typeof catalogRowSchema>;
export interface CatalogReport { valid: boolean; rows: number; accepted: number; duplicates: number; missingProvenance: number; limitedSample: boolean; errors: { row: number; code: string }[] }
export function catalogTokens(row: CatalogRow): string[] { return [...new Set((accentFold(row.title) + ' ' + accentFold(row.artist)).split(' ').filter(Boolean))].slice(0, 40); }
export function catalogGrams(tokens: readonly string[]): string[] {
  const grams = new Set<string>();
  for (const token of tokens) { const chars = Array.from(token).slice(0,120); for (let index=0;index+1<chars.length;index++) grams.add(chars.slice(index,index+2).join('')); }
  return [...grams].slice(0,256);
}
export function validateCatalogRows(input: unknown[]): { rows: CatalogRow[]; report: CatalogReport } {
  const rows: CatalogRow[] = []; const ids = new Set<string>(); const titles = new Set<string>();
  const report: CatalogReport = { valid: false, rows: input.length, accepted: 0, duplicates: 0, missingProvenance: 0, limitedSample: false, errors: [] };
  for (const [index,value] of input.entries()) {
    const parsed = catalogRowSchema.safeParse(value);
    if (!parsed.success) {
      if (parsed.error.issues.some(issue => issue.path[0] === 'provenance')) report.missingProvenance++;
      report.errors.push({ row: index+2, code: 'INVALID_OR_MISSING_FIELDS' }); continue;
    }
    const row = parsed.data; const title = `${canonicalQuery(row.title)}\u0000${canonicalQuery(row.artist)}`;
    if (ids.has(row.id) || titles.has(title)) { report.duplicates++; report.errors.push({ row: index+2, code: 'DUPLICATE_ID_OR_TITLE_ARTIST' }); continue; }
    ids.add(row.id); titles.add(title); rows.push(row);
    if (/^sample-/i.test(row.id) || /example|sample|synthetic|test fixture/i.test(row.provenance)) report.limitedSample = true;
  }
  report.accepted=rows.length; report.valid=report.errors.length===0;
  return { rows, report };
}
// RFC4180 quoting, UTF-8 BOM/CRLF, bounded by the owner tool before parsing.
export function parseCatalogCsv(text: string): { rows: CatalogRow[]; report: CatalogReport } {
  text=text.replace(/^\uFEFF/,''); const records: string[][]=[]; let record:string[]=[]; let field=''; let quoted=false; let afterQuote=false;
  for (let index=0;index<text.length;index++) {
    const char=text[index]!;
    if(quoted) { if(char==='"') { if(text[index+1]==='"') {field+='"';index++;} else {quoted=false;afterQuote=true;} } else field+=char; continue; }
    if(afterQuote && char!==',' && char!=='\r' && char!=='\n') throw new Error('INVALID_CSV_QUOTING');
    if(char==='"') { if(field)throw new Error('INVALID_CSV_QUOTING');quoted=true; }
    else if(char===',') {record.push(field);field='';afterQuote=false;}
    else if(char==='\n'||char==='\r') {record.push(field);if(record.some(value=>value.length))records.push(record);record=[];field='';afterQuote=false;if(char==='\r'&&text[index+1]==='\n')index++;}
    else field+=char;
  }
  if(quoted)throw new Error('UNTERMINATED_CSV_QUOTE');
  record.push(field);if(record.some(value=>value.length))records.push(record);
  if(JSON.stringify(records.shift())!==JSON.stringify(['id','title','artist','provenance']))throw new Error('CSV_HEADER_MUST_BE_ID_TITLE_ARTIST_PROVENANCE');
  return validateCatalogRows(records.map(values=>values.length===4?{id:values[0],title:values[1],artist:values[2],provenance:values[3]}:{}));
}
