/**
 * Structured data. JSON.stringify doesn't escape "<", so a value containing
 * "</script>" could break out of the tag; escaping it keeps the script inert.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
