// Capture the browser's localized constraint-validation copy. Only the
// offending address, domain or character is substituted by the native editor.
export async function emailMessages(page) {
  return page.evaluate(() => {
    const input = document.createElement("input");
    input.type = "email";
    input.required = true;
    function sample(value, part) {
      input.value = value;
      const message = input.validationMessage;
      if (!message || (part && !message.includes(part)))
        throw Error("Unexpected email validation message for " + value);
      return part ? message.replace(part, "{part}") : message;
    }
    return {
      required: sample(""),
      missingAt: sample("example", "example"),
      missingLocal: sample("@example.org", "@example.org"),
      missingDomain: sample("example@", "example@"),
      localSymbol: sample("a:b@example.org", ":"),
      domainSymbol: sample("a@exam_ple.org", "_"),
      domainDot: sample("a@example..org", "example..org"),
      invalid: sample("a@-example.org"),
    };
  });
}
