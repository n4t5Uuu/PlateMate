import { capitalizeWords } from "@/components/auth/capitalize-names";
import { passwordRules } from "@/components/auth/password-rules";

const unmet = (password: string) =>
  passwordRules.filter((rule) => !rule.met(password)).map((rule) => rule.label);

describe("password rules", () => {
  it("accepts a password that meets all five", () => {
    expect(unmet("Abcdef1!")).toEqual([]);
  });

  it.each([
    ["Abcde1!", "At least 8 characters"],
    ["abcdef1!", "One uppercase letter"],
    ["ABCDEF1!", "One lowercase letter"],
    ["Abcdefg!", "One number"],
    ["Abcdefg1", "One symbol, such as ! @ # $"],
  ])("finds what %s is missing", (password, label) => {
    expect(unmet(password)).toEqual([label]);
  });

  it.each(["\\", "]", "[", "-", "^", "~", "`"])(
    "counts %s as a symbol",
    (symbol) => {
      expect(unmet(`Abcdef1${symbol}`)).toEqual([]);
    },
  );

  it("does not count a space as a symbol", () => {
    expect(unmet("Abcdef1 ")).toEqual(["One symbol, such as ! @ # $"]);
  });
});

describe("capitalizeWords", () => {
  it.each([
    ["juan dela cruz", "Juan Dela Cruz"],
    ["mary-jane", "Mary-Jane"],
    ["ñina", "Ñina"],
    ["McDonald DE LA", "McDonald DE LA"],
    ["o'neil", "O'neil"],
    ["", ""],
  ])("turns %j into %j", (typed, expected) => {
    expect(capitalizeWords(typed)).toBe(expected);
  });
});
