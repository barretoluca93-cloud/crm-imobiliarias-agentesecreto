import { z } from "zod";

/** Regras de formato dos campos, usadas pelos formulários e pela API. */
export const FIELD_MESSAGES = {
  phone: "Informe o número com DDD, só com dígitos. Exemplo: 11987654321.",
  email: "Informe um e-mail válido. Exemplo: nome@gmail.com.",
  date: "Informe uma data válida (AAAA-MM-DD).",
  money: "Informe um valor válido. Exemplo: 350000.",
  cep: "O CEP deve ter 8 dígitos. Exemplo: 01310-100.",
  uf: "Informe a sigla de um estado. Exemplo: SP.",
  creci: "O CRECI deve conter o número do registro.",
} as const;

const AREA_CODES = new Set(
  (
    "11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 " +
    "51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 " +
    "91 92 93 94 95 96 97 98 99"
  ).split(" "),
);
const STATES = new Set(
  "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "),
);

const onlyDigits = (value: string) => value.replace(/\D/g, "");

/**
 * Devolve DDD + número, só com dígitos e sem o 55. Vazio continua vazio;
 * null indica um número que não dá para aproveitar.
 */
export function normalizeWhatsapp(value: string): string | null {
  const text = value.trim();
  if (!text) return "";
  if (/\p{L}/u.test(text)) return null;
  let digits = onlyDigits(text);
  if (text.startsWith("+") && !digits.startsWith("55")) return null;
  digits = digits.replace(/^0+/, "");
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
    // O WhatsApp ainda identifica muitos celulares sem o nono dígito. Sem o 55,
    // o mesmo formato pode ser só um dígito esquecido, então não é completado.
    if (/^\d{2}[6-9]\d{7}$/.test(digits)) digits = `${digits.slice(0, 2)}9${digits.slice(2)}`;
  }
  if (!AREA_CODES.has(digits.slice(0, 2))) return null;
  return /^\d{2}(9\d{8}|[2-5]\d{7})$/.test(digits) ? digits : null;
}

/** Formas em que o telefone pode estar em phone_normalized (com 55, com e sem nono dígito). */
export function phoneLookupVariants(value: string): string[] {
  const digits = onlyDigits(value);
  const full = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  const variants = new Set([full]);
  if (/^55\d{2}9[6-9]\d{7}$/.test(full)) variants.add(full.slice(0, 4) + full.slice(5));
  if (/^55\d{2}[6-9]\d{7}$/.test(full)) variants.add(`${full.slice(0, 4)}9${full.slice(4)}`);
  return [...variants];
}

/** Dígitos para buscar por telefone, ou null quando o texto não parece um telefone. */
export function phoneSearchDigits(query: string): string | null {
  if (/\p{L}/u.test(query)) return null;
  const digits = normalizeWhatsapp(query) || onlyDigits(query);
  return digits.length >= 4 ? digits : null;
}

export function matchesPhoneSearch(phone: string, query: string): boolean {
  const digits = phoneSearchDigits(query);
  return digits !== null && onlyDigits(phone).includes(digits);
}

const NAME_PARTICLES = new Set(["da", "de", "do", "das", "dos", "e"]);

/** "joão DA silva" vira "João da Silva". Grafias como "McDonald" são mantidas. */
export function formatPersonName(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map((word, index) => {
      const lower = word.toLocaleLowerCase("pt-BR");
      if (index > 0 && NAME_PARTICLES.has(lower)) return lower;
      if (index > 0 && /^i{2,3}$/.test(lower)) return lower.toUpperCase();
      if (/^\p{Lu}.*\p{Ll}\p{Lu}/u.test(word)) return word;
      return lower.replace(
        /(^|[^\p{L}\p{M}\p{N}])(\p{L})/gu,
        (_match, before: string, letter: string) => before + letter.toLocaleUpperCase("pt-BR"),
      );
    })
    .join(" ");
}

/** Aceita 350000, 350000.50, 350.000 e R$ 350.000,00. */
export function parseMoney(value: string): number | null {
  let text = value.replace(/R\$|\s/gi, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) text = text.replace(/\./g, "");
  else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(text)) text = text.replace(/,/g, "");
  text = text.replace(",", ".");
  return /^\d+(\.\d+)?$/.test(text) ? Math.round(Number(text) * 100) / 100 : null;
}

export function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function formatted(max: number, format: (value: string) => string | null, message: string) {
  return z
    .string()
    .trim()
    .max(max)
    .transform((value, ctx) => {
      const result = format(value);
      if (result === null) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return result;
    });
}

const isEmail = (value: string) => z.string().email().safeParse(value).success;

export const phoneField = formatted(60, normalizeWhatsapp, FIELD_MESSAGES.phone);
export const emailField = formatted(
  200,
  (value) => (!value || isEmail(value) ? value.toLowerCase() : null),
  FIELD_MESSAGES.email,
);
export const creciField = formatted(
  60,
  (value) => (!value || /\d/.test(value) ? value.toUpperCase() : null),
  FIELD_MESSAGES.creci,
);
export const cepField = formatted(
  15,
  (value) => {
    const digits = onlyDigits(value);
    if (!value) return "";
    return digits.length === 8 && /^[\d.\-\s]+$/.test(value)
      ? `${digits.slice(0, 5)}-${digits.slice(5)}`
      : null;
  },
  FIELD_MESSAGES.cep,
);
export const ufField = formatted(
  2,
  (value) => (!value || STATES.has(value.toUpperCase()) ? value.toUpperCase() : null),
  FIELD_MESSAGES.uf,
);

const KNOWN_MESSAGES = new Set<string>(Object.values(FIELD_MESSAGES));

/** Mensagem de formato que pode ser mostrada à pessoa, se o erro for de uma destas regras. */
export function fieldRuleMessage(error: unknown): string | null {
  if (!(error instanceof z.ZodError)) return null;
  return error.issues.find((issue) => KNOWN_MESSAGES.has(issue.message))?.message ?? null;
}
