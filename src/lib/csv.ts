/**
 * RFC 4180 CSV with protection against spreadsheet formula injection:
 * cells starting with = + - @ (or tab/CR) are prefixed with an apostrophe.
 */
export function toCsv(rows: (string | number | boolean | null | undefined)[][]) {
  return (
    rows
      .map((row) =>
        row
          .map((cell) => {
            let v = cell === null || cell === undefined ? "" : String(cell);
            if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
            return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
          })
          .join(","),
      )
      .join("\r\n") + "\r\n"
  );
}
