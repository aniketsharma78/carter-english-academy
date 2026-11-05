export function priceFor(
  course: { price: number; metadata?: Record<string, any> },
  currency: string = "INR",
  discount = 0,
) {
  const unit = currency.toUpperCase();
  if (!["INR", "USD"].includes(unit))
    throw Error("Unsupported checkout currency.");
  const base =
    unit === "USD"
      ? Number(course.metadata?.internationalPrice)
      : Number(course.price);
  if (!Number.isFinite(base) || base < 0 || (unit === "USD" && base <= 0))
    throw Error("This course is not priced in the selected currency.");
  if (!Number.isFinite(discount) || discount < 0 || discount > 100)
    throw Error("Invalid discount.");
  const minor = Math.round(base * 100 * (1 - discount / 100));
  if (!Number.isSafeInteger(minor) || minor > 9999999900)
    throw Error("Course price is out of range.");
  return { currency: unit, minor, amount: minor / 100 };
}
