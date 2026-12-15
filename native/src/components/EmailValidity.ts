// Single-address HTML inputs strip newlines and leading/trailing ASCII space.
export function emailValue(text: string): string {
  const [single] = text.gsub("[\r\n]", "");
  const [value] = single.gsub("^[ \t\f]*(.-)[ \t\f]*$", "%1");
  return value;
}

function message(template: string, part: string) {
  return template.gsub("{part}", () => part)[0];
}

export function emailError(
  text: string,
  messages: Record<string, string>,
): string {
  const value = emailValue(text);
  if (value === "") return messages.required;
  const [at] = value.find("@", 1, true);
  if (at === undefined) return message(messages.missingAt, value);
  if (at === 1) return message(messages.missingLocal, value);
  if (at === value.size()) return message(messages.missingDomain, value);

  const user = value.sub(1, at - 1);
  const domain = value.sub(at + 1);
  const [localBad] = user.find("[^%w.!#$%%&'*+/=?^_`{|}~%-]");
  if (localBad !== undefined)
    return message(
      messages.localSymbol,
      utf8.char(utf8.codepoint(user, localBad)[0]),
    );
  const [domainBad] = domain.find("[^%w.%-]");
  if (domainBad !== undefined)
    return message(
      messages.domainSymbol,
      utf8.char(utf8.codepoint(domain, domainBad)[0]),
    );
  const labels = domain.split(".");
  if (labels.includes("")) return message(messages.domainDot, domain);
  for (const label of labels) {
    if (label.size() > 63 || label.sub(1, 1) === "-" || label.sub(-1) === "-")
      return messages.invalid;
  }
  return "";
}

// The visible JSON must use JSON.stringify's short escapes and literal Unicode.
const escapes: Record<string, string> = {
  '"': '\\"',
  "\\": "\\\\",
  "\b": "\\b",
  "\f": "\\f",
  "\n": "\\n",
  "\r": "\\r",
  "\t": "\\t",
};
export function jsonString(text: string): string {
  const [escaped] = text.gsub('[%c"\\]', (part) => {
    const byte = part.byte()[0];
    return escapes[part] ?? (byte < 32 ? string.format("\\u%04x", byte) : part);
  });
  return '"' + escaped + '"';
}
