export type Guest = { name: string; phoneEnd: string };
export function checkContact(name: string, phone: string) {
  const clean = name.trim().replace(/\s+/g, " ");
  const digits = phone.replace(/\D/g, "");
  const validPhone =
    /^(?:\+7|8)?[\d ()-]+$/.test(phone.trim()) &&
    (/^[78]\d{10}$/.test(digits) ||
      (!phone.trim().startsWith("+") && digits.length === 10));
  return {
    nameError:
      /^\p{L}+(?:[ '’‑-]\p{L}+)*$/u.test(clean) && clean.length <= 60
        ? ""
        : "Введите имя буквами",
    phoneError: validPhone ? "" : "Введите 10 цифр или номер с +7 или 8",
    guest: { name: clean, phoneEnd: digits.slice(-4) },
  };
}
