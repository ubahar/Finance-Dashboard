import { google } from 'googleapis';
import path from 'path';
import dotenv from 'dotenv';
import { RawRow } from './types';


dotenv.config();

function getAuth() {
  console.log('Loading Google service account credentials from:', process.env.GOOGLE_SERVICE_ACCOUNT_FILE);
  const keyFile = path.resolve(process.env.GOOGLE_SERVICE_ACCOUNT_FILE!);
  return new google.auth.GoogleAuth({
    keyFile,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
}

export async function getMetadata(): Promise<Map<string, number>> {
  const auth = getAuth();
  const sheets = google.sheets({ version: 'v4', auth });
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SHEET_KEY!,
    range: `'${process.env.METADATA_WORKSHEET_NAME}'!A:B`,
  });
  const rows = response.data.values ?? [];
  const map = new Map<string, number>();
  for (const row of rows) {
    const symbol = String(row[0] ?? '').trim();
    const value = parseFloat(String(row[1] ?? ''));
    // Security: ignore prototype pollution attempts
    if (symbol && symbol !== '__proto__' && symbol !== 'constructor' && symbol !== 'prototype' && !isNaN(value)) {
      map.set(symbol, value);
    }
  }
  return map;
}

export async function getData(): Promise<RawRow[]> {
  const auth = getAuth();
  const sheets = google.sheets({ version: 'v4', auth });
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SHEET_KEY!,
    range: `'${process.env.DATA_WORKSHEET_NAME}'!A:G`,
  });
  const rows = response.data.values ?? [];
  // Skip header row
  return rows.slice(1).map((row) => {
    const rawAmount = parseFloat(String(row[4] ?? ''));
    const rawGrowth = parseFloat(String(row[6] ?? ''));
    return {
      // Security: treat all values as strings first, never eval
      institute: String(row[0] ?? '').trim(),
      type: String(row[1] ?? '').trim(),
      category: String(row[2] ?? '').trim(),
      liquidity: String(row[3] ?? '').trim(),
      amount: isNaN(rawAmount) ? 0 : rawAmount,
      currency: String(row[5] ?? '').trim(),
      annualGrowth: isNaN(rawGrowth) ? null : rawGrowth,
    };
  });
}
