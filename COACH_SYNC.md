# PeakRide 1.4 – Coach Sync

## Setup
1. Keep the existing Drive appDataFolder connection. Export a backup before updating.
2. Enable Google Sheets API for the same Google Cloud project as the existing browser OAuth client. If the OAuth consent screen is in testing, use an authorized test account. Add the separate scope https://www.googleapis.com/auth/spreadsheets.readonly if required. The scope permits reading all sheets available to that Google account; PeakRide only requests the configured spreadsheet and range.
3. Create a private Google spreadsheet, name its tab exactly Coach, and put command_json in A1. Do not publish the sheet or grant public access.
4. In Training > Coach Sync paste the spreadsheet link, save settings, and connect Google Sheets. Connect existing Drive first if the workspace is associated with Drive.
5. The assistant can append JSON commands as individual raw text cells in column A from A2 to A501 using the connected Google Sheets integration. Click Jetzt prüfen and review changes. Auto mode is opt-in and checks every minute when the app is visible on the dashboard or Coach Sync, Google tokens are current, and no conflicting operation is running. It never automatically deletes workouts or applies a batch with conflicts. The app does not run when closed.

## Command format
One JSON object per cell. IDs must be unique and immutable; reuse is ignored after application, including after undo. Maximum 500 rows in the read window. Archive applied rows separately before running out of space.

Add example:
```json
{"id":"base-example-01","op":"add","workout":{"date":"2027-01-05","name":"Grundlage","type":"bike","min":60,"intensity":"easy","note":"RPE 3–4","segments":[]}}
```

Allowed types: bike, run, strength, rest, other. Intensities: easy, moderate, hard. Optional time HH:MM; for bike segments use name, min, lo, hi (%FTP), sum matching min. Rest must be zero minutes. An add gets the ID coach:<command ID>. Existing dates of the same sport, rest conflicts, and matching activities are blocked; distinct sports may share a date. Past dates and logged/linked workouts are protected.

For update/delete use target equal to the existing workout ID and expected containing its exact current date, type, min, name, intensity, note, time and segments. Missing note/time are empty strings, missing segments an empty array. Update workout contains only fields to change. Export planned workouts from Coach Sync to obtain references; no automatic health or activity data return channel is implemented. Delete requires manual review. Undo applies one most recent non-undone command only if the workout still matches and the date is not past or occupied. The queue stays private, access tokens stay in memory, and existing Drive sync is preserved.

## Checks
Core logic tested for adds, repeat commands, different sports on a date, same-sport conflicts, updates and protection of a logged workout. Real OAuth/browser integration requires the athlete's own Google account and API configuration.
