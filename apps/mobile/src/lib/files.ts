import { ApiClientError, MAX_DOCUMENT_BYTES, UPLOAD_MIME } from '@sportex/shared';
import { tr } from '@sportex/ui';
import { fetch as expoFetch } from 'expo/fetch';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { api } from './api';

export interface UploadedFile { fileKey: string; fileName: string; mimeType: (typeof UPLOAD_MIME)[number]; sizeBytes: number }
const refuse = (message: string) => new ApiClientError(400, { code: 'VALIDATION_ERROR', message });

/** Lets the member choose one file and sends it straight to storage with a signed, short-lived address. */
export async function pickAndUpload(types: readonly string[] = UPLOAD_MIME): Promise<UploadedFile | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: [...types], copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0]!;
  const mimeType = asset.mimeType as UploadedFile['mimeType'];
  if (!types.includes(mimeType)) throw refuse(tr('Choose a JPEG, PNG or PDF file'));
  const sizeBytes = asset.size ?? (Platform.OS === 'web' ? asset.file!.size : new File(asset.uri).size ?? 0);
  if (sizeBytes > MAX_DOCUMENT_BYTES) throw refuse(tr('This file is larger than 5 MB'));

  const target = await api.post<{ fileKey: string; url: string; fields: Record<string, string> }>('/files/presign', {
    fileName: asset.name, mimeType, sizeBytes,
  });
  const form = new FormData();
  for (const [key, value] of Object.entries(target.fields)) form.append(key, value);
  // The file has to be the last field for S3.
  form.append('file', (Platform.OS === 'web' ? asset.file! : new File(asset.uri)) as unknown as Blob);
  const send = (Platform.OS === 'web' ? fetch : expoFetch) as typeof fetch;
  const res = await send(target.url, { method: 'POST', body: form });
  if (!res.ok) throw refuse(tr('The file could not be uploaded. Please try again.'));
  return { fileKey: target.fileKey, fileName: asset.name, mimeType, sizeBytes };
}

export const megabytes = (bytes: number) => `${Math.max(0.1, bytes / 1024 / 1024).toFixed(1)} MB`;
const escape = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export interface PdfPart { /** A drawing made by the app, never text from a person. */ svg?: string; title?: string; lines?: string[]; facts?: [string, string][] }

/** Makes a one-page PDF and opens the share sheet. The browser preview opens the print window. */
export async function sharePdf(heading: string, sub: string, parts: PdfPart[]) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(heading)}</title><style>
    body{font-family:Cairo,Arial,sans-serif;color:#10182D;padding:32px;line-height:1.5}
    h1{font-size:24px;margin:0}h2{font-size:16px;margin:22px 0 6px}.sub{color:#56647A;margin:2px 0 12px}
    .brand{font-weight:700;color:#176BFF;border-bottom:4px solid #B7F34A;display:inline-block;margin-bottom:18px}
    table{width:100%;border-collapse:collapse}td{padding:6px 0;border-bottom:1px solid #DDE4EA}td:last-child{text-align:right;font-weight:600}
    svg{width:240px;height:240px}</style></head><body><div class="brand">Sportex</div>
    <h1>${escape(heading)}</h1><p class="sub">${escape(sub)}</p>${parts
      .map((p) => `${p.title ? `<h2>${escape(p.title)}</h2>` : ''}${p.svg ?? ''}${p.lines?.length ? `<ul>${p.lines.map((l) => `<li>${escape(l)}</li>`).join('')}</ul>` : ''}${p.facts ? `<table>${p.facts.map(([k, v]) => `<tr><td>${escape(k)}</td><td>${escape(v)}</td></tr>`).join('')}</table>` : ''}`)
      .join('')}</body></html>`;
  if (Platform.OS === 'web') {
    const page = window.open('', '_blank');
    page?.document.write(html);
    page?.document.close();
    page?.print();
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  await Sharing.shareAsync(uri, { UTI: '.pdf', mimeType: 'application/pdf' });
}

/** Hands one event to the phone's calendar app. */
export async function shareEvent(event: { id: string; title: string; start: string; minutes: number; place: string }) {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const clean = (v: string) => v.replace(/[\\;,]/g, (c) => `\\${c}`);
  const start = new Date(event.start);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sportex//App//EN', 'BEGIN:VEVENT', `UID:${event.id}@sportex`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + event.minutes * 60_000))}`, `SUMMARY:${clean(event.title)}`, `LOCATION:${clean(event.place)}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    link.download = 'sportex.ics';
    link.click();
    return;
  }
  const file = new File(Paths.cache, 'sportex.ics');
  file.create({ overwrite: true });
  file.writeSync(ics);
  await Sharing.shareAsync(file.uri, { UTI: 'com.apple.ical.ics', mimeType: 'text/calendar' });
}

/** Hands a text file to the member. */
export async function saveText(name: string, text: string) {
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = name;
    link.click();
    return;
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.writeSync(text);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json' });
  file.delete();
}
