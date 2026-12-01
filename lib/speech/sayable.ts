/**
 * How a written answer is said: "3/4" -> "3 over 4", "7:3" -> "7 to 3",
 * "0.25" -> "0 point 25", "-3" -> "minus 3". Used to show answers in a form
 * voices read correctly, and by the authoring kit to grade the spoken form.
 */
export const sayAloud = (a: string) =>
  a
    .replace(/(\d+)\s*\/\s*(\d+)/g, "$1 over $2")
    .replace(/(\d+)\s*:\s*(\d+)/g, "$1 to $2")
    .replace(/(\d)\.(\d)/g, "$1 point $2")
    .replace(/(^|\s)-(?=\d)/g, "$1minus ");
